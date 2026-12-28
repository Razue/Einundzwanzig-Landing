import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { dailyLoader } from './lib/daily-loader';
import { z } from 'astro/zod';

export const STATUS = ['live', 'beta', 'idee'] as const;
export const KATEGORIE_SLUGS = ['kaufen', 'karten', 'esim', 'domains', 'ki', 'wallets', 'nostr', 'steuer', 'buecher-events'] as const;
export const KYC = ['keine', 'leicht', 'voll', 'entfaellt'] as const;

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    name: z.string(),
    kurz: z.string().max(120),
    status: z.enum(STATUS),
    offiziell: z.boolean().default(false),
    themen: z.array(z.string()).default([]),
    links: z
      .object({
        web: z.url().optional(),
        repo: z.url().optional(),
        nostr: z.string().optional(),
        zapstore: z.url().optional(),
        appstore: z.url().optional(),
        rss: z.url().optional(),
      })
      .default({}),
    // Position auf der Ökosystem-Karte. Fehlt der Wert, erscheint das Projekt nur in der Liste.
    karte: z.number().int().optional(),
  }),
});

const empfehlungen = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/empfehlungen' }),
  schema: z
    .object({
      anbieter: z.string(),
      kategorie: z.enum(KATEGORIE_SLUGS),
      // Weitere Kategorien, in denen der Anbieter zusätzlich erscheint.
      auch_in: z.array(z.enum(KATEGORIE_SLUGS)).default([]),
      kyc: z.enum(KYC),
      laender: z.array(z.string()).default([]),
      // Nur https: Der Wert steht als Link unter jedem Artikel, z.url() allein ließe auch javascript: durch.
      url: z.url({ protocol: /^https$/ }),
      // Pflichtfeld ohne Default: jede Empfehlung muss sich entscheiden.
      werbelink: z.boolean(),
      programm: z.enum(['bestaetigt', 'offen', 'kein']),
      code: z.string().optional(),
      vorteil: z.string(),
      risiken: z.string().optional(),
      geprueft_am: z.coerce.date(),
      reihenfolge: z.number().default(50),
    })
    .refine((d) => !d.werbelink || d.programm === 'bestaetigt', {
      error: 'werbelink: true ist nur mit programm: bestaetigt erlaubt',
    })
    .refine((d) => !d.werbelink || d.url.length > 0, {
      error: 'Werbelink braucht eine URL',
    }),
});

const news = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/news' }),
  schema: z.object({
    titel: z.string(),
    datum: z.coerce.date(),
    url: z.string().optional(),
    quelle: z.string().default('Hub'),
  }),
});

export const RUBRIKEN = ['news', 'community', 'wissen'] as const;

// Artikel für die täglichen Nachrichten (Entwurf „Daily“). MDX, damit Empfehlungen im Text stehen
// können: <Empfehlung slug="bitbox02" />, oder wechselnd <Empfehlung thema="esim" />. Beispielartikel tragen
// beispiel: true und ein sichtbares Etikett.
const artikel = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/artikel' }),
  schema: ({ image }) =>
    z
      .object({
        titel: z.string().max(110),
        teaser: z.string().max(240),
        datum: z.coerce.date(),
        rubrik: z.enum(RUBRIKEN),
        autor: z.string().default('Redaktion'),
        bild: image().optional(),
        bildAlt: z.string().optional(),
        beispiel: z.boolean().default(false),
      })
      .refine((d) => !d.bild || !!d.bildAlt, { error: 'Ein Bild braucht bildAlt' }),
});

// Tägliche Nachrichten als Volltext, siehe src/lib/daily-loader.ts. Felder wie DailyNews plus slug und njump.
const daily = defineCollection({
  loader: dailyLoader(),
  schema: z.object({
    id: z.string(),
    d: z.string(),
    slug: z.string(),
    titel: z.string(),
    zusammenfassung: z.string(),
    url: z.string().url(),
    datum: z.date(),
    autor: z.string(),
    bildUrl: z.string().url().optional(),
    schlagzeile: z.string().optional(),
    unterzeile: z.string().optional(),
    njump: z.string().url(),
  }),
});

export const collections = { projects, empfehlungen, news, artikel, daily };
