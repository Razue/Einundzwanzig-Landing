// Anmeldung mit Nostr für die Preis-Tipps: Browser-Erweiterung (NIP-07), QR-Code für einen Signer auf dem
// Handy (NIP-46, nostrconnect://) oder Bunker-Adresse (NIP-46, bunker://). Der private Nostr-Schlüssel bleibt
// immer im Signer. Für NIP-46 merkt sich der Browser nur einen eigenen Sitzungsschlüssel. nostr-tools wird
// erst beim Anmelden oder Signieren nachgeladen, vorher gibt es keine Verbindung.
import type { Event, EventTemplate } from 'nostr-tools/pure';
import type { BunkerPointer, BunkerSigner } from 'nostr-tools/nip46';
import type { SimplePool } from 'nostr-tools/pool';

// Treffpunkt für den QR-Code. Das Relay des Vereins nimmt Signer-Nachrichten (Kind 24133) nicht von jedem an.
// Bei einem Wechsel auch die Datenschutzseite prüfen, sie nennt den Host von hier.
export const ANMELDE_RELAY = 'wss://relay.primal.net';

const SPEICHER = 'nostr-anmeldung';
const HEX64 = /^[0-9a-f]{64}$/;
const WARTEZEIT = 120_000;

export type Anmeldung =
  | { art: 'erweiterung'; pubkey: string }
  | { art: 'signer'; pubkey: string; sitzung: string; ziel: BunkerPointer };

type Bestaetigung = (url: string) => void;

interface Erweiterung {
  getPublicKey(): Promise<string>;
  signEvent(e: EventTemplate): Promise<Event>;
}

// Meldung, die so beim Leser ankommen soll. Alles andere wird zu einem allgemeinen Hinweis.
export class Hinweis extends Error {}

export const erweiterung = () => (window as { nostr?: Erweiterung }).nostr;

