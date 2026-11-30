import { Artwork } from '../types';

/**
 * NEVAART — Tüm koleksiyonda (yüklü tüm eserler) Türkçe karakter duyarsız arama.
 * Başlık, sanatçı, envanter no, teknik, etiketler, yıl, müze ve hikaye metninde arar.
 */

const CATEGORY_KEYWORDS: Record<string, string> = {
  digital: 'renk teorisi natürmort color theory still life',
  street: 'portre günlük yaşam portrait daily life',
  illustration: 'empresyonizm ukiyo-e impressionism',
  architecture: 'peyzaj mekan manzara landscape space',
  concept: 'tarih mitoloji history mythology',
};

export function normalizeSearchText(value: string): string {
  return value
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const blobCache = new WeakMap<Artwork, { primary: string; secondary: string }>();

function getSearchBlob(art: Artwork) {
  const cached = blobCache.get(art);
  if (cached) return cached;
  const primary = normalizeSearchText(
    `${art.title} ${art.artist} ${art.accessionNumber} ${art.year} ${art.originTr || ''} ${art.originEn || ''} ${art.region || ''}`
  );
  const secondary = normalizeSearchText(
    [
      art.mediumTr,
      art.mediumEn,
      (art.tags || []).join(' '),
      art.exhibitionLocation?.venue || '',
      art.exhibitionLocation?.city || '',
      CATEGORY_KEYWORDS[art.category] || '',
      art.storyTr || '',
      art.storyEn || '',
    ].join(' ')
  );
  const blob = { primary, secondary };
  blobCache.set(art, blob);
  return blob;
}

/** Bir eserin arama sorgusuna uyup uymadığını döndürür (tüm kelimeler eşleşmeli). */
export function artworkMatchesQuery(art: Artwork, query: string): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  const { primary, secondary } = getSearchBlob(art);
  return q.split(/\s+/).every((term) => primary.includes(term) || secondary.includes(term));
}

/** Uygunluk puanı: başlık/sanatçı eşleşmeleri üstte sıralanır. */
export function scoreArtwork(art: Artwork, query: string): number {
  const q = normalizeSearchText(query);
  if (!q) return 0;
  const title = normalizeSearchText(art.title);
  const artist = normalizeSearchText(art.artist);
  let score = 0;
  if (title === q) score += 100;
  if (title.startsWith(q)) score += 60;
  if (title.includes(q)) score += 40;
  if (artist.startsWith(q)) score += 50;
  if (artist.includes(q)) score += 30;
  if (getSearchBlob(art).primary.includes(q)) score += 10;
  return score;
}

/** Tüm eserler arasında arar ve uygunluk sırasına göre döndürür. */
export function searchAllArtworks(artworks: Artwork[], query: string): Artwork[] {
  const q = query.trim();
  if (!q) return artworks;
  return artworks
    .filter((art) => artworkMatchesQuery(art, q))
    .map((art) => ({ art, score: scoreArtwork(art, q) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.art);
}
