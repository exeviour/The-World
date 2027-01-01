import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import dns from 'node:dns/promises';
import net from 'node:net';
import { fileURLToPath } from 'url';
import Parser from 'rss-parser';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Strict allowlist of NewsPro categories
const ALLOWED_CATEGORIES = new Set([
  'Current Affairs',
  'Presidential Affairs',
  'Business',
  'Hurumende Diaspora',
  'Sports',
  'Entertainment',
  'Africa News',
  'World News',
  'Crime & Courts',
  'Feature',
  'Stories',
  'Novels',
  'Poems',
  'Debates',
  'Public Speakings',
  'Technology',
  'Science',
  'Health',
]);

interface FeedDefinition {
  id: string;
  label: string;
  url: string;
  category: string;
  sourceName: string;
  defaultEnabled: boolean;
  editorialPlate: string;
}

// Strictly allowlisted public RSS feeds (zero arbitrary URL fetching)
const ALLOWED_FEEDS: FeedDefinition[] = [
  {
    id: 'bbc-africa',
    label: 'BBC Africa',
    url: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml',
    category: 'Africa News',
    sourceName: 'BBC News Africa',
    defaultEnabled: true,
    editorialPlate: 'africa-continent',
  },
  {
    id: 'bbc-world',
    label: 'BBC World News',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    category: 'World News',
    sourceName: 'BBC World',
    defaultEnabled: true,
    editorialPlate: 'global-meridian',
  },
  {
    id: 'bbc-business',
    label: 'BBC Business',
    url: 'https://feeds.bbci.co.uk/news/business/rss.xml',
    category: 'Business',
    sourceName: 'BBC Business',
    defaultEnabled: true,
    editorialPlate: 'market-horizon',
  },
  {
    id: 'bbc-tech',
    label: 'BBC Technology',
    url: 'https://feeds.bbci.co.uk/news/technology/rss.xml',
    category: 'Technology',
    sourceName: 'BBC Technology',
    defaultEnabled: true,
    editorialPlate: 'quantum-wave',
  },
  {
    id: 'bbc-science',
    label: 'BBC Science',
    url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
    category: 'Science',
    sourceName: 'BBC Science',
    defaultEnabled: false,
    editorialPlate: 'quantum-wave',
  },
  {
    id: 'bbc-health',
    label: 'BBC Health',
    url: 'https://feeds.bbci.co.uk/news/health/rss.xml',
    category: 'Health',
    sourceName: 'BBC Health',
    defaultEnabled: false,
    editorialPlate: 'health-pulse',
  },
  {
    id: 'bbc-entertainment',
    label: 'BBC Entertainment',
    url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml',
    category: 'Entertainment',
    sourceName: 'BBC Arts & Culture',
    defaultEnabled: false,
    editorialPlate: 'cinema-grid',
  },
  {
    id: 'bbc-sport',
    label: 'BBC Sport',
    url: 'https://feeds.bbci.co.uk/sport/rss.xml',
    category: 'Sports',
    sourceName: 'BBC Sport',
    defaultEnabled: true,
    editorialPlate: 'sports-arena',
  },
  {
    id: 'allafrica-zimbabwe',
    label: 'AllAfrica Zimbabwe',
    url: 'https://allafrica.com/tools/headlines/rdf/zimbabwe/headlines.rdf',
    category: 'Current Affairs',
    sourceName: 'AllAfrica',
    defaultEnabled: true,
    editorialPlate: 'civic-forum',
  },
  {
    id: 'guardian-world',
    label: 'The Guardian World',
    url: 'https://www.theguardian.com/world/rss',
    category: 'World News',
    sourceName: 'The Guardian',
    defaultEnabled: false,
    editorialPlate: 'global-meridian',
  },
];

const FEED_BY_ID = new Map(ALLOWED_FEEDS.map((f) => [f.id, f]));

const rssParser = new Parser({
  timeout: 8000,
  headers: {
    'User-Agent': 'NewsProReader/1.0 (+https://newspro.app)',
    Accept: 'application/rss+xml, application/xml, text/xml, */*',
  },
  customFields: {
    item: [
      ['content:encoded', 'contentEncoded'],
      ['media:thumbnail', 'mediaThumbnail'],
      ['media:content', 'mediaContent'],
    ],
  },
});

// Shared server-side Gemini client
const geminiClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Lightweight in-memory caches (10 min TTL for feeds, 30 min TTL for extracted articles)
const RSS_CACHE_TTL_MS = 10 * 60 * 1000;
const ARTICLE_CACHE_TTL_MS = 30 * 60 * 1000;
const rssCache = new Map<string, { fetchedAt: number; items: NormalizedArticlePayload[] }>();
const newsApiCache = new Map<string, { fetchedAt: number; items: NormalizedArticlePayload[] }>();
const knownArticleSources = new Map<
  string,
  { url: string; sourceName: string; title: string }
>();
const fullArticleCache = new Map<
  string,
  { fetchedAt: number; paragraphs: string[]; extracted: boolean; sourceName: string }
