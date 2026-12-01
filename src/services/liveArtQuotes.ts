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
  extract?: string;
  fullurl?: string;
}

/** Fetches quote excerpts from Wikiquote pages matching the active search. */
export async function fetchLiveArtQuotes(searchTerm = '', language: 'tr' | 'en' = 'tr'): Promise<ArtQuote[]> {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: searchTerm.trim() || 'artists painters',
    gsrnamespace: '0',
    gsrlimit: '12',
    prop: 'extracts|info',
    explaintext: '1',
    exchars: '5000',
    inprop: 'url',
    format: 'json',
    origin: '*',
  });
  const response = await fetch(`https://${language}.wikiquote.org/w/api.php?${params}`);
  if (!response.ok) throw new Error(`Wikiquote HTTP ${response.status}`);

  const payload = await response.json();
  const pages: WikiquotePage[] = Object.values(payload?.query?.pages || {});
  const quotes: ArtQuote[] = [];

  for (const page of pages) {
    const rawExtract = page.extract || '';
    const extract = rawExtract.replace(/\s+/g, ' ').trim();
    // Prefer explicit quotation marks; Wikiquote also formats genuine excerpts as bullets.
    const matches = extract.match(/[“"]([^”"]{35,320})[”"]/g) || [];
    const quotedText = matches
      .map((match) => match.replace(/^[“"]|[”"]$/g, '').trim())
      .find((value) => value.length >= 35);
    const quoteSection = rawExtract.split(/(?:^|\n)\s*=+\s*quotes\s*=+\s*/i).slice(1).join('\n');
    const bulletText = quoteSection.match(/^\s*\*+\s+(.{35,320})$/m)?.[1]
      ?.replace(/\s+/g, ' ')
      .replace(/\s*\[[0-9]+\]\s*/g, '')
      .trim();
    const quote = quotedText || bulletText;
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
