import { useState, useEffect } from 'react';
import { Artwork } from '../types';
import { getArtworkOrigin } from './artworkOrigin';

export interface LocalizedArtworkContent {
  title: string;
  medium: string;
  story: string;
  technicalDetails: string;
  artistBio: string;
  harmonyMood: string;
  originText: string;
  originFlag: string;
  categoryLabel: string;
  dimensions: string;
  isAutoTranslating?: boolean;
}

const CATEGORY_MAP: Record<string, { tr: string; en: string }> = {
  turkish_ottoman: { tr: 'Anadolu & Klasik Doğu Sanatı', en: 'Anatolian & Classical Eastern Art' },
  renaissance: { tr: 'Rönesans & Klasik Ustalar', en: 'Renaissance & Old Masters' },
  illustration: { tr: 'Empresyonizm & Ukiyo-e', en: 'Impressionism & Ukiyo-e' },
  street: { tr: 'Portre & Günlük Yaşam', en: 'Portraits & Daily Life' },
  digital: { tr: 'Renk Teorisi & Natürmort', en: 'Color Theory & Still Life' },
  architecture: { tr: 'Peyzaj & Mekân Sanatı', en: 'Landscape & Spatial Art' },
  concept: { tr: 'Tarih & Mitoloji Başyapıtları', en: 'History & Mythology' },
};

const MEDIUM_TO_TR: [RegExp, string][] = [
  [/\boil on canvas\b/gi, 'Tuval üzerine yağlıboya'],
  [/\boil on wood panel\b/gi, 'Ahşap pano üzerine yağlıboya'],
  [/\boil on panel\b/gi, 'Pano üzerine yağlıboya'],
  [/\boil on wood\b/gi, 'Ahşap üzerine yağlıboya'],
  [/\boil on poplar panel\b/gi, 'Kavak pano üzerine yağlıboya'],
  [/\boil on copper\b/gi, 'Bakır levha üzerine yağlıboya'],
  [/\boil on cardboard\b/gi, 'Karton üzerine yağlıboya'],
  [/\boil on linen\b/gi, 'Keten tuval üzerine yağlıboya'],
  [/\boil on paper\b/gi, 'Kağıt üzerine yağlıboya'],
  [/\boil and gold leaf on canvas\b/gi, 'Tuval üzerine yağlıboya ve altın varak'],
  [/\btempera on canvas\b/gi, 'Tuval üzerine tempera'],
  [/\btempera on wood\b/gi, 'Ahşap üzerine tempera'],
  [/\btempera on panel\b/gi, 'Pano üzerine tempera'],
  [/\bwatercolor on paper\b/gi, 'Kağıt üzerine suluboya'],
  [/\bopaque watercolor and gold on paper\b/gi, 'Kağıt üzerine guaj, suluboya ve altın varak'],
  [/\bcolor woodblock print\b/gi, 'Renkli ahşap oyma baskı (Ukiyo-e)'],
  [/\bwoodblock print\b/gi, 'Ahşap oyma baskı'],
  [/\bpastel on paper\b/gi, 'Kağıt üzerine pastel'],
  [/\bink and color on silk\b/gi, 'İpek üzerine mürekkep ve renk'],
  [/\bink on paper\b/gi, 'Kağıt üzerine mürekkep'],
  [/\bfresco\b/gi, 'Fresk'],
  [/\bmarble\b/gi, 'Mermer'],
  [/\bbronze\b/gi, 'Bronz'],
  [/\bgouache\b/gi, 'Guaj'],
  [/\bcharcoal\b/gi, 'Kömür kalem'],
  [/\bgraphite\b/gi, 'Grafit kalem'],
  [/\betching\b/gi, 'Gravür'],
  [/\blithograph\b/gi, 'Taşbaskı'],
  [/\bmounted on\b/gi, 'üzerine marufle edilmiş'],
  [/\bcanvas\b/gi, 'tuval'],
  [/\bpanel\b/gi, 'pano'],
];