>();

const ALLOWED_PUBLISHER_HOSTS = [
  'bbc.com',
  'bbc.co.uk',
  'theguardian.com',
  'allafrica.com',
  'reuters.com',
  'apnews.com',
  'cnbc.com',
  'nbcnews.com',
  'abcnews.go.com',
  'cbsnews.com',
  'espn.com',
  'washingtonpost.com',
  'nytimes.com',
  'aljazeera.com',
  'cnn.com',
  'npr.org',
  'dw.com',
  'france24.com',
  'bloomberg.com',
  'forbes.com',
  'techcrunch.com',
  'theverge.com',
  'wired.com',
  'arstechnica.com',
  'pagesix.com',
  'yahoo.com',
  'herald.co.zw',
  'newsday.co.zw',
  'zimlive.com',
  'chronicle.co.zw',
  'sundaymail.co.zw',
];

function registerKnownArticle(entry: NormalizedArticlePayload): void {
  if (!entry.sourceUrl) return;
  if (knownArticleSources.size >= 600) {
    const oldestKey = knownArticleSources.keys().next().value;
    if (oldestKey) knownArticleSources.delete(oldestKey);
  }
  knownArticleSources.set(entry.id, {
    url: entry.sourceUrl,
    sourceName: entry.sourceName,
    title: entry.title,
  });
}

function isAllowedPublisherHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return ALLOWED_PUBLISHER_HOSTS.some(
    (allowed) => lower === allowed || lower.endsWith(`.${allowed}`)
  );
}

function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (family === 6) {
    if (ip === '::1' || ip === '::' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb') || ip.startsWith('ff')) {
      return true;
    }
    if (ip.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(ip.slice('::ffff:'.length));
    }
    return false;
  }
  return true;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&hellip;/gi, '…')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    });
}

function extractParagraphsFromHtml(html: string): string[] {
  const withoutNoise = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|iframe|nav|header|footer|aside|form|button|figure|figcaption)[^>]*>[\s\S]*?<\/\1>/gi, ' ');

  const articleMatch = withoutNoise.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = withoutNoise.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const scope =
    articleMatch && articleMatch[1].length > 400
      ? articleMatch[1]
      : mainMatch && mainMatch[1].length > 400
        ? mainMatch[1]
        : withoutNoise;

  const noisePattern =
    /^(cookie|accept all|manage preferences|sign up|subscribe|newsletter|advertisement|read more|follow us|share this|all rights reserved|copyright ©|terms of use|privacy policy|skip to content|log in|already a subscriber|get the latest|watch:|listen:|related topics|image source|image caption)/i;

  const rawParagraphs = scope.match(/<p[^>]*>[\s\S]*?<\/p>/gi) ?? [];
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const pTag of rawParagraphs) {
    const text = decodeHtmlEntities(pTag.replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length < 48 || text.length > 2600) continue;
    if (noisePattern.test(text)) continue;
    if (/copyright\s*©?\s*\d{4}/i.test(text)) continue;
    if (seen.has(text)) continue;
    seen.add(text);
    cleaned.push(text);
    if (cleaned.length >= 40) break;
  }

  if (cleaned.length >= 3) return cleaned;

  // Fallback: extract structured JSON-LD articleBody when publishers render text via script data
  const jsonLdMatches = html.match(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  if (jsonLdMatches) {
    const findArticleBody = (node: unknown): string => {
      if (!node || typeof node !== 'object') return '';
      if (Array.isArray(node)) {
        for (const item of node) {
          const found = findArticleBody(item);
          if (found.length > 120) return found;
        }
        return '';
      }
      const record = node as Record<string, unknown>;
      if (typeof record.articleBody === 'string' && record.articleBody.trim().length > 120) {
        return record.articleBody.trim();
      }
      if (record['@graph']) {
        return findArticleBody(record['@graph']);
      }
      return '';
    };

    for (const block of jsonLdMatches) {
      const inner = block.replace(/^<script[^>]*>|<\/script>$/gi, '').trim();
      try {
        const parsed = JSON.parse(inner);
        const bodyText = findArticleBody(parsed);
        if (bodyText) {
          const decoded = decodeHtmlEntities(bodyText).replace(/\r\n/g, '\n');
          const splitParas = decoded
            .split(/\n{2,}|\n/)
            .map((p) => p.replace(/\s+/g, ' ').trim())
            .filter((p) => p.length >= 40 && p.length <= 3000);
          if (splitParas.length >= 2) return splitParas.slice(0, 40);
          if (decoded.length >= 160) {
            const sentences = decoded.match(/[^.!?]+[.!?]+/g) ?? [decoded];
            const grouped: string[] = [];
            for (let i = 0; i < sentences.length; i += 3) {
              const chunk = sentences.slice(i, i + 3).join(' ').trim();
              if (chunk.length >= 30) grouped.push(chunk);
            }
            if (grouped.length >= 2) return grouped.slice(0, 30);
          }
        }
      } catch {
        // Ignore malformed JSON-LD blocks
      }
    }
  }

  return cleaned;
}

