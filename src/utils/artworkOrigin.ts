import { Artwork } from '../types';

export interface RegionFilterOption {
  id: string;
  labelTr: string;
  labelEn: string;
  flag: string;
}

export const REGION_FILTERS: RegionFilterOption[] = [
  { id: 'all', labelTr: 'Tüm Bölgeler', labelEn: 'All Regions', flag: '🌍' },
  { id: 'nevaart', labelTr: "NevaArt'a Özel", labelEn: 'NevaArt Exclusive', flag: '✦' },
  { id: 'turkish_ottoman', labelTr: 'Türkiye & Anadolu', labelEn: 'Turkey & Anatolia', flag: '🇹🇷' },
  { id: 'italian', labelTr: 'İtalya', labelEn: 'Italy', flag: '🇮🇹' },
  { id: 'dutch', labelTr: 'Hollanda & Flaman', labelEn: 'Netherlands & Flemish', flag: '🇳🇱' },
  { id: 'french', labelTr: 'Fransa', labelEn: 'France', flag: '🇫🇷' },
  { id: 'asian', labelTr: 'Japonya & Doğu Asya', labelEn: 'Japan & East Asia', flag: '🇯🇵' },
  { id: 'american', labelTr: 'Amerika', labelEn: 'United States', flag: '🇺🇸' },
  { id: 'world', labelTr: 'Diğer Bölgeler', labelEn: 'Other Regions', flag: '🏛️' },
];

export function isNevaArtExclusiveArtwork(art: Artwork): boolean {
  return Boolean(
    art.isNevaArtExclusive ||
    art.sourceMuseum === 'nevaart' ||
    art.category === 'nevaart_exclusive' ||
    art.region === 'nevaart'
  );
}

/**
 * Returns a formatted origin label with country/cultural flag.
 */
