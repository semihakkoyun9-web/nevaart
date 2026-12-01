import { ArtQuote } from '../data/artQuotes';

const LIVE_QUOTES_STORAGE_KEY = 'nevaart_live_quotes_v1';

export function loadSavedLiveArtQuotes(): ArtQuote[] {
  try {
    const value = JSON.parse(localStorage.getItem(LIVE_QUOTES_STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => item?.liveUrl && item?.id) : [];
  } catch {
    return [];
  }
}

export function saveLiveArtQuotes(quotes: ArtQuote[]): void {
  try {
    localStorage.setItem(LIVE_QUOTES_STORAGE_KEY, JSON.stringify(quotes.slice(-80)));
  } catch {
    // Private browsing or storage limits should not prevent the live quotes from displaying.
  }
}

interface WikiquotePage {
  pageid: number;
  title: string;
  revisions?: Array<{ slots?: { main?: { content?: string } } }>;
  fullurl?: string;
}

function cleanWikiquoteLine(line: string): string {
  return line
    .replace(/^\*+\s*/, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[https?:\/\/[^\s\]]+\s+([^\]]+)\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/'{2,5}/g, '')
    .replace(/\s*\[[0-9]+\]\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractQuote(page: WikiquotePage): string | null {
  const wikitext = page.revisions?.[0]?.slots?.main?.content || '';
  const lines = wikitext.split(/\r?\n/);
  const headingIndex = lines.findIndex((line) => /^={2,}\s*(?:quotes?|quotations?)\s*={2,}\s*$/i.test(line));
  if (headingIndex < 0) return null;
  const nextHeadingIndex = lines.findIndex((line, index) => index > headingIndex && /^={2,}\s*[^=].*?\s*={2,}\s*$/.test(line));
  const section = lines.slice(headingIndex + 1, nextHeadingIndex < 0 ? undefined : nextHeadingIndex).join('\n');
  const bullets = section.match(/^\*+\s+.+$/gm) || [];
  for (const bullet of bullets) {
    const quote = cleanWikiquoteLine(bullet);
    if (quote.length >= 35 && quote.length <= 320) return quote;
  }

  // Some Wikiquote pages store the excerpt in a Q template instead of a plain list item.
  const templateQuote = wikitext.match(/\{\{Q\|([^|}\n]{35,320})/i)?.[1];
  if (templateQuote) return cleanWikiquoteLine(templateQuote);
  return null;
}

async function fetchFromWikiquote(searchTerm: string, language: 'tr' | 'en'): Promise<ArtQuote[]> {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: searchTerm.trim() || 'art',
    gsrnamespace: '0',
    gsrlimit: '20',
    prop: 'revisions|info',
    rvprop: 'content',
    rvslots: 'main',
    inprop: 'url',
    format: 'json',
    formatversion: '2',
    origin: '*',
  });
  const response = await fetch(`https://${language}.wikiquote.org/w/api.php?${params}`);
  if (!response.ok) throw new Error(`Wikiquote HTTP ${response.status}`);

  const payload = await response.json();
  const pages: WikiquotePage[] = Array.isArray(payload?.query?.pages)
    ? payload.query.pages
    : Object.values(payload?.query?.pages || {});
  const quotes: ArtQuote[] = [];

  for (const page of pages) {
    const quote = extractQuote(page);
    if (!quote || !page.fullurl) continue;

    const id = 1_000_000 + page.pageid;
    const initials = page.title
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('');
    quotes.push({
      id,
      name: page.title.replace(/\s*\(.*?\)\s*$/, ''),
      initials: initials || 'WQ',
      era: 'historians',
      roleTr: 'Wikiquote · Canlı kaynak',
      roleEn: 'Wikiquote · Live source',
      source: 'Wikiquote',
      year: '—',
      commentTr: quote,
      commentEn: quote,
      liveUrl: page.fullurl,
      liveSource: language === 'tr' ? 'Wikiquote (Türkçe)' : 'Wikiquote (English)',
    });
  }

  return quotes;
}

/** Fetch sourced quotation entries from Wikiquote's structured page markup. */
export async function fetchLiveArtQuotes(searchTerm = '', language: 'tr' | 'en' = 'tr'): Promise<ArtQuote[]> {
  const primary = await fetchFromWikiquote(searchTerm, language);
  if (primary.length > 0 || language === 'en') return primary;
  // Turkish Wikiquote is smaller; transparently try the English archive before reporting no matches.
  return fetchFromWikiquote(searchTerm || 'art', 'en');
}
