// Wechselnde Auswahl zur Build-Zeit, ohne Skript im Browser. Der Build läuft stündlich, die Auswahl rückt
// einmal am Tag weiter.
const heute = () => Math.floor(Date.now() / 86_400_000);

// Für einzelne Plätze (Partnerlink am Artikelende): die ganze Liste, gedreht auf den heutigen Anfang. Wo
// eine Seite in der Reihe beginnt, bestimmt der Hash ihres Namens, damit nicht alle Seiten am selben Tag
// dasselbe zeigen.
export function rotiere<T>(liste: T[], seite: string, tag = heute()): T[] {
  if (liste.length === 0) return liste;
  let hash = 0;
  for (const zeichen of seite) hash = (hash * 31 + zeichen.codePointAt(0)!) % 1_000_003;
  const start = (tag + hash) % liste.length;
  return [...liste.slice(start), ...liste.slice(0, start)];
}

// Für den Kasten der Startseite: je Tag `anzahl` Gruppen reihum, aus jeder Gruppe reihum der nächste
// Eintrag. So kommt jede Gruppe gleich oft dran und in ihr jeder Eintrag. Leere Gruppen vorher aussortieren.
export function reihum<T>(gruppen: T[][], anzahl: number, tag = heute()): T[] {
  return Array.from({ length: Math.min(anzahl, gruppen.length) }, (_, i) => {
    const platz = tag * anzahl + i;
    const gruppe = gruppen[platz % gruppen.length];
    return gruppe[Math.floor(platz / gruppen.length) % gruppe.length];
  });
}
