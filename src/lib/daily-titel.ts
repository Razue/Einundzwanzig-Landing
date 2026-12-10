// Überschrift einer Bitcoin-Daily-Ausgabe. Im Feed heißen alle Ausgaben gleich („₿ Bitcoin Daily“);
// ihre eigentliche Schlagzeile setzen die Autoren als „# …“ in die erste Zeile des Textes.

// Längere Schlagzeilen werden am Gedankenstrich geteilt: vorn der Titel, dahinter die Unterzeile.
const MAX = 90;
// Kürzer soll der Teil vor dem Gedankenstrich nicht sein, sonst trägt er keine Aussage.
const KOPF_MIN = 20;
// Darunter ist es eine Zwischenüberschrift („Technik“), keine Schlagzeile.
const SCHLAGZEILE_MIN = 10;

export function istDaily(titel: string): boolean {
  return /^[^\p{L}\p{N}#]*bitcoin daily/iu.test(titel);
}

// Schlagzeile aus der ersten Zeile des Markdown-Textes und der Text ohne diese Zeile. null, wenn der
// Text nicht mit einer Überschrift erster Stufe beginnt.
export function schlagzeileAusText(md: string): { schlagzeile: string; text: string } | null {
  const m = md.match(/^\s*#[ \t]+(.+)(?:\r?\n|$)/);
  if (!m) return null;
  // Auszeichnung raus, die Seite gibt die Schlagzeile als reinen Text aus.
  const schlagzeile = m[1]
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`]+/g, '')
    .replace(/&#x20;|&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return schlagzeile.length < SCHLAGZEILE_MIN ? null : { schlagzeile, text: md.slice(m[0].length) };
}

// Titel für Karten und Seitenkopf. Was hinter dem Gedankenstrich stand, steht auf der Artikelseite
// als Unterzeile.
export function teilen(schlagzeile: string): { titel: string; unterzeile?: string } {
  if (schlagzeile.length <= MAX) return { titel: schlagzeile };
  // Genau ein Gedankenstrich: Zwei rahmen einen Einschub, davor steht dann keine fertige Aussage.
  const striche = [...schlagzeile.matchAll(/\s[–—-]\s/g)];
  if (striche.length !== 1) return { titel: schlagzeile };
  const [strich] = striche;
  const titel = schlagzeile.slice(0, strich.index).trim();
  const unterzeile = schlagzeile.slice(strich.index + strich[0].length).trim();
  if (titel.length < KOPF_MIN || !unterzeile) return { titel: schlagzeile };
  return { titel, unterzeile: unterzeile.charAt(0).toUpperCase() + unterzeile.slice(1) };
}