const MEDIUM_TO_EN: [RegExp, string][] = [
  [/Tuval üzerine yağlıboya ve altın varak/gi, 'Oil and gold leaf on canvas'],
  [/Tuval üzerine yağlıboya/gi, 'Oil on canvas'],
  [/Ahşap pano üzerine yağlıboya/gi, 'Oil on wood panel'],
  [/Kavak pano üzerine yağlıboya/gi, 'Oil on poplar panel'],
  [/Ahşap üzerine yağlıboya ve altın varak/gi, 'Oil and gold leaf on wood panel'],
  [/Karton üzerine yağlıboya/gi, 'Oil on cardboard'],
  [/Tuval üzerine tempera/gi, 'Tempera on canvas'],
  [/Kağıt üzerine suluboya/gi, 'Watercolor on paper'],
  [/Ahşap oyma baskı/gi, 'Woodblock print'],
  [/Fresk/gi, 'Fresco'],
];

const GENERAL_TERMS_TO_TR: [RegExp, string][] = [
  [/\bEuropean Paintings\b/gi, 'Avrupa Resim Koleksiyonu'],
  [/\bModern European Painting and Sculpture\b/gi, 'Modern Avrupa Resim ve Heykel'],
  [/\bAmerican Painting and Sculpture\b/gi, 'Amerikan Resim ve Heykel'],
  [/\bIslamic Art\b/gi, 'İslam ve Osmanlı Sanatı'],
  [/\bAsian Art\b/gi, 'Asya Sanatı'],
  [/\bFrench\b/g, 'Fransız'],
  [/\bDutch\b/g, 'Hollandalı'],
  [/\bItalian\b/g, 'İtalyan'],
  [/\bSpanish\b/g, 'İspanyol'],
  [/\bGerman\b/g, 'Alman'],
  [/\bAmerican\b/g, 'Amerikalı'],
  [/\bBritish\b/g, 'İngiliz'],
  [/\bEnglish\b/g, 'İngiliz'],
  [/\bFlemish\b/g, 'Flaman'],
  [/\bJapanese\b/g, 'Japon'],
  [/\bAustrian\b/g, 'Avusturyalı'],
  [/\bNorwegian\b/g, 'Norveçli'],
  [/\bRussian\b/g, 'Rus'],
  [/\bTurkish\b/g, 'Türk'],
  [/\bOttoman\b/g, 'Osmanlı'],
  [/\bFramed:/gi, 'Çerçeveli:'],
  [/\bUnframed:/gi, 'Çerçevesiz:'],
  [/\bOverall:/gi, 'Genel:'],
  [/\bAccession:/gi, 'Envanter:'],
  [/\bDepartment:/gi, 'Bölüm:'],
  [/\bOpen Access\b/gi, 'Açık Erişim'],
];

/**
 * Splits titles formatted like "Kaplumbağa Terbiyecisi (The Tortoise Trainer)"
 * or "Servili Buğday Tarlası (Wheat Field with Cypresses)" cleanly by active language.
 */
export function localizeArtworkTitle(title: string, lang: 'tr' | 'en'): string {
  if (!title) return '';
  const match = title.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  if (!match) return title;

  const first = match[1].trim();
  const second = match[2].trim();

  // If second part is a year or short note like "1906", keep whole title
  if (/^\d{3,4}/.test(second) || second.length < 3) return title;

  const firstHasTr = /[çğıöşüÇĞİÖŞÜ]/.test(first);
  const secondHasTr = /[çğıöşüÇĞİÖŞÜ]/.test(second);
  const secondLooksEnglish =
    /\b(the|of|with|in|at|on|and|a|an|by|from|girl|night|wave|venus|kiss|scream|trainer|merchant|sultan|portrait|bridge|sun|water|garden|view|woman|man|street|forest|deer|lady|milkmaid|school|watch|swing|tower|alps|sunrise|lilies|gothic|supper)\b/i.test(
      second
    );

  // Typical NevaArt pattern: "Türkçe Başlık (English Title)"
  if (firstHasTr || secondLooksEnglish) {
    if (secondHasTr && !firstHasTr) {
      return lang === 'tr' ? second : first;
    }
    return lang === 'tr' ? first : second;
  }

  return title;
}