async function validatePublicUrl(urlStr: string): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return null;
  if (!parsed.hostname || net.isIP(parsed.hostname) !== 0) return null;
  if (parsed.hostname.toLowerCase() === 'localhost' || parsed.hostname.endsWith('.local')) {
    return null;
  }
  try {
    const records = await dns.lookup(parsed.hostname, { all: true });
    if (records.length === 0) return null;
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) return null;
    }
  } catch {
    return null;
  }
  return parsed;
}

async function safeFetchArticleHtml(initialUrl: string): Promise<string | null> {
  let currentUrl = initialUrl;
  const maxBytes = 2 * 1024 * 1024;

  for (let hop = 0; hop < 4; hop += 1) {
    const safeUrl = await validatePublicUrl(currentUrl);
    if (!safeUrl) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    try {
      const response = await fetch(safeUrl.toString(), {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; NewsProReader/1.0; +https://newspro.app)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) return null;
        currentUrl = new URL(location, safeUrl).toString();
        continue;
      }

      if (!response.ok) return null;
      const contentType = response.headers.get('content-type') ?? '';
      if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) return null;

      const reader = response.body?.getReader();
      if (!reader) return null;

      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) break;
          chunks.push(value);
        }
      }

      const combined = new Uint8Array(total > maxBytes ? maxBytes : total);
      let offset = 0;
      for (const chunk of chunks) {
        const remaining = combined.byteLength - offset;
        if (remaining <= 0) break;
        const slice = chunk.byteLength > remaining ? chunk.subarray(0, remaining) : chunk;
        combined.set(slice, offset);
        offset += slice.byteLength;
      }
      return new TextDecoder('utf-8', { fatal: false }).decode(combined);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

const CATEGORY_PLATE_MAP: Record<string, string> = {
  'Current Affairs': 'civic-forum',
  'Presidential Affairs': 'civic-forum',
  Business: 'market-horizon',
  'Hurumende Diaspora': 'diaspora-bridge',
  Sports: 'sports-arena',
  Entertainment: 'cinema-grid',
  'Africa News': 'africa-continent',
  'World News': 'global-meridian',
  'Crime & Courts': 'court-scales',
  Feature: 'africa-continent',
  Stories: 'literary-folio',
  Novels: 'literary-folio',
  Poems: 'literary-folio',
  Debates: 'debate-podium',
  'Public Speakings': 'debate-podium',
  Technology: 'quantum-wave',
  Science: 'quantum-wave',
  Health: 'health-pulse',
};

const NEWSAPI_CATEGORY_MAP = new Map<string, string>([
  ['Business', 'business'],
  ['Entertainment', 'entertainment'],
  ['Health', 'health'],
  ['Science', 'science'],
  ['Sports', 'sports'],
  ['Technology', 'technology'],
  ['Current Affairs', 'general'],
  ['World News', 'general'],
]);

const NEWSAPI_QUERY_MAP = new Map<string, string>([
  ['Presidential Affairs', 'president OR cabinet OR parliament'],
  ['Hurumende Diaspora', 'Zimbabwe diaspora OR remittances'],
  ['Africa News', 'Africa OR SADC OR Zimbabwe'],
  ['Crime & Courts', 'court verdict OR police investigation OR trial'],
  ['Feature', 'in-depth report OR documentary'],
]);

function cleanNewsApiContent(raw: unknown): string {
  const cleaned = stripHtml(String(raw ?? ''));
  return cleaned.replace(/\s*\[\+\d+\s+chars\]\s*$/i, '').trim();
}

// Lightweight sliding-window rate limiter per IP
const rateBuckets = new Map<string, number[]>();
function isRateLimited(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (hits.length >= maxRequests) {
    rateBuckets.set(key, hits);
    return true;
  }
  hits.push(now);
  rateBuckets.set(key, hits);
  return false;
}

interface CitationItem {
  title: string;
  url: string;
}

interface NormalizedArticlePayload {
  id: string;
  title: string;
  dek: string;
  category: string;
  subtopics: string[];
  author: { name: string; role: string };
  publishedAt: string;
  publishedTimestamp: number;
  readMinutes: number;
  viewsCount: number;
  isFeatured: boolean;
  isTrending: boolean;
  sourceType: 'live_rss' | 'web_briefing';
  sourceName: string;
  sourceUrl: string;
  imageUrl?: string;
  imageAlt: string;
  figureCaption: string;
  editorialPlate: string;
  pullQuote?: string;
  body: string[];
  citations: CitationItem[];
}

function stripHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function safeHttpUrl(candidate: unknown): string {
  if (typeof candidate !== 'string') return '';
  const trimmed = candidate.trim().replace(/&amp;/g, '&');
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 1000);
    }
  } catch {
    return '';
  }
  return '';
}

function makeSlugId(prefix: string, seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return `${prefix}-${hash.toString(36)}`;
}

function formatEditorialDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Today';
  }
}

