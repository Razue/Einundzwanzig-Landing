// Content-Loader für die Collection „daily“: je Feed-Eintrag mit Volltext ein Eintrag, gerendert mit
// Astros Markdown-Pipeline. Bilder zeigen auf die vorab geladenen Dateien in src/data/daily-bilder/;
// der virtuelle Dateipfad dort sorgt dafür, dass Astro sie wie eigene Bilder optimiert. Rohes HTML
// im Markdown wird zu sichtbarem Text, Links gehen nur auf http(s), mailto und Anker und tragen nach außen
// rel="noopener", Werbebanner der Autoren die Zeile „Werbung“, fehlende Bilder entfallen, Überschriften
// hängen sich lückenlos unter die h1 der Seite.
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Loader } from 'astro/loaders';
import { getDailyNewsAlle } from './daily';
import { getDailyEvents } from './daily-events';

const BILDER = resolve('src/data/daily-bilder');
// Verlinkte Bilder, die zu ihrer Quelle führen (Video, Beitrag auf X), sind keine Werbung. Jedes andere
// verlinkte Bild gilt als Werbebanner, damit ein neuer Partner der Autoren nie ohne Kennzeichnung erscheint.
// Erlaubt sind nur genau diese Adressformen, bis zum Ende geprüft: Ein ganzer Host als Ausnahme ließe
// Weiterleitungen (youtube.com/redirect) und Pfade mit „..“ durch.
const QUELLE =
  /^https?:\/\/(?:(?:www\.)?youtu\.be\/[\w-]+|(?:www\.)?youtube\.com\/(?:watch|(?:live|shorts)\/[\w-]+)|(?:(?:www\.)?(?:x|twitter)\.com|nitter\.net|nitter\.tiekoetter\.is)\/\w+\/status\/\d+)(?:[?#]|$)/i;
// Aussehen: .werbe-etikett in src/styles/global.css.
const ETIKETT = '<span class="etikett werbe-etikett">Werbung · Partnerlink der Autoren</span>';

export function dailyLoader(): Loader {
  return {
    name: 'daily-volltext',
    async load({ store, parseData, renderMarkdown, generateDigest, logger }) {
      const events = getDailyEvents();
      const dateien = readdirSync(BILDER);
      // Gleiche Namensregel wie in scripts/daily-bilder.mjs.
      const lokal = (url: string): string | undefined => {
        const name = createHash('sha256').update(url).digest('hex').slice(0, 16);
        return dateien.find((f) => f.startsWith(name + '.'));
      };
      store.clear();
      let anzahl = 0;
      for (const news of await getDailyNewsAlle()) {
        const e = events.get(news.d);
        if (!e) continue;
        const { bild: _bild, ...felder } = news;
        const data = await parseData({ id: e.slug, data: { ...felder, slug: e.slug, njump: e.njump } });
        const rendered = await renderMarkdown(bereinigen(e.content, lokal), { fileURL: pathToFileURL(resolve(BILDER, `${e.slug}.md`)) });
        // Zweite Linie nach bereinigen(): Links nur mit http(s), mailto oder Anker, gesucht wird nur in
        // öffnenden a-Tags, damit Codebeispiele im Text heil bleiben. Zum Schluss wird der Platzhalter
        // für „<“ als &lt; ausgegeben. Externe Links bekommen rel="noopener" wie überall auf der Seite. Ein
        // verlinktes Bild ist ein Werbebanner der Autoren: zusätzlich sponsored und darüber die Zeile
        // „Werbung“, die im Text der Autoren fehlt. Ausgenommen sind Bilder, die zu ihrer Quelle führen. Als
        // verlinktes Bild zählt jeder Link, der irgendwo ein Bild enthält, auch hinter Text oder in Hervorhebung.
        rendered.html = stufeTiefer(rendered.html)
          .replace(/<a\b(?:[^>"]|"[^"]*")*>(?=((?:(?!<\/a>)[\s\S])*?<img\b)?)/g, (tag, bild?: string) => {
            const sauber = tag.replace(/\shref="(?!https?:\/\/|mailto:|#)[^"]*"/g, '');
            const ziel = /\shref="(https?:\/\/[^"]*)"/.exec(sauber)?.[1];
            if (!ziel) return sauber;
            const werbung = !!bild && !QUELLE.test(ziel);
            return (werbung ? ETIKETT : '') + sauber.replace(/>$/, ` rel="${werbung ? 'sponsored noopener' : 'noopener'}">`);
          })
          .replace(/\uE000/g, '&lt;');
        store.set({
          id: e.slug,
          data,
          rendered,
          filePath: `src/data/daily-bilder/${e.slug}.md`,
          assetImports: rendered.metadata?.imagePaths,
          digest: generateDigest({ id: e.id, data }),
        });
        anzahl++;
      }
      logger.info(`${anzahl} Ausgaben mit Volltext`);
    },
  };
}

function bereinigen(md: string, lokal: (url: string) => string | undefined): string {
  // Leeres Frontmatter vorweg: Sonst liest Astro einen Text, der mit „---“ oder „+++“ beginnt, als
  // Frontmatter, und der Build bricht ab oder verschluckt den Anfang.
  return '---\n---\n' + md
    .replace(/\uE000/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    // Verlinkte Bilder ohne Alternativtext (Werbebanner) heißen wie ihr Ziel, sonst hätte der Link keinen Namen.
    .replace(/\[!\[\]\(([^)]*)\)\]\((https?:\/\/(?:www\.)?([a-z0-9.-]+)[^)]*)\)/gi, '[![$3]($1)]($2)')
    .replace(/!\[(?:([^\]]*)\]\((https?:\/\/[^)\s]+)[^)\n]*\))?/g, (_, alt: string, url?: string) => {
      // Jede andere Bildform wird Text, sonst bliebe ein Fremdbild oder ein Pfad, an dem der Build scheitert.
      if (!url) return '!\\[';
      const datei = lokal(url);
      // Ein fehlendes Bild hinterlässt ein Leerzeichen, damit sich davor und dahinter keine neue Bildform zusammensetzt.
      return datei ? `![${alt}](./${datei})` : ' ';
    })
    // Rohes HTML wird Text: Jedes „<“ wird zum Platzhalter U+E000, statt Tags per Muster zu entfernen
    // (das ließ sich mit verschachtelten oder umbrochenen Tags umgehen). Der Renderer reicht das Zeichen
    // in Text, Code und Attributen unverändert durch, der Loader gibt es danach als &lt; aus.
    // Autolinks wie <https://…> bleiben erhalten.
    .replace(/<(?!https?:\/\/[^\s<>]*>)/g, '\uE000')
    // Zeilen, die nur aus „#“ bestehen, ergäben leere Überschriften.
    .replace(/^#{1,6}[ \t]*$/gm, '');
}

// Überschriften hängen sich lückenlos unter die h1 der Seite: Beginnt ein Text mit „##“ oder überspringt
// er eine Stufe, entstünde sonst ein Sprung wie von h1 auf h3. Aufeinanderfolgende gleiche Stufen unter
// derselben Überschrift bleiben Geschwister; ein „##“ vor dem ersten „#“ steht auf der Stufe des „#“.
function stufeTiefer(html: string): string {
  // Offene Gliederung als [Stufe im Text, Stufe auf der Seite]; zuunterst die h1 der Seite.
  const offen: [number, number][] = [[0, 1]];
  // Nur echte Tags: Der Renderer gibt Überschriften mit id aus, „<h1“ in einem Linktitel zählt nicht.
  return html.replace(/<(\/?)h([1-6])(?= (?:id|class)="|>)/g, (_, schluss: string, n: string) => {
    if (!schluss) {
      while (offen[offen.length - 1][0] >= Number(n)) offen.pop();
      offen.push([Number(n), Math.min(offen[offen.length - 1][1] + 1, 6)]);
    }
    return `<${schluss}h${offen[offen.length - 1][1]}`;
  });
}