export function getArtworkOrigin(art: Artwork, lang: 'tr' | 'en' = 'tr'): { text: string; flag: string; badge: string } {
  if (isNevaArtExclusiveArtwork(art)) {
    const text = lang === 'tr' ? "NevaArt'a Özel" : 'NevaArt Exclusive';
    return { text, flag: '✦', badge: `✦ ${text}` };
  }
  if (art.originTr && lang === 'tr') {
    const flag = getFlagForOrigin(art.originTr, art.region);
    return { text: art.originTr, flag, badge: `${flag} ${art.originTr}` };
  }
  if (art.originEn && lang === 'en') {
    const flag = getFlagForOrigin(art.originEn, art.region);
    return { text: art.originEn, flag, badge: `${flag} ${art.originEn}` };
  }

  // Sanatçı ve metinlerden otomatik köken tespiti
  const artist = (art.artist || '').toLowerCase();
  const bio = ((art.artistBioTr || '') + ' ' + (art.artistBioEn || '')).toLowerCase();
  const city = (art.exhibitionLocation?.city || '').toLowerCase();

  if (
    art.region === 'turkish_ottoman' ||
    artist.includes('osman hamdi') ||
    artist.includes('şeker ahmet') ||
    artist.includes('çallı') ||
    artist.includes('hoca ali rıza') ||
    artist.includes('levni') ||
    artist.includes('matrakçı') ||
    artist.includes('halil paşa') ||
    artist.includes('mihri') ||
    artist.includes('abidin dino') ||
    artist.includes('fikret mualla') ||
    artist.includes('fatih') ||
    artist.includes('zonaro') ||
    artist.includes('pîrî reis') ||
    artist.includes('piri reis') ||
    artist.includes('abdülmecid') ||
    artist.includes('süleyman seyyid') ||
    artist.includes('nazmi ziya') ||
    bio.includes('osmanlı') ||
    bio.includes('türk')
  ) {
    const text = lang === 'tr' ? 'Osmanlı & Türkiye' : 'Ottoman & Turkey';
    return { text, flag: '🇹🇷', badge: `🇹🇷 ${text}` };
  }

  if (
    artist.includes('hokusai') ||
    artist.includes('hiroshige') ||
    artist.includes('utagawa') ||
    bio.includes('japan') ||
    bio.includes('japon')
  ) {
    const text = lang === 'tr' ? 'Japonya (Edo / Ukiyo-e)' : 'Japan (Ukiyo-e)';
    return { text, flag: '🇯🇵', badge: `🇯🇵 ${text}` };
  }

  if (
    artist.includes('vincent van gogh') ||
    artist.includes('vermeer') ||
    artist.includes('rembrandt') ||
    artist.includes('hals') ||
    bio.includes('dutch') ||
    bio.includes('hollandalı')
  ) {
    const text = lang === 'tr' ? 'Hollanda (Altın Çağ)' : 'Netherlands (Golden Age)';
    return { text, flag: '🇳🇱', badge: `🇳🇱 ${text}` };
  }

  if (
    artist.includes('da vinci') ||
    artist.includes('botticelli') ||
    artist.includes('michelangelo') ||
    artist.includes('raffaello') ||
    artist.includes('raphael') ||
    artist.includes('caravaggio') ||
    artist.includes('titian') ||
    bio.includes('italian') ||
    bio.includes('italyan')
  ) {
    const text = lang === 'tr' ? 'İtalya (Rönesans & Barok)' : 'Italy (Renaissance)';
    return { text, flag: '🇮🇹', badge: `🇮🇹 ${text}` };
  }

  if (
    artist.includes('monet') ||
    artist.includes('cézanne') ||
    artist.includes('cezanne') ||
    artist.includes('degas') ||
    artist.includes('renoir') ||
    artist.includes('manet') ||
    artist.includes('delacroix') ||
    artist.includes('david') ||
    bio.includes('french') ||
    bio.includes('fransız')
  ) {
    const text = lang === 'tr' ? 'Fransa (Empresyonizm)' : 'France (Impressionism)';
    return { text, flag: '🇫🇷', badge: `🇫🇷 ${text}` };
  }

  if (
    artist.includes('velázquez') ||
    artist.includes('goya') ||
    artist.includes('el greco') ||
    artist.includes('picasso') ||
    bio.includes('spanish') ||
    bio.includes('ispanyol')
  ) {
    const text = lang === 'tr' ? 'İspanya' : 'Spain';
    return { text, flag: '🇪🇸', badge: `🇪🇸 ${text}` };
  }

  if (artist.includes('friedrich') || artist.includes('dürer') || bio.includes('german') || bio.includes('alman')) {
    const text = lang === 'tr' ? 'Almanya (Romantizm)' : 'Germany (Romanticism)';
    return { text, flag: '🇩🇪', badge: `🇩🇪 ${text}` };
  }

  if (artist.includes('klimt') || bio.includes('austrian') || bio.includes('avusturya')) {
    const text = lang === 'tr' ? 'Avusturya (Viyana)' : 'Austria (Vienna)';
    return { text, flag: '🇦🇹', badge: `🇦🇹 ${text}` };
  }

  if (artist.includes('munch') || bio.includes('norwegian') || bio.includes('norveç')) {
    const text = lang === 'tr' ? 'Norveç' : 'Norway';
    return { text, flag: '🇳🇴', badge: `🇳🇴 ${text}` };
  }

  if (artist.includes('homer') || artist.includes('hopper') || city.includes('york') || city.includes('cleveland')) {
    const text = lang === 'tr' ? 'Amerika Birleşik Devletleri' : 'United States';
    return { text, flag: '🇺🇸', badge: `🇺🇸 ${text}` };
  }

  const text = lang === 'tr' ? 'Avrupa & Dünya Koleksiyonu' : 'European & World Collection';
  return { text, flag: '🏛️', badge: `🏛️ ${text}` };
}