function inferCategoryFromText(title: string, fallback: string): string {
  const lower = title.toLowerCase();
  if (/president|state house|cabinet|executive|summit/.test(lower)) {
    return 'Presidential Affairs';
  }
  if (/court|police|judge|arrest|trial|verdict|magistrate|crime/.test(lower)) {
    return 'Crime & Courts';
  }
  if (/diaspora|remittance|consulate|embassy|passport/.test(lower)) {
    return 'Hurumende Diaspora';
  }
  if (
    /\b(match|goal|cup|football|cricket|rugby|olympic|sprint|league|coach|nfl|nba|mlb|pro bowl|soccer|tennis|ufc|formula 1|f1)\b/.test(
      lower
    )
  ) {
    return 'Sports';
  }
  if (
    /\b(stock|market|inflation|bank|earnings|economy|gdp|tariff|merger|investor|cnbc)\b/.test(
      lower
    )
  ) {
    return 'Business';
  }
  if (
    /\b(movie|film|album|celebrity|engagement|wedding|oscars|grammy|netflix|actor|singer|hollywood)\b/.test(
      lower
    )
  ) {
    return 'Entertainment';
  }
  if (/\b(ai|software|chip|cyber|smartphone|apple|google|microsoft|startup|robot)\b/.test(lower)) {
    return 'Technology';
  }
  return fallback;
}

function extractRssImage(item: Record<string, unknown>): string | undefined {
  const enclosure = item.enclosure as { url?: unknown } | undefined;
  const enclosureUrl = safeHttpUrl(enclosure?.url);
  if (enclosureUrl) return enclosureUrl;

  const mediaThumb = item.mediaThumbnail as { $?: { url?: unknown } } | undefined;
  const thumbUrl = safeHttpUrl(mediaThumb?.$?.url);
  if (thumbUrl) return thumbUrl;

  const mediaContent = item.mediaContent as { $?: { url?: unknown } } | undefined;
  const contentUrl = safeHttpUrl(mediaContent?.$?.url);
  if (contentUrl) return contentUrl;

  return undefined;
}

async function fetchSingleFeed(
  feed: FeedDefinition,
  forceRefresh: boolean
): Promise<NormalizedArticlePayload[]> {
  const cached = rssCache.get(feed.id);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < RSS_CACHE_TTL_MS) {
    return cached.items;
  }

  const parsed = await rssParser.parseURL(feed.url);
  const rawItems = (parsed.items ?? []).slice(0, 6);

  const normalized: NormalizedArticlePayload[] = rawItems
    .map((item) => {
      const title = stripHtml(String(item.title ?? '')).slice(0, 210);
      if (title.length < 4) return null;

      const sourceUrl = safeHttpUrl(item.link ?? item.guid);
      const rawRichContent = String(
        (item as unknown as Record<string, unknown>).contentEncoded ??
          item.content ??
          item.summary ??
          ''
      );
      const richParagraphs = extractParagraphsFromHtml(rawRichContent);
      const summary = stripHtml(
        String(item.contentSnippet ?? rawRichContent ?? '')
      ).slice(0, 580);

      const pubTimeRaw = item.isoDate || item.pubDate;
      const parsedTs = pubTimeRaw ? Date.parse(String(pubTimeRaw)) : Date.now();
      const publishedTimestamp = Number.isFinite(parsedTs) && parsedTs > 0 ? parsedTs : Date.now();

      const category =
        feed.id === 'allafrica-zimbabwe' || feed.id === 'bbc-africa'
          ? inferCategoryFromText(title, feed.category)
          : feed.category;

      const imageUrl = extractRssImage(item as unknown as Record<string, unknown>);
      const id = makeSlugId(`rss-${feed.id}`, sourceUrl || title);
      const bodyParagraphs: string[] =
        richParagraphs.length >= 2
          ? richParagraphs
          : summary
            ? [summary]
            : [`Latest dispatch reported by ${feed.sourceName} under the ${category} desk.`];

      const totalBodyLength = bodyParagraphs.join(' ').length;
      const citations: CitationItem[] = sourceUrl
        ? [{ title: `${feed.sourceName} — Original Report`, url: sourceUrl }]
        : [];

      const entry: NormalizedArticlePayload = {
        id,
        title,
        dek: summary || bodyParagraphs[0].slice(0, 240) || `Live coverage from ${feed.sourceName}.`,
        category,
        subtopics: ['Live Feed', feed.label.slice(0, 28)],
        author: { name: feed.sourceName, role: 'Live RSS Wire' },
        publishedAt: formatEditorialDate(publishedTimestamp),
        publishedTimestamp,
        readMinutes: Math.max(2, Math.min(15, Math.ceil(totalBodyLength / 900) + 1)),
        viewsCount: 18500 + (Math.abs(publishedTimestamp) % 12000),
        isFeatured: false,
        isTrending: true,
        sourceType: 'live_rss',
        sourceName: feed.sourceName,
        sourceUrl,
        ...(imageUrl ? { imageUrl } : {}),
        imageAlt: `${title} — ${feed.sourceName}`,
        figureCaption: `Source: ${feed.sourceName} (${formatEditorialDate(publishedTimestamp)}).`,
        editorialPlate: feed.editorialPlate,
        body: bodyParagraphs,
        citations,
      };
      registerKnownArticle(entry);
      return entry;
    })
    .filter((entry): entry is NormalizedArticlePayload => entry !== null);

  rssCache.set(feed.id, { fetchedAt: Date.now(), items: normalized });
  return normalized;
}