export function translateMediumSync(text: string, lang: 'tr' | 'en'): string {
  if (!text) return '';
  let out = text;
  if (lang === 'tr') {
    for (const [re, rep] of MEDIUM_TO_TR) out = out.replace(re, rep);
    for (const [re, rep] of GENERAL_TERMS_TO_TR) out = out.replace(re, rep);
  } else {
    for (const [re, rep] of MEDIUM_TO_EN) out = out.replace(re, rep);
  }
  return out;
}

export function translateDimensionsSync(dim: string, lang: 'tr' | 'en'): string {
  if (!dim) return '';
  if (lang === 'tr') {
    return dim
      .replace(/\bFramed:/gi, 'Çerçeveli:')
      .replace(/\bUnframed:/gi, 'Çerçevesiz:')
      .replace(/\bOverall:/gi, 'Genel:')
      .replace(/\bin\./g, 'inç');
  }
  return dim
    .replace(/Müze Arşiv Ebatı/gi, 'Museum Archive Dimensions')
    .replace(/Çerçeveli:/gi, 'Framed:')
    .replace(/Çerçevesiz:/gi, 'Unframed:');
}

/**
 * Heuristic detector: determines whether a text contains untranslated English prose
 * when target language is Turkish (or Turkish prose when target language is English).
 */
export function needsAutoTranslation(text: string, targetLang: 'tr' | 'en'): boolean {
  if (!text || text.trim().length < 24) return false;

  const enMarkers = (
    text.match(/\b(the|this|that|with|from|which|painting|painted|artist|depicts|depiction|century|portrait|museum|collection|between|through|against|figure|woman|scene|light|color|colors|masterpiece|viewer|background|foreground)\b/gi) || []
  ).length;
  const trMarkers = (
    text.match(/[çğıöşüÇĞİÖŞÜ]|\b(bir|olan|olarak|tarafından|üzerine|eser|sanatçı|tablo|müze|koleksiyon|yılında|döneminde|renk|ışık)\b/gi) || []
  ).length;

  if (targetLang === 'tr') {
    // Mixed Turkish intro + English wall description (like Cleveland CC0 dataset) or pure English
    return enMarkers >= 4 && enMarkers > trMarkers * 0.45;
  } else {
    return trMarkers >= 4 && trMarkers > enMarkers;
  }
}

/**
 * Synchronous, instant localization for every artwork (used on cards, grids, search, and SSR/initial render).
 */