function getFlagForOrigin(origin: string, region?: string): string {
  const o = origin.toLowerCase();
  if (region === 'turkish_ottoman' || o.includes('osmanlı') || o.includes('türkiye') || o.includes('turkey') || o.includes('ottoman')) return '🇹🇷';
  if (o.includes('italy') || o.includes('italya') || o.includes('roma') || o.includes('florence') || o.includes('venice')) return '🇮🇹';
  if (o.includes('netherlands') || o.includes('holland') || o.includes('hollanda') || o.includes('amsterdam') || o.includes('delft')) return '🇳🇱';
  if (o.includes('france') || o.includes('fransa') || o.includes('paris')) return '🇫🇷';
  if (o.includes('japan') || o.includes('japonya') || o.includes('edo') || o.includes('tokyo')) return '🇯🇵';
  if (o.includes('spain') || o.includes('ispanya') || o.includes('madrid')) return '🇪🇸';
  if (o.includes('germany') || o.includes('almanya') || o.includes('dresden')) return '🇩🇪';
  if (o.includes('austria') || o.includes('avusturya') || o.includes('vienna')) return '🇦🇹';
  if (o.includes('norway') || o.includes('norveç') || o.includes('oslo')) return '🇳🇴';
  if (o.includes('usa') || o.includes('abd') || o.includes('america')) return '🇺🇸';
  return '🏛️';
}

/**
 * Checks whether an artwork matches a selected region filter.
 */
export function matchesRegionFilter(art: Artwork, regionId: string): boolean {
  if (!regionId || regionId === 'all') return true;
  const origin = getArtworkOrigin(art, 'tr');
  const o = (origin.text + ' ' + (art.originTr || '') + ' ' + (art.originEn || '')).toLowerCase();
  const artist = (art.artist || '').toLowerCase();

  switch (regionId) {
    case 'nevaart':
      return isNevaArtExclusiveArtwork(art);
    case 'turkish_ottoman':
      return (
        art.region === 'turkish_ottoman' ||
        o.includes('osmanlı') ||
        o.includes('türkiye') ||
        o.includes('ottoman') ||
        o.includes('turkey') ||
        artist.includes('osman hamdi') ||
        artist.includes('şeker ahmet') ||
        artist.includes('çallı') ||
        artist.includes('hoca ali rıza') ||
        artist.includes('levni') ||
        artist.includes('matrakçı') ||
        artist.includes('halil paşa') ||
        artist.includes('mihri') ||
        artist.includes('abidin dino') ||
        artist.includes('fikret mualla') ||
        artist.includes('bellini') ||
        artist.includes('zonaro') ||
        artist.includes('pîrî reis') ||
        artist.includes('piri reis') ||
        artist.includes('abdülmecid') ||
        artist.includes('süleyman seyyid') ||
        artist.includes('nazmi ziya') ||
        artist.includes('şevket dağ') ||
        artist.includes('hüseyin zekai') ||
        artist.includes('nakkaş') ||
        artist.includes('vanmour') ||
        artist.includes('iznik') ||
        artist.includes('saray nakkaş')
      );
    case 'italian':
      return o.includes('italya') || o.includes('italy') || artist.includes('da vinci') || artist.includes('botticelli') || artist.includes('michelangelo') || artist.includes('raphael') || artist.includes('raffaello');
    case 'dutch':
      return o.includes('hollanda') || o.includes('netherlands') || artist.includes('van gogh') || artist.includes('vermeer') || artist.includes('rembrandt');
    case 'french':
      return o.includes('fransa') || o.includes('france') || artist.includes('monet') || artist.includes('cézanne') || artist.includes('degas') || artist.includes('renoir') || artist.includes('delacroix');
    case 'asian':
      return o.includes('japonya') || o.includes('japan') || artist.includes('hokusai') || artist.includes('hiroshige');
    case 'american':
      return o.includes('amerika') || o.includes('united states') || o.includes('abd') || artist.includes('homer') || artist.includes('hopper');
    case 'world':
      return (
        !isNevaArtExclusiveArtwork(art) &&
        !matchesRegionFilter(art, 'turkish_ottoman') &&
        !matchesRegionFilter(art, 'italian') &&
        !matchesRegionFilter(art, 'dutch') &&
        !matchesRegionFilter(art, 'french')
      );
    default:
      return true;
  }
}