function extractJsonArray(rawText: string): Array<Record<string, unknown>> {
  const cleaned = rawText.trim();
  const fencedMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : cleaned;

  const startIdx = candidate.indexOf('[');
  const endIdx = candidate.lastIndexOf(']');
  if (startIdx >= 0 && endIdx > startIdx) {
    try {
      const parsed = JSON.parse(candidate.slice(startIdx, endIdx + 1));
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return [];
    }
  }
  return [];
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Public allowlisted RSS feeds catalog & server sync availability
  app.get('/api/live/feeds', (_req: Request, res: Response) => {
    res.json({
      feeds: ALLOWED_FEEDS.map(({ id, label, category, sourceName, defaultEnabled }) => ({
        id,
        label,
        category,
        sourceName,
        defaultEnabled,
      })),
      newsApiConfigured: Boolean(process.env.NEWS_API_KEY?.trim()),
    });
  });

  // Extract full readable article paragraphs from original source for in-app reading (zero redirects)
  app.post('/api/live/article', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(`article:${clientIp}`, 30, 60_000)) {
      res.status(429).json({ error: 'Too many article requests. Please wait a moment.' });
      return;
    }

    const body = (req.body ?? {}) as { id?: unknown; fallbackUrl?: unknown };
    const id = typeof body.id === 'string' ? body.id.trim().slice(0, 140) : '';
    if (!id) {
      res.status(400).json({ error: 'Missing article ID.' });
      return;
    }

    const cached = fullArticleCache.get(id);
    if (cached && Date.now() - cached.fetchedAt < ARTICLE_CACHE_TTL_MS) {
      res.json({
        id,
        paragraphs: cached.paragraphs,
        extracted: cached.extracted,
        sourceName: cached.sourceName,
        cached: true,
      });
      return;
    }

    const known = knownArticleSources.get(id);
    let targetUrl = known?.url ?? '';
    let sourceName = known?.sourceName ?? 'Original Source';

    // Only accept a fallbackUrl if its hostname strictly matches our known news publisher list
    if (!targetUrl && typeof body.fallbackUrl === 'string') {
      const candidate = safeHttpUrl(body.fallbackUrl);
      if (candidate) {
        try {
          const parsed = new URL(candidate);
          if (isAllowedPublisherHost(parsed.hostname)) {
            targetUrl = parsed.toString();
            sourceName = parsed.hostname.replace(/^www\./, '');
          }
        } catch {
          targetUrl = '';
        }
      }
    }

    if (!targetUrl) {
      res.json({ id, paragraphs: [], extracted: false, sourceName });
      return;
    }

    const html = await safeFetchArticleHtml(targetUrl);
    const paragraphs = html ? extractParagraphsFromHtml(html) : [];
    const extracted = paragraphs.length >= 2;

    if (fullArticleCache.size >= 400) {
      const oldestKey = fullArticleCache.keys().next().value;
      if (oldestKey) fullArticleCache.delete(oldestKey);
    }

    fullArticleCache.set(id, {
      fetchedAt: Date.now(),
      paragraphs: extracted ? paragraphs : [],
      extracted,
      sourceName,
    });

    res.json({
      id,
      paragraphs: extracted ? paragraphs : [],
      extracted,
      sourceName,
      cached: false,
    });
  });

  // Sync live headlines from NewsAPI.org via server-side NEWS_API_KEY
  app.post('/api/live/newsapi', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(`newsapi:${clientIp}`, 15, 60_000)) {
      res.status(429).json({ error: 'Too many NewsAPI sync requests. Please wait a moment.' });
      return;
    }

    const apiKey = process.env.NEWS_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'NEWS_API_KEY is not configured yet. Add it in Settings > Secrets to sync NewsAPI headlines.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      category?: unknown;
      query?: unknown;
      pageSize?: unknown;
      force?: unknown;
    };

    const rawCategory =
      typeof body.category === 'string' &&
      (body.category === 'Trending' || ALLOWED_CATEGORIES.has(body.category))
        ? body.category
        : 'Trending';
    const customQuery =
      typeof body.query === 'string' ? stripHtml(body.query).slice(0, 100) : '';
    const pageSize =
      typeof body.pageSize === 'number' && Number.isFinite(body.pageSize)
        ? Math.min(20, Math.max(1, Math.round(body.pageSize)))
        : 12;
    const forceRefresh = Boolean(body.force);

    const cacheKey = `${rawCategory}|${customQuery.toLowerCase()}|${pageSize}`;
    const cached = newsApiCache.get(cacheKey);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < RSS_CACHE_TTL_MS) {
      res.json({
        articles: cached.items,
        fetchedAt: cached.fetchedAt,
        cached: true,
      });
      return;
    }

    const endpoint = new URL(
      customQuery || NEWSAPI_QUERY_MAP.has(rawCategory)
        ? 'https://newsapi.org/v2/everything'
        : 'https://newsapi.org/v2/top-headlines'
    );

    endpoint.searchParams.set('language', 'en');
    endpoint.searchParams.set('pageSize', String(pageSize));

    if (endpoint.pathname.endsWith('/everything')) {
      const q = customQuery || NEWSAPI_QUERY_MAP.get(rawCategory) || 'world news';
      endpoint.searchParams.set('q', q);
      endpoint.searchParams.set('sortBy', 'publishedAt');
    } else {
      const apiCat = NEWSAPI_CATEGORY_MAP.get(rawCategory) ?? 'general';
      endpoint.searchParams.set('category', apiCat);
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      const upstream = await fetch(endpoint.toString(), {
        headers: {
          'X-Api-Key': apiKey,
          'User-Agent': 'NewsProReader/1.0',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const payload = (await upstream.json().catch(() => null)) as {
        status?: string;
        code?: string;
        message?: string;
        articles?: Array<{
          source?: { name?: unknown };
          author?: unknown;
          title?: unknown;
          description?: unknown;
          url?: unknown;
          urlToImage?: unknown;
          publishedAt?: unknown;
          content?: unknown;
        }>;
      } | null;

      if (!upstream.ok || payload?.status === 'error') {
        const status =
          upstream.status === 401
            ? 502
            : upstream.status === 429
              ? 429
              : 502;
        const friendly =
          upstream.status === 401
            ? 'NewsAPI rejected the configured key. Please verify NEWS_API_KEY in Settings > Secrets.'
            : upstream.status === 426
              ? 'NewsAPI restricted this request plan. Try local testing or upgrade your NewsAPI plan.'
              : upstream.status === 429
                ? 'NewsAPI rate limit reached. Please wait and try again later.'
                : 'Unable to reach NewsAPI right now. Please try again shortly.';
        res.status(status).json({ error: friendly });
        return;
      }

      const rawArticles = Array.isArray(payload?.articles) ? payload.articles : [];
      const fallbackCategory =
        rawCategory === 'Trending' ? 'World News' : rawCategory;

      const normalized: NormalizedArticlePayload[] = rawArticles
        .map((item) => {
          const title = stripHtml(String(item.title ?? '')).slice(0, 210);
          if (!title || title === '[Removed]' || title.length < 4) return null;

          const sourceName =
            stripHtml(String(item.source?.name ?? 'NewsAPI')).slice(0, 100) || 'NewsAPI';
          const sourceUrl = safeHttpUrl(item.url);
          const imageUrl = safeHttpUrl(item.urlToImage) || undefined;
          const description = stripHtml(String(item.description ?? '')).slice(0, 580);
          const snippet = cleanNewsApiContent(item.content).slice(0, 2400);

          const pubTs = item.publishedAt ? Date.parse(String(item.publishedAt)) : Date.now();
          const publishedTimestamp = Number.isFinite(pubTs) && pubTs > 0 ? pubTs : Date.now();

          const assignedCategory =
            rawCategory === 'Trending'
              ? inferCategoryFromText(`${title} ${description}`, fallbackCategory)
              : fallbackCategory;

          const paragraphs: string[] = [];
          if (description) paragraphs.push(description);
          if (snippet && snippet !== description && !description.includes(snippet.slice(0, 60))) {
            paragraphs.push(snippet);
          }
          if (paragraphs.length === 0) {
            paragraphs.push(`Latest report from ${sourceName} on the ${assignedCategory} desk.`);
          }

          const authorRaw = stripHtml(String(item.author ?? '')).slice(0, 100);
          const authorDisplay = authorRaw && !authorRaw.startsWith('http') ? authorRaw : sourceName;

          const citations: CitationItem[] = sourceUrl
            ? [{ title: `${sourceName} — Original Report`, url: sourceUrl }]
            : [];

          const entry: NormalizedArticlePayload = {
            id: makeSlugId('newsapi', sourceUrl || `${sourceName}-${title}`),
            title,
            dek: description || paragraphs[0].slice(0, 240),
            category: assignedCategory,
            subtopics: ['NewsAPI', assignedCategory.slice(0, 24)],
            author: { name: authorDisplay, role: `${sourceName} Correspondent` },
            publishedAt: formatEditorialDate(publishedTimestamp),
            publishedTimestamp,
            readMinutes: Math.max(2, Math.min(12, Math.ceil(paragraphs.join(' ').length / 900) + 1)),
            viewsCount: 20500 + (Math.abs(publishedTimestamp) % 11000),
            isFeatured: false,
            isTrending: true,
            sourceType: 'live_rss',
            sourceName,
            sourceUrl,
            ...(imageUrl ? { imageUrl } : {}),
            imageAlt: `${title} — ${sourceName}`,
            figureCaption: `Source: ${sourceName} (${formatEditorialDate(publishedTimestamp)}).`,
            editorialPlate: CATEGORY_PLATE_MAP[assignedCategory] ?? 'global-meridian',
            body: paragraphs,
            citations,
          };
          registerKnownArticle(entry);
          return entry;
        })
        .filter((item): item is NormalizedArticlePayload => item !== null)
        .sort((a, b) => b.publishedTimestamp - a.publishedTimestamp);

      const fetchedAt = Date.now();
      newsApiCache.set(cacheKey, { fetchedAt, items: normalized });
      res.json({ articles: normalized, fetchedAt, cached: false });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      console.error('NewsAPI sync error:', isAbort ? 'timeout' : 'upstream failure');
      res.status(502).json({
        error: isAbort
          ? 'NewsAPI took too long to respond. Please try again.'
          : 'Unable to sync headlines from NewsAPI right now.',
      });
    }
  });

  // Fetch live stories from allowlisted RSS feeds
  app.post('/api/live/rss', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(`rss:${clientIp}`, 30, 60_000)) {
      res.status(429).json({ error: 'Too many refresh requests. Please wait a moment.' });
      return;
    }

    const body = (req.body ?? {}) as { feedIds?: unknown; force?: unknown };
    const forceRefresh = Boolean(body.force);
    const requestedIds = Array.isArray(body.feedIds)
      ? body.feedIds.filter((id): id is string => typeof id === 'string' && FEED_BY_ID.has(id))
      : [];

    const selectedFeeds =
      requestedIds.length > 0
        ? requestedIds.map((id) => FEED_BY_ID.get(id)!).slice(0, 10)
        : ALLOWED_FEEDS.filter((f) => f.defaultEnabled);

    const settled = await Promise.allSettled(
      selectedFeeds.map((feed) => fetchSingleFeed(feed, forceRefresh))
    );

    const articles: NormalizedArticlePayload[] = [];
    const failedFeeds: string[] = [];

    settled.forEach((result, idx) => {
      if (result.status === 'fulfilled') {
        articles.push(...result.value);
      } else {
        failedFeeds.push(selectedFeeds[idx].label);
      }
    });

    articles.sort((a, b) => b.publishedTimestamp - a.publishedTimestamp);

    res.json({
      articles: articles.slice(0, 40),
      syncedFeeds: selectedFeeds.length - failedFeeds.length,
      failedFeeds,
      fetchedAt: Date.now(),
    });
  });

  // Generate live web-grounded news briefings via server-side Gemini API
  app.post('/api/live/briefing', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(`briefing:${clientIp}`, 8, 60_000)) {
      res.status(429).json({ error: 'Please wait a moment before requesting another live briefing.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Live web briefings are not configured yet. Please check Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as { category?: unknown; focus?: unknown; count?: unknown };
    const category =
      typeof body.category === 'string' && ALLOWED_CATEGORIES.has(body.category)
        ? body.category
        : 'Current Affairs';
    const focus = typeof body.focus === 'string' ? stripHtml(body.focus).slice(0, 120) : '';
    const count =
      typeof body.count === 'number' && Number.isFinite(body.count)
        ? Math.min(5, Math.max(1, Math.round(body.count)))
        : 3;

    const regionalHint =
      category === 'Presidential Affairs' ||
      category === 'Hurumende Diaspora' ||
      category === 'Current Affairs'
        ? 'Include major Zimbabwean and Southern African developments where relevant.'
        : category === 'Africa News'
          ? 'Focus on major breaking news across Africa and SADC.'
          : '';

    const prompt = [
      `Search the live web for ${count} current, real, recently published news stories for the "${category}" desk${focus ? ` focusing on "${focus}"` : ''}.`,
      regionalHint,
      'Return ONLY a valid JSON array (no extra prose) where each element has:',
      '{',
      '  "title": "Crisp factual headline (max 140 chars)",',
      '  "dek": "1-2 sentence objective summary (max 280 chars)",',
      '  "sourceName": "Publisher name",',
      '  "subtopics": ["Tag 1", "Tag 2"],',
      '  "pullQuote": "One factual takeaway sentence",',
      '  "paragraphs": ["Opening paragraph...", "Second detailed paragraph...", "Third context paragraph..."]',
      '}',
      'Write strictly factual, neutral, complete journalistic summaries based on grounded search results.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await geminiClient.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const rawText = interaction.output_text ?? '';

      // Extract grounded url_citation annotations from model_output steps
      const citationsByUrl = new Map<string, CitationItem>();
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url) {
                  const safeUrl = safeHttpUrl(ann.url);
                  if (safeUrl && !citationsByUrl.has(safeUrl)) {
                    citationsByUrl.set(safeUrl, {
                      url: safeUrl,
                      title: stripHtml(String(ann.title ?? safeUrl)).slice(0, 120),
                    });
                  }
                }
              }
            }
          }
        }
      }
      const allCitations = Array.from(citationsByUrl.values()).slice(0, 8);
      const parsedItems = extractJsonArray(rawText);

      const now = Date.now();
      const plateByCategory = CATEGORY_PLATE_MAP;

      let articles: NormalizedArticlePayload[] = parsedItems
        .slice(0, count)
        .map((item, idx) => {
          const title = stripHtml(String(item.title ?? '')).slice(0, 210);
          if (title.length < 4) return null;
          const dek = stripHtml(String(item.dek ?? '')).slice(0, 580);
          const sourceName = stripHtml(String(item.sourceName ?? 'Live Web Briefing')).slice(0, 100);
          const subtopics = Array.isArray(item.subtopics)
            ? item.subtopics
                .map((s) => stripHtml(String(s)).slice(0, 40))
                .filter(Boolean)
                .slice(0, 3)
            : ['Live Briefing'];
          const paragraphs = Array.isArray(item.paragraphs)
            ? item.paragraphs
                .map((p) => stripHtml(String(p)).slice(0, 3000))
                .filter((p) => p.length > 0)
                .slice(0, 8)
            : dek
              ? [dek]
              : [];
          if (paragraphs.length === 0) return null;
          const pullQuote =
            typeof item.pullQuote === 'string' && item.pullQuote.trim()
              ? stripHtml(item.pullQuote).slice(0, 360)
              : undefined;
          const primaryCitation = allCitations[idx] ?? allCitations[0];

          const payload: NormalizedArticlePayload = {
            id: makeSlugId(`web-${idx}`, `${category}-${title}-${now}`),
            title,
            dek: dek || paragraphs[0].slice(0, 240),
            category,
            subtopics: subtopics.length > 0 ? subtopics : ['Web Briefing'],
            author: { name: sourceName, role: 'Live Web Briefing' },
            publishedAt: formatEditorialDate(now),
            publishedTimestamp: now - idx * 60_000,
            readMinutes: Math.max(2, Math.min(8, Math.ceil(paragraphs.join(' ').length / 950) + 1)),
            viewsCount: 22000 + (now % 9000),
            isFeatured: false,
            isTrending: true,
            sourceType: 'web_briefing',
            sourceName,
            sourceUrl: primaryCitation?.url ?? '',
            imageAlt: `${title} — ${category}`,
            figureCaption: `Grounded live web briefing compiled on ${formatEditorialDate(now)}.`,
            editorialPlate: plateByCategory[category] ?? 'civic-forum',
            ...(pullQuote ? { pullQuote } : {}),
            body: paragraphs,
            citations: allCitations.slice(0, 6),
          };
          return payload;
        })
        .filter((a): a is NormalizedArticlePayload => a !== null);

      // Clean fallback if model returned prose instead of JSON array
      if (articles.length === 0 && rawText.trim().length > 20) {
        const cleanParagraphs = rawText
          .split(/\n{2,}/)
          .map((p) => stripHtml(p))
          .filter((p) => p.length > 20)
          .slice(0, 6);
        if (cleanParagraphs.length > 0) {
          articles = [
            {
              id: makeSlugId('web-0', `${category}-${focus}-${now}`),
              title: `${category} Live Briefing${focus ? `: ${focus}` : ''}`.slice(0, 200),
              dek: cleanParagraphs[0].slice(0, 260),
              category,
              subtopics: ['Live Briefing', 'Verified Sources'],
              author: { name: 'NewsPro Briefing Desk', role: 'Live Web Briefing' },
              publishedAt: formatEditorialDate(now),
              publishedTimestamp: now,
              readMinutes: Math.max(2, Math.ceil(cleanParagraphs.join(' ').length / 950)),
              viewsCount: 24000,
              isFeatured: false,
              isTrending: true,
              sourceType: 'web_briefing',
              sourceName: 'NewsPro Live Briefing',
              sourceUrl: allCitations[0]?.url ?? '',
              imageAlt: `${category} live web briefing`,
              figureCaption: `Grounded web briefing compiled on ${formatEditorialDate(now)}.`,
              editorialPlate: plateByCategory[category] ?? 'civic-forum',
              body: cleanParagraphs,
              citations: allCitations.slice(0, 6),
            },
          ];
        }
      }

      if (articles.length === 0) {
        res.status(502).json({
          error: 'Could not extract structured live stories for that topic. Please try again.',
        });
        return;
      }

      res.json({ articles, citations: allCitations, fetchedAt: now });
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : 'Unable to generate live briefing.';
      console.error('Live briefing error:', rawMessage.slice(0, 240));
      if (/\b429\b|quota|rate limit/i.test(rawMessage)) {
        res.status(429).json({
          error: 'Web briefing quota is temporarily reached. Live RSS and NewsAPI feeds continue syncing normally—please try again later.',
        });
        return;
      }
      res.status(500).json({
        error: 'Unable to generate a live web briefing right now. Please try again shortly.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NewsPro server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start NewsPro server:', err);
  process.exit(1);
});
