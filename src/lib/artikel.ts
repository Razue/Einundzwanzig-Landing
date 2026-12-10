import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { getDailyNews, type DailyNews } from './daily';
import { istDaily } from './daily-titel';
import { datumTag } from './format';

export type Artikel = CollectionEntry<'artikel'>;

export const RUBRIK_LABEL = { news: 'News', community: 'Community', wissen: 'Wissen', daily: 'Bitcoin Daily' } as const;
export type Rubrik = keyof typeof RUBRIK_LABEL;

// Gemeinsame Sicht auf eigene Artikel (Collection) und die täglichen Nachrichten von
// media.einundzwanzig.space (Feed), damit Karten und Raster beides gleich behandeln.
export interface Beitrag {
  id: string;
  titel: string;
  teaser: string;
  // Zweite Zeile unter dem Titel, nur auf der Artikelseite.
  unterzeile?: string;
  datum: Date;
  rubrik: Rubrik;
  href: string;
  // Link führt von der Seite weg.
  extern: boolean;
  // Inhalt stammt von einer anderen Quelle (Plattform), dann steht der Autor auf der Karte.
  fremd: boolean;
  autor: string;
  bild?: ImageMetadata;
  bildAlt: string;
  beispiel: boolean;
}

export async function getArtikel(): Promise<Artikel[]> {
  return (await getCollection('artikel')).sort((a, b) => b.data.datum.getTime() - a.data.datum.getTime());
}

export function artikelPfad(a: Artikel): string {
  return `/artikel/${a.id}/`;
}

export function zuBeitrag(a: Artikel): Beitrag {
  const { titel, teaser, datum, rubrik, autor, bild, bildAlt, beispiel } = a.data;
  return { id: a.id, titel, teaser, datum, rubrik, href: artikelPfad(a), extern: false, fremd: false, autor, bild, bildAlt: bildAlt ?? '', beispiel };
}

// Die Dailys heißen im Feed alle „₿ Bitcoin Daily“; hier bekommen sie die Schlagzeile aus ihrem Text,
// ohne Volltext oder Schlagzeile das Datum. Andere Beiträge der Plattform behalten ihren Titel, ohne
// vorangestelltes Emoji; ein öffnendes Anführungszeichen bleibt.
export function dailyZuBeitrag(n: DailyNews): Beitrag {
  const reinerTitel = n.titel.replace(/^[^\p{L}\p{N}#\p{Pi}\p{Ps}»"']+/u, '').trim();
  const daily = istDaily(n.titel);
  return {
    id: `daily-${n.id}`,
    titel: n.schlagzeile ?? (daily ? `Bitcoin Daily vom ${datumTag(n.datum)}` : reinerTitel),
    teaser: ohneDatum(n.zusammenfassung),
    unterzeile: n.unterzeile,
    datum: n.datum,
    rubrik: daily ? 'daily' : 'news',
    href: n.slug ? `/daily/${n.slug}/` : n.url,
    extern: !n.slug,
    fremd: true,
    autor: n.autor,
    bild: n.bild,
    bildAlt: '',
    beispiel: false,
  };
}

// Die Zusammenfassungen beginnen oft mit dem Datum („4 Nov., …“, „2. November 2026 …“); das steht schon daneben.
function ohneDatum(s: string): string {
  return s
    .replace(/^\s*\d{1,2}\.?\s*(?:Jan|Feb|Mär|Mar|Apr|Mai|May|Jun|Jul|Aug|Sep|Okt|Oct|Nov|Dez|Dec)\p{L}*\.?,?\s*(?:\d{4})?\s*[,:–-]?\s*/u, '')
    .trim();
}

// Eigene Artikel und tägliche Nachrichten zusammen, neueste zuerst.
export async function getBeitraege(): Promise<Beitrag[]> {
  const [eigene, daily] = await Promise.all([getArtikel(), getDailyNews()]);
  return [...eigene.map(zuBeitrag), ...daily.map(dailyZuBeitrag)].sort((a, b) => b.datum.getTime() - a.datum.getTime());
}

// Wie viele Beiträge je Rubrik, für die Rubrik-Pillen und die Rubrikseiten.
export function rubrikAnzahl(beitraege: Beitrag[]): Partial<Record<Rubrik, number>> {
  const anzahl: Partial<Record<Rubrik, number>> = {};
  for (const b of beitraege) anzahl[b.rubrik] = (anzahl[b.rubrik] ?? 0) + 1;
  return anzahl;
}