export function getLocalizedArtwork(art: Artwork, lang: 'tr' | 'en'): LocalizedArtworkContent {
  const origin = getArtworkOrigin(art, lang);
  const categoryEntry = CATEGORY_MAP[art.category];
  const categoryLabel = categoryEntry ? categoryEntry[lang] : art.category;

  const rawMedium = lang === 'tr' ? art.mediumTr || art.mediumEn : art.mediumEn || art.mediumTr;
  const rawBio = lang === 'tr' ? art.artistBioTr || art.artistBioEn : art.artistBioEn || art.artistBioTr;
  const rawTech = lang === 'tr' ? art.technicalDetailsTr || art.technicalDetailsEn : art.technicalDetailsEn || art.technicalDetailsTr;
  const rawMood = lang === 'tr' ? art.harmonyMoodTr || art.harmonyMoodEn : art.harmonyMoodEn || art.harmonyMoodTr;
  const rawStory = lang === 'tr' ? art.storyTr || art.storyEn : art.storyEn || art.storyTr;

  // Check persistent translation cache if previously auto-translated
  const cachedTitle = getCachedTranslation(art.id, 'title', lang);
  const cachedStory = getCachedTranslation(art.id, 'story', lang);
  const cachedBio = getCachedTranslation(art.id, 'artistBio', lang);

  let artistBio = cachedBio || rawBio;
  if (lang === 'tr') {
    for (const [re, rep] of GENERAL_TERMS_TO_TR) artistBio = artistBio.replace(re, rep);
  }

  let technicalDetails = translateMediumSync(rawTech, lang);
  if (lang === 'tr') {
    for (const [re, rep] of GENERAL_TERMS_TO_TR) technicalDetails = technicalDetails.replace(re, rep);
  }

  // Clean mixed TR+EN Cleveland fallback stories cleanly if not cached yet
  let story = cachedStory || rawStory;
  if (lang === 'en' && story.includes('Doğal Mineral & Organik Denge')) {
    story = story.replace('Doğal Mineral & Organik Denge', 'Natural Mineral & Organic Harmony');
  }

  let harmonyMood = rawMood;
  if (lang === 'en') {
    harmonyMood = harmonyMood
      .replace('Doğal Mineral & Organik Denge', 'Natural Mineral & Organic Harmony')
      .replace('Klasik müze ve güzel sanatlar paletlerinde rastlanan zengin mineral tonların diyaloğu.', 'Dialogue of rich mineral tones found in classical fine art palettes.');
  }

  return {
    title: cachedTitle || localizeArtworkTitle(art.title, lang),
    medium: translateMediumSync(rawMedium, lang),
    story,
    technicalDetails,
    artistBio,
    harmonyMood,
    originText: origin.text,
    originFlag: origin.flag,
    categoryLabel,
    dimensions: translateDimensionsSync(art.dimensions, lang),
  };
}

// ============================================================================
// AUTOMATIC LIVE TRANSLATION ENGINE + CACHE (For dynamic API & future artworks)
// ============================================================================
const CACHE_KEY = 'nevaart_auto_translations_v1';
const memoryCache = new Map<string, string>();
const inflightRequests = new Map<string, Promise<string | null>>();

function loadCacheOnce(): void {
  if (memoryCache.size > 0 || typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      for (const [k, v] of Object.entries(parsed)) {
        memoryCache.set(k, v);
      }
    }
  } catch {
    // ignore storage errors
  }
}

