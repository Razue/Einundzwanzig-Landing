import type { KATEGORIE_SLUGS } from '../content.config';

export type KategorieSlug = (typeof KATEGORIE_SLUGS)[number];

export interface Kategorie {
  slug: KategorieSlug;
  titel: string;
  intro: string;
}

export const KATEGORIEN: Kategorie[] = [
  {
    slug: 'kaufen',
    titel: 'Bitcoin kaufen',
    intro:
      'Vom Sparplan bis zum Handel von Person zu Person. Wir zeigen bei jedem Anbieter, wie viel Identitätsprüfung er verlangt. Ohne KYC zu kaufen ist für Privatpersonen legal, kostet aber meist einen Aufschlag.',
  },
  {
    slug: 'karten',
    titel: 'Karten ohne KYC',
    intro:
      'Prepaid-Karten und Gutscheine, die du mit Bitcoin oder Lightning bezahlst, ohne einen Ausweis hochzuladen. Sie ersetzen kein Bankkonto: Das Guthaben ist nicht wie dort abgesichert, die Gebühren sind höher als bei einer Bankkarte, und Anbieter haben schon nachträglich eine Identitätsprüfung eingeführt oder den Dienst eingestellt. Lade nur auf, was du bald ausgibst.',
  },
  {
    slug: 'esim',
    titel: 'eSIM mit Bitcoin bezahlen',
    intro:
      'Datentarife fürs Ausland als eSIM, bezahlt mit Bitcoin oder Lightning. Die eSIM kommt in der Regel als QR-Code. Prüfe vor dem Kauf, ob dein Gerät eSIM unterstützt und für welches Land und welche Laufzeit der Tarif gilt.',
  },
  {
    slug: 'domains',
    titel: 'Domains mit Bitcoin bezahlen',
    intro:
      'Registrare und Hoster, die Bitcoin oder Lightning annehmen. Eine Domain ist ein Abo: Prüfe, ob auch die Verlängerung mit Bitcoin geht und welche Angaben der Registrar zum Inhaber verlangt.',
  },
  {
    slug: 'ki',
    titel: 'KI mit Bitcoin bezahlen',
    intro:
      'Guthaben für KI-Modelle, bezahlt mit Bitcoin oder Lightning statt mit Kreditkarte und Abo. Prüfe, welche Modelle du bekommst, wie abgerechnet wird und was der Anbieter mit deinen Eingaben macht.',
  },
  {
    slug: 'wallets',
    titel: 'Hardware Wallets',
    intro:
      'Eigene Schlüssel, eigene Coins. Eine Hardware Wallet hält die Schlüssel offline. Welche zu dir passt, hängt davon ab, ob du Bitcoin-only willst, ein Display brauchst oder selbst bauen magst.',
  },
  {
    slug: 'nostr',
    titel: 'Nostr und Lightning',
    intro:
      'Die Werkzeuge, mit denen die Community kommuniziert und bezahlt: Relays, Namen, eigene Lightning-Knoten. Vieles davon finanziert direkt den Verein statt eines Konzerns.',
  },
  {
    slug: 'steuer',
    titel: 'Steuer',
    intro:
      'Bitcoin ist in Deutschland nach einem Jahr Haltefrist steuerfrei, vorher nicht. Wer handelt, braucht eine saubere Aufstellung. Diese Werkzeuge lesen Transaktionen ein und erzeugen den Report fürs Finanzamt.',
  },
  {
    slug: 'buecher-events',
    titel: 'Bücher und Events',
    intro: 'Lesen, treffen, mitdiskutieren. Verlage und Konferenzen aus dem Umfeld der Community.',
  },
];

// Eine Empfehlung steht in ihrer Kategorie und in allen, die sie unter auch_in nennt.
export function inKategorie(d: { kategorie: KategorieSlug; auch_in: KategorieSlug[] }, slug: KategorieSlug): boolean {
  return d.kategorie === slug || d.auch_in.includes(slug);
}

export function kategorie(slug: string): Kategorie | undefined {
  return KATEGORIEN.find((k) => k.slug === slug);
}
