import { Artwork } from '../types';

/**
 * Curated priority ranking of the most renowned masters in art history
 * so they always appear at the very top of the artist filter.
 */
const FAMOUS_ARTIST_PRIORITY: string[] = [
  'Leonardo da Vinci',
  'Vincent van Gogh',
  'Michelangelo Buonarroti',
  'Osman Hamdi Bey',
  'Johannes Vermeer',
  'Claude Monet',
  'Rembrandt van Rijn',
  'Gustav Klimt',
  'Katsushika Hokusai',
  'Sandro Botticelli',
  'Edvard Munch',
  'Raffaello Sanzio',
  'Diego Velázquez',
  'Francisco Goya',
  'Eugène Delacroix',
  'Pierre-Auguste Renoir',
  'Paul Cézanne',
  'Edgar Degas',
  'Édouard Manet',
  'Paul Gauguin',
  'Şeker Ahmet Paşa',
  'Hoca Ali Rıza',
  'Halil Paşa',
  'Caspar David Friedrich',
  'Georges Seurat',
  'Edward Hopper',
  'Ivan Ayvazovski',
  'Hieronymus Bosch',
  'Pieter Bruegel the Elder',
  'Jacques-Louis David',
  'Jean-Honoré Fragonard',
  'Grant Wood',
  'Gentile Bellini',
  'Matrakçı Nasuh',
  'Abdülcelil Levni',
  'Pîrî Reis',
  'Abdülmecid Efendi',
  'Fausto Zonaro',
  'Şevket Dağ',
  'Süleyman Seyyid',
  'Mihri Müşfik Hanım',
  'Nazmi Ziya Güran',
];

export interface ArtistFilterEntry {
  name: string;
  count: number;
  isFamous: boolean;
}

/**
 * Builds two clean lists from the live artworks array:
 * 1) famous: Most famous masters ordered by renown (shown at top)
 * 2) others: All remaining artists ordered alphabetically (A-Z)
 */
export function buildRankedArtistLists(artworks: Artwork[]): {
  famous: ArtistFilterEntry[];
  others: ArtistFilterEntry[];
} {
  const counts = new Map<string, number>();
  for (const art of artworks) {
    const clean = (art.artist || '').trim();
    if (!clean) continue;
    counts.set(clean, (counts.get(clean) || 0) + 1);
  }

  const priorityIndex = new Map<string, number>();
  FAMOUS_ARTIST_PRIORITY.forEach((name, idx) => {
    priorityIndex.set(name.toLocaleLowerCase('tr-TR'), idx);
  });

  const famous: (ArtistFilterEntry & { rank: number })[] = [];
  const others: ArtistFilterEntry[] = [];

  for (const [name, count] of counts.entries()) {
    const lower = name.toLocaleLowerCase('tr-TR');
    // Match exact or substring for slight museum formatting variations (e.g. "Rembrandt van Rijn" vs "Rembrandt")
    let rank = priorityIndex.get(lower);
    if (rank === undefined) {
      for (const [key, idx] of priorityIndex.entries()) {
        if (lower.includes(key) || (key.length > 8 && key.includes(lower))) {
          rank = idx;
          break;
        }
      }
    }

    if (rank !== undefined) {
      famous.push({ name, count, isFamous: true, rank });
    } else {
      others.push({ name, count, isFamous: false });
    }
  }

  famous.sort((a, b) => a.rank - b.rank || b.count - a.count);
  others.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  return {
    famous: famous.map(({ name, count, isFamous }) => ({ name, count, isFamous })),
    others,
  };
}