function saveToCache(cacheKey: string, value: string): void {
  memoryCache.set(cacheKey, value);
  if (typeof window === 'undefined') return;
  try {
    // Cap cache size at 400 entries so localStorage stays lean
    if (memoryCache.size > 400) {
      const firstKey = memoryCache.keys().next().value;
      if (firstKey) memoryCache.delete(firstKey);
    }
    const obj: Record<string, string> = {};
    memoryCache.forEach((v, k) => {
      obj[k] = v;
    });
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {
    // ignore quota errors
  }
}

function getCachedTranslation(artworkId: number, field: string, lang: 'tr' | 'en'): string | null {
  loadCacheOnce();
  return memoryCache.get(`${artworkId}:${field}:${lang}`) || null;
}

/**
 * Translates text automatically via public Google Translate / MyMemory endpoint with fallback.
 * Never throws; returns null if offline or blocked.
 */
export async function autoTranslateText(
  text: string,
  targetLang: 'tr' | 'en',
  sourceLang: 'tr' | 'en' | 'auto' = 'auto'
): Promise<string | null> {
  const clean = text.trim();
  if (!clean) return null;

  const dedupeKey = `${sourceLang}:${targetLang}:${clean.slice(0, 120)}`;
  const existing = inflightRequests.get(dedupeKey);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const snippet = clean.slice(0, 900);
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(snippet)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.[0])) {
          const translated = data[0].map((seg: any) => seg?.[0] || '').join('').trim();
          if (translated && translated.length > 3) return translated;
        }
      }
    } catch {
      // Fallback to MyMemory
    }

    try {
      const sl = sourceLang === 'auto' ? (targetLang === 'tr' ? 'en' : 'tr') : sourceLang;
      const snippet = clean.slice(0, 480);
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(snippet)}&langpair=${sl}|${targetLang}`
      );
      if (res.ok) {
        const data = await res.json();
        const translated = data?.responseData?.translatedText;
        if (typeof translated === 'string' && translated.trim().length > 3 && !translated.includes('MYMEMORY WARNING')) {
          return translated.trim();
        }
      }
    } catch {
      // Offline or blocked — keep original gracefully
    }
    return null;
  })();

  inflightRequests.set(dedupeKey, promise);
  try {
    return await promise;
  } finally {
    inflightRequests.delete(dedupeKey);
  }
}

/**
 * Enriches any newly fetched / uploaded Artwork object immediately with localized fields
 * so future API pulls automatically work smoothly in both TR and EN.
 */
export function enrichArtworkBilingual(art: Artwork): Artwork {
  const originTr = art.originTr || getArtworkOrigin(art, 'tr').text;
  const originEn = art.originEn || getArtworkOrigin(art, 'en').text;
  const mediumTr = translateMediumSync(art.mediumTr || art.mediumEn, 'tr');
  const mediumEn = translateMediumSync(art.mediumEn || art.mediumTr, 'en');
  const technicalDetailsTr = translateMediumSync(art.technicalDetailsTr || art.technicalDetailsEn, 'tr');
  const technicalDetailsEn = translateMediumSync(art.technicalDetailsEn || art.technicalDetailsTr, 'en');

  let artistBioTr = art.artistBioTr || art.artistBioEn;
  for (const [re, rep] of GENERAL_TERMS_TO_TR) artistBioTr = artistBioTr.replace(re, rep);

  return {
    ...art,
    originTr,
    originEn,
    mediumTr,
    mediumEn,
    artistBioTr,
    artistBioEn: art.artistBioEn || art.artistBioTr,
    technicalDetailsTr,
    technicalDetailsEn,
  };
}

/**
 * React Hook: Returns instant localized artwork fields AND automatically translates
 * any missing or foreign-language story/title/bio in the background for ANY artwork
 * (existing, newly fetched from museum APIs, or user-submitted).
 */
export function useLocalizedArtwork(art: Artwork, lang: 'tr' | 'en'): LocalizedArtworkContent {
  const [content, setContent] = useState<LocalizedArtworkContent>(() => getLocalizedArtwork(art, lang));

  useEffect(() => {
    const syncContent = getLocalizedArtwork(art, lang);
    setContent(syncContent);

    let cancelled = false;

    const storyNeeds = !getCachedTranslation(art.id, 'story', lang) && needsAutoTranslation(syncContent.story, lang);
    const titleNeeds =
      !getCachedTranslation(art.id, 'title', lang) &&
      lang === 'tr' &&
      !art.title.includes('(') &&
      !/[çğıöşüÇĞİÖŞÜ]/.test(art.title) &&
      /\b(the|of|with|in|at|on|and|portrait|landscape|still life|view|woman|man|girl|boy|bridge|river|sea|night|sunset|morning|garden|street|house|church|mother|child|study|sketch|forest|trees|flowers|winter|spring|summer|autumn)\b/i.test(
        art.title
      );

    if (!storyNeeds && !titleNeeds) return;

    setContent((prev) => ({ ...prev, isAutoTranslating: true }));

    (async () => {
      const updates: Partial<LocalizedArtworkContent> = {};

      if (titleNeeds) {
        const trTitle = await autoTranslateText(art.title, 'tr', 'en');
        if (trTitle && !cancelled) {
          saveToCache(`${art.id}:title:${lang}`, trTitle);
          updates.title = trTitle;
        }
      }

      if (storyNeeds) {
        const sourceText = lang === 'tr' ? art.storyEn || art.storyTr : art.storyTr || art.storyEn;
        const translatedStory = await autoTranslateText(sourceText, lang, lang === 'tr' ? 'en' : 'tr');
        if (translatedStory && !cancelled) {
          saveToCache(`${art.id}:story:${lang}`, translatedStory);
          updates.story = translatedStory;
        }
      }

      if (!cancelled) {
        setContent((prev) => ({ ...prev, ...updates, isAutoTranslating: false }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [art, lang]);

  return content;
}