export function gespeicherteAnmeldung(): Anmeldung | undefined {
  try {
    const a = JSON.parse(localStorage.getItem(SPEICHER) ?? 'null');
    if (!HEX64.test(a?.pubkey)) return undefined;
    if (a.art === 'erweiterung') return a;
    const relays = a.ziel?.relays;
    const vollstaendig =
      a.art === 'signer' &&
      HEX64.test(a.sitzung) &&
      HEX64.test(a.ziel?.pubkey) &&
      Array.isArray(relays) &&
      relays.length > 0 &&
      relays.every((r: unknown) => typeof r === 'string' && /^wss?:\/\//.test(r));
    return vollstaendig ? a : undefined;
  } catch {
    return undefined;
  }
}

export function speichere(anmeldung: Anmeldung | undefined) {
  try {
    if (anmeldung) localStorage.setItem(SPEICHER, JSON.stringify(anmeldung));
    else localStorage.removeItem(SPEICHER);
  } catch {
    // Ohne Speicher (privater Modus) gilt die Anmeldung bis zum Neuladen.
  }
}

export async function mitErweiterung(): Promise<Anmeldung> {
  const e = erweiterung();
  if (!e) {
    throw new Hinweis('Keine Nostr-Erweiterung gefunden. Installiere eine, zum Beispiel Alby oder nos2x, oder nimm einen Signer.');
  }
  return { art: 'erweiterung', pubkey: gueltig(await e.getPublicKey()) };
}

export async function mitBunker(adresse: string, bestaetige: Bestaetigung, abbruch: AbortSignal): Promise<Anmeldung> {
  if (!adresse.startsWith('bunker://')) throw new Hinweis('Die Adresse muss mit bunker:// beginnen.');
  const { nip46, pure, SimplePool, bytesToHex } = await werkzeuge();
  abbruch.throwIfAborted();
  const ziel = await nip46.parseBunkerInput(adresse);
  if (!ziel || ziel.relays.length === 0) throw new Hinweis('Die Bunker-Adresse ist unvollständig.');

  const schluessel = pure.generateSecretKey();
  const pool = new SimplePool();
  let bunker: BunkerSigner | undefined;
  try {
    bunker = nip46.BunkerSigner.fromBunker(schluessel, ziel, { pool, timeout: WARTEZEIT, onauth: bestaetige });
    try {
      await bisAbbruch(bunker.connect(), abbruch);
    } catch (fehler) {
      if (abbruch.aborted) throw fehler;
      throw new Hinweis('Der Signer hat die Verbindung nicht angenommen. Prüfe die Bunker-Adresse.');
    }
    return await bisAbbruch(alsAnmeldung(bunker, bytesToHex(schluessel)), abbruch);
  } finally {
    schliesse(pool, bunker);
  }
}

// Zeigt über `zeige` die nostrconnect-Adresse an und wartet, bis ein Signer sie annimmt oder `abbruch` kommt.
export async function mitCode(
  art: number,
  zeige: (adresse: string) => void,
  bestaetige: Bestaetigung,
  abbruch: AbortSignal,
): Promise<Anmeldung> {
  const { nip46, pure, SimplePool, bytesToHex } = await werkzeuge();
  abbruch.throwIfAborted();
  const schluessel = pure.generateSecretKey();
  const adresse = nip46.createNostrConnectURI({
    clientPubkey: pure.getPublicKey(schluessel),
    relays: [ANMELDE_RELAY],
    // Nur wer den Code gesehen hat, kennt das Geheimnis und kann antworten.
    secret: bytesToHex(crypto.getRandomValues(new Uint8Array(16))),
    perms: ['get_public_key', `sign_event:${art}`],
    name: 'Einundzwanzig',
    url: location.origin,
  });
  const pool = new SimplePool();
  let bunker: BunkerSigner | undefined;
  try {
    // Erst verbinden, dann den Code zeigen: fromURI hört nur auf neue Antworten (limit 0).
    // Wer den Code sofort in der App öffnet, wäre sonst schneller als das Abo.
    try {
      await bisAbbruch(pool.ensureRelay(ANMELDE_RELAY, { connectionTimeout: 5_000, abort: abbruch }), abbruch);
    } catch (fehler) {
      if (abbruch.aborted) throw fehler;
      throw new Hinweis('Die Verbindung zum Relay ist abgebrochen oder kam nicht zustande. Fordere bitte einen neuen QR-Code an.');
    }
    abbruch.throwIfAborted();
    const verbunden = nip46.BunkerSigner.fromURI(
      schluessel,
      adresse,
      { pool, timeout: WARTEZEIT, onauth: bestaetige },
      abbruch,
    );
    zeige(adresse);
    try {
      bunker = await bisAbbruch(verbunden, abbruch);
    } catch (fehler) {
      if (abbruch.aborted) throw fehler;
      throw new Hinweis('Die Verbindung zum Relay ist abgebrochen oder kam nicht zustande. Fordere bitte einen neuen QR-Code an.');
    }
    return await bisAbbruch(alsAnmeldung(bunker, bytesToHex(schluessel)), abbruch);
  } finally {
    schliesse(pool, bunker);
  }
}

let verbindung: { sitzung: string; bunker: BunkerSigner; trenne: () => void } | undefined;

export function trenne() {
  verbindung?.trenne();
  verbindung = undefined;
}

export async function signiere(a: Anmeldung, vorlage: EventTemplate, bestaetige: Bestaetigung): Promise<Event> {
  let event: Event;
  if (a.art === 'erweiterung') {
    const e = erweiterung();
    if (!e) throw new Hinweis('Deine Nostr-Erweiterung ist nicht erreichbar. Schalte sie ein oder melde dich neu an.');
    event = await e.signEvent(vorlage);
  } else {
    if (verbindung?.sitzung !== a.sitzung) {
      const { nip46, SimplePool, hexToBytes } = await werkzeuge();
      trenne();
      const pool = new SimplePool();
      const bunker = nip46.BunkerSigner.fromBunker(hexToBytes(a.sitzung), a.ziel, {
        pool,
        timeout: WARTEZEIT,
        onauth: bestaetige,
      });
      verbindung = { sitzung: a.sitzung, bunker, trenne: () => schliesse(pool, bunker) };
    }
    event = await verbindung!.bunker.signEvent(vorlage);
  }
  if (event.pubkey !== a.pubkey) {
    throw new Hinweis('Dein Signer nutzt gerade ein anderes Nostr-Konto. Melde dich ab und mit dem richtigen Konto neu an.');
  }
  return event;
}

// nostr-tools setzt bei Abort nur onabort und prüft nicht, ob das Signal schon abgebrochen ist.
function bisAbbruch<T>(versprechen: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(signal.reason);
    if (signal.aborted) stop();
    signal.addEventListener('abort', stop, { once: true });
    versprechen.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

// Erst abbestellen, dann auflegen: Sonst schickt nostr-tools die Abbestellung über eine geschlossene Verbindung.
function schliesse(pool: SimplePool, bunker?: BunkerSigner) {
  void bunker?.close();
  setTimeout(() => pool.destroy(), 100);
}

async function alsAnmeldung(bunker: BunkerSigner, sitzung: string): Promise<Anmeldung> {
  const pubkey = gueltig(await bunker.getPublicKey());
  // Das Geheimnis gilt nur für die erste Verbindung und wird nicht gespeichert.
  return { art: 'signer', pubkey, sitzung, ziel: { ...bunker.bp, secret: null } };
}

function gueltig(pubkey: string): string {
  if (!HEX64.test(pubkey)) throw new Hinweis('Der Signer hat keinen gültigen Nostr-Schlüssel geliefert.');
  return pubkey;
}

async function werkzeuge() {
  const [nip46, pure, { SimplePool }, { bytesToHex, hexToBytes }] = await Promise.all([
    import('nostr-tools/nip46'),
    import('nostr-tools/pure'),
    import('nostr-tools/pool'),
    import('nostr-tools/utils'),
  ]);
  return { nip46, pure, SimplePool, bytesToHex, hexToBytes };
}
