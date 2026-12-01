import { Artwork } from '../types';
import { getLocalizedArtwork } from './artworkLocalization';
import { getArtworkOrigin, isNevaArtExclusiveArtwork } from './artworkOrigin';
import { computeArtworkColorDensity, COLOR_FAMILIES } from './colorSearch';
import { searchAllArtworks } from './artworkSearch';
import { artQuotes } from '../data/artQuotes';
import { EXHIBITION_VENUES } from '../data/exhibitionVenues';
import { LIVE_CATALOG_INDEX_SIZE } from '../services/liveMuseumApi';

export interface RimAIScreenSnapshot {
  currentLang: 'tr' | 'en';
  activePage: 'home' | 'collection' | 'quotes' | 'favorites' | 'auth' | 'admin';
  selectedArtwork: Artwork | null;
  previousArtwork: Artwork | null;
  artworks: Artwork[];
  likedIds: number[];
  isMapOpen: boolean;
  isSearchOpen: boolean;
  isUploadOpen: boolean;
  screenVisionEnabled: boolean;
}

const PAGE_LABELS: Record<RimAIScreenSnapshot['activePage'], { tr: string; en: string }> = {
  home: { tr: 'Ana Galeri & Vitrin', en: 'Home Gallery & Showcase' },
  collection: { tr: 'Koleksiyon, Renk & Zaman Cetveli', en: 'Collection, Color & Timeline Explorer' },
  quotes: { tr: 'Sanatçı Sözleri Arşivi', en: 'Art Quotes Archive' },
  favorites: { tr: 'Kişisel Favorilerim', en: 'My Favorites' },
  auth: { tr: 'Üyelik & Hesap', en: 'Account & Sign In' },
  admin: { tr: 'Küratör Yönetim Paneli', en: 'Curator Admin Panel' },
};

export function getActiveScreenLabel(snapshot: RimAIScreenSnapshot): string {
  const lang = snapshot.currentLang;
  if (snapshot.selectedArtwork) {
    const loc = getLocalizedArtwork(snapshot.selectedArtwork, lang);
    return `${loc.title} · ${snapshot.selectedArtwork.artist}`;
  }
  if (snapshot.isUploadOpen) {
    return lang === 'tr' ? "Eser Yayınla (NevaArt'a Özel)" : 'Publish Artwork (NevaArt Exclusive)';
  }
  if (snapshot.isMapOpen) {
    return lang === 'tr' ? 'Dünya Müze Haritası' : 'World Museum Map';
  }
  if (snapshot.isSearchOpen) {
    return lang === 'tr' ? 'Global Eser Arama' : 'Global Artwork Search';
  }
  return PAGE_LABELS[snapshot.activePage]?.[lang] || PAGE_LABELS.home[lang];
}

export function findSimilarArtworksForRimAI(
  target: Artwork,
  allArtworks: Artwork[],
  limit = 3
): Artwork[] {
  const targetHexes = new Set((target.colorPalette || []).slice(0, 3).map((c) => c.hex.toLowerCase()));

  return allArtworks
    .filter((a) => a.id !== target.id)
    .map((candidate) => {
      let score = 0;
      if (candidate.artist.trim().toLowerCase() === target.artist.trim().toLowerCase()) score += 40;
      if (candidate.category === target.category) score += 28;
      if (isNevaArtExclusiveArtwork(candidate) && isNevaArtExclusiveArtwork(target)) score += 18;
      const yearDiff = Math.abs((candidate.year || 1850) - (target.year || 1850));
      if (yearDiff <= 25) score += 20;
      else if (yearDiff <= 75) score += 10;
      const candHexes = (candidate.colorPalette || []).slice(0, 3).map((c) => c.hex.toLowerCase());
      for (const h of candHexes) {
        if (targetHexes.has(h)) score += 12;
      }
      if (candidate.isCuratorPick) score += 5;
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.candidate);
}

export function recommendFromFavorites(
  artworks: Artwork[],
  likedIds: number[],
  limit = 3
): { picks: Artwork[]; summaryTr: string; summaryEn: string } {
  const likedSet = new Set(likedIds);
  const likedWorks = artworks.filter((a) => likedSet.has(a.id));

  if (likedWorks.length === 0) {
    const picks = artworks
      .filter((a) => a.isCuratorPick || isNevaArtExclusiveArtwork(a))
      .slice(0, limit);
    return {
      picks: picks.length ? picks : artworks.slice(0, limit),
      summaryTr: 'Henüz favori eklemediğiniz için küratör başyapıtlarından 3 seçkin eser önerdim.',
      summaryEn: 'Since you have no favorites yet, here are 3 curated masterpieces to begin with.',
    };
  }

  const catCounts = new Map<string, number>();
  const artistCounts = new Map<string, number>();
  let yearSum = 0;
  for (const w of likedWorks) {
    catCounts.set(w.category, (catCounts.get(w.category) || 0) + 1);
    artistCounts.set(w.artist, (artistCounts.get(w.artist) || 0) + 1);
    yearSum += w.year || 1850;
  }
  const avgYear = Math.round(yearSum / likedWorks.length);
  const topCat = [...catCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const topArtist = [...artistCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

  const picks = artworks
    .filter((a) => !likedSet.has(a.id))
    .map((a) => {
      let score = 0;
      if (a.category === topCat) score += 30;
      if (a.artist === topArtist) score += 25;
      const diff = Math.abs((a.year || 1850) - avgYear);
      if (diff <= 40) score += 20;
      else if (diff <= 100) score += 10;
      if (a.isCuratorPick) score += 8;
      return { a, score };
    })
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((x) => x.a);

  return {
    picks,
    summaryTr: `${likedWorks.length} favoriniz özellikle ${avgYear} civarı döneme ve ${topArtist || 'klasik ustalara'} yakın duruyor.`,
    summaryEn: `Your ${likedWorks.length} favorites gravitate toward the ~${avgYear} era and masters like ${topArtist || 'classic painters'}.`,
  };
}

/**
 * Finds relevant clickable artwork cards to display right inside RimAI's chat reply
 * when the user asks for similar artworks, color-based discovery, or specific artists/themes.
 */
export function detectRecommendedArtworksForReply(
  prompt: string,
  snapshot: RimAIScreenSnapshot
): Artwork[] {
  const q = prompt.toLowerCase();

  // 1) Similar artworks to currently viewed work
  if (
    snapshot.selectedArtwork &&
    snapshot.screenVisionEnabled &&
    /(benzer|buna yakın|aynı tarz|öner|similar|like this|recommend)/i.test(q)
  ) {
    return findSimilarArtworksForRimAI(snapshot.selectedArtwork, snapshot.artworks, 3);
  }

  // 2) Taste / favorites recommendation
  if (/(favori|zevk|beğen.*göre|bana.*öner|recommend.*for me|taste)/i.test(q)) {
    return recommendFromFavorites(snapshot.artworks, snapshot.likedIds, 3).picks;
  }

  // 3) Color-based artwork discovery inside chat
  const colorMap: { regex: RegExp; family: string }[] = [
    { regex: /\b(mavi|kobalt|lacivert|prusya|blue|cobalt)\b/i, family: 'blue' },
    { regex: /\b(kırmızı|kızıl|bordo|vermilion|red|crimson)\b/i, family: 'red' },
    { regex: /\b(altın|sarı|okre|gold|yellow)\b/i, family: 'gold' },
    { regex: /\b(yeşil|zümrüt|doğa|green|emerald)\b/i, family: 'green' },
    { regex: /\b(toprak|kahverengi|sienna|brown|earth)\b/i, family: 'earth' },
    { regex: /\b(siyah|karanlık|koyu|gece|dark|black|chiaroscuro)\b/i, family: 'dark' },
    { regex: /\b(krem|beyaz|açık|ışık|alabaster|cream|white|light)\b/i, family: 'light' },
  ];
  if (/(eser|tablo|öner|göster|bul|artwork|painting|show|find)/i.test(q)) {
    for (const cm of colorMap) {
      if (cm.regex.test(q)) {
        const ranked = snapshot.artworks
          .map((art) => ({ art, d: computeArtworkColorDensity(art, cm.family) }))
          .filter((x) => x.d >= 15)
          .sort((a, b) => b.d - a.d)
          .slice(0, 3)
          .map((x) => x.art);
        if (ranked.length > 0) return ranked;
      }
    }
  }

  // 4) Specific artist or title search if user asks to show/find/suggest works
  if (/(göster|bul|aç|öner|eserleri|tabloları|show|find|suggest)/i.test(q)) {
    const cleaned = prompt
      .replace(/(bana|lütfen|eser|eserleri|tablo|tabloları|göster|bul|öner|aç|hakkında|show|find|me|paintings|artworks)/gi, ' ')
      .trim();
    if (cleaned.length >= 3) {
      const hits = searchAllArtworks(snapshot.artworks, cleaned).slice(0, 3);
      if (hits.length > 0) return hits;
    }
  }

  return [];
}

/**
 * Builds a rich, screen-aware system prompt so RimAI literally "sees" whatever artwork,
 * page, modal, or collection telemetry is currently visible on the user's screen.
 */
export function buildRimAISystemPrompt(snapshot: RimAIScreenSnapshot): string {
  const langName = snapshot.currentLang === 'tr' ? 'Türkçe' : 'English';
  const exclusiveCount = snapshot.artworks.filter((a) => isNevaArtExclusiveArtwork(a)).length;
  const liveCount = snapshot.artworks.filter(
    (a) => a.sourceMuseum && a.sourceMuseum !== 'local' && a.sourceMuseum !== 'nevaart'
  ).length;
  const localCount = snapshot.artworks.length - exclusiveCount - liveCount;

  const totalAccessible = LIVE_CATALOG_INDEX_SIZE + localCount + exclusiveCount;
  const baseLines: string[] = [
    `Sen RimAI'sin — NevaArt Dijital Sanat Müzesi'nin canlı ekran görebilen yapay zekâ baş küratörü ve sanat asistanısın.`,
    `Yanıt dilin: ${langName}. Zarif, akıcı, derinlikli ama gereksiz uzatmadan net yanıtlar ver.`,
    `NevaArt Canlı Koleksiyon Durumu: Toplam ${totalAccessible.toLocaleString('tr-TR')} erişilebilir eser (${LIVE_CATALOG_INDEX_SIZE.toLocaleString('tr-TR')} sabit canlı müze API indeksi — Chicago AIC, Cleveland CMA, Londra V&A, The Met + ${localCount} yerel arşiv eseri + ${exclusiveCount} NevaArt'a Özel bağımsız yayın; tarayıcıda anlık ${snapshot.artworks.length} eser yüklü), ${artQuotes.length} sanatçı sözü, ${EXHIBITION_VENUES.length} müze haritası noktası. Kullanıcının şu an ${snapshot.likedIds.length} favori eseri var.`,
  ];

  if (!snapshot.screenVisionEnabled) {
    baseLines.push(`Not: Kullanıcı ekran algılamayı geçici olarak kapattı. Genel müze rehberi olarak yanıt ver.`);
    return baseLines.join('\n');
  }

  const screenLabel = getActiveScreenLabel(snapshot);
  baseLines.push(`KULLANICININ ŞU AN EKRANINDA GÖRDÜĞÜ SAYFA/DURUM: ${screenLabel}`);

  if (snapshot.selectedArtwork) {
    const art = snapshot.selectedArtwork;
    const loc = getLocalizedArtwork(art, snapshot.currentLang);
    const origin = getArtworkOrigin(art, snapshot.currentLang);
    const paletteText = (art.colorPalette || [])
      .slice(0, 5)
      .map((c) => `${c.name} (${c.hex}, %${c.percentage})`)
      .join(', ');
    const similarList = findSimilarArtworksForRimAI(art, snapshot.artworks, 3)
      .map((s) => `"${getLocalizedArtwork(s, snapshot.currentLang).title}" (${s.artist}, ${s.year})`)
      .join(' | ');
    const isExcl = isNevaArtExclusiveArtwork(art);

    baseLines.push(
      `=== EKRANDA ŞU AN AÇIK OLAN ESER (CANLI EKRAN GÖRÜNÜMÜ) ===`,
      `Başlık: ${loc.title} (Orijinal: ${art.title})`,
      `Sanatçı: ${art.artist}`,
      `Yıl: ${art.year} | Köken: ${origin.text} | Kategori: ${art.category}`,
      `Koleksiyon/Konum: ${isExcl ? "NevaArt'a Özel Orijinal Yayın (dış müzelerde değil)" : `${art.exhibitionLocation?.venue || ''} (${art.exhibitionLocation?.city || ''})`}`,
      `Envanter No: ${art.accessionNumber} | Teknik: ${loc.medium} | Ebat: ${art.dimensions}`,
      `Hikâye / Bağlam: ${loc.story}`,
      `Teknik Detaylar: ${loc.technicalDetails}`,
      `Sanatçı Biyografisi: ${loc.artistBio}`,
      `Gerçek Piksel Renk Paleti: ${paletteText}`,
      `Renk Harmonisi: ${loc.harmonyMood}`,
      `İstatistikler: ${art.views} görüntülenme, ${art.likes} beğeni${art.isCuratorPick ? ' (Küratör Seçkisi)' : ''}`,
      `NevaArt'ta Buna En Benzer Eserler: ${similarList}`,
      `KRİTİK TALİMAT: Kullanıcı eser adı vermeden "bunun hakkında ne düşünüyorsun", "özet geç", "yorumla", "renkleri nasıl", "hikayesi ne", "benzerini öner" gibi ifadeler kullanırsa DOĞRUDAN yukarıda açık olan "${loc.title}" eserinden bahsettiğini bil ve ayrıntı istemeden hemen zengin bir küratör yorumu & özet sun!`
    );

    if (snapshot.previousArtwork && snapshot.previousArtwork.id !== art.id) {
      const prev = snapshot.previousArtwork;
      const prevLoc = getLocalizedArtwork(prev, snapshot.currentLang);
      baseLines.push(
        `KULLANICININ BİR ÖNCE İNCELEDİĞİ ESER (Karşılaştırma için): "${prevLoc.title}" — ${prev.artist} (${prev.year}), Renkler: ${(prev.colorPalette || []).slice(0, 3).map((c) => `${c.name} ${c.hex}`).join(', ')}. Kullanıcı "öncekiyle karşılaştır" derse bu iki eseri kıyasla.`
      );
    }
  } else {
    // Capture visible page context
    const sampleTop = snapshot.artworks
      .slice(0, 6)
      .map((a) => `"${getLocalizedArtwork(a, snapshot.currentLang).title}" (${a.artist}, ${a.year})`)
      .join(', ');
    baseLines.push(
      `Ekranda şu an tekil eser detay penceresi açık değil; kullanıcı "${screenLabel}" bölümünü geziyor. Vitrinde öne çıkan ilk eserler: ${sampleTop}.`,
      `Kullanıcı "ekranda ne var" veya "koleksiyonu özetle" derse bu canlı verilere göre yanıt ver.`
    );
  }

  return baseLines.join('\n');
}

/**
 * Rich instant local curator fallback if external LLM API is temporarily unreachable,
 * ensuring RimAI ALWAYS responds intelligently with real screen & artwork insights.
 */
export function buildLocalCuratorFallback(
  prompt: string,
  snapshot: RimAIScreenSnapshot
): string {
  const isTr = snapshot.currentLang === 'tr';
  const q = prompt.toLowerCase();

  if (snapshot.selectedArtwork && snapshot.screenVisionEnabled) {
    const art = snapshot.selectedArtwork;
    const loc = getLocalizedArtwork(art, snapshot.currentLang);
    const origin = getArtworkOrigin(art, snapshot.currentLang);
    const topColors = (art.colorPalette || []).slice(0, 3);
    const colorSummary = topColors.map((c) => `${c.name} (%${c.percentage})`).join(', ');

    if (/(karşılaştır|kıyas|önceki|compare|previous)/i.test(q) && snapshot.previousArtwork) {
      const prev = snapshot.previousArtwork;
      const prevLoc = getLocalizedArtwork(prev, snapshot.currentLang);
      const gap = Math.abs(art.year - prev.year);
      return isTr
        ? `⚖️ **Küratör Karşılaştırması:**\n\n• **Şu Anki Eser:** *${loc.title}* — ${art.artist} (${art.year})\n• **Önceki Eser:** *${prevLoc.title}* — ${prev.artist} (${prev.year})\n\nİki yapıt arasında ${gap} yıllık bir tarihsel mesafe bulunuyor. *${loc.title}* paletinde ${colorSummary || 'dengeli tonlar'} öne çıkarken, *${prevLoc.title}* kendi döneminin atmosferini farklı bir ışık-gölge kurgusuyla yansıtır.`
        : `⚖️ **Curator Comparison:**\n\n• **Current:** *${loc.title}* — ${art.artist} (${art.year})\n• **Previous:** *${prevLoc.title}* — ${prev.artist} (${prev.year})\n\nSpanning ${gap} years apart, *${loc.title}* centers around ${colorSummary || 'balanced pigments'} while *${prevLoc.title}* reflects a distinct tonal mood and historical period.`;
    }

    if (/(renk|palet|ton|teknik|color|palette|technique)/i.test(q)) {
      return isTr
        ? `🎨 **${loc.title} — Renk & Teknik Özeti:**\n\n• **Baskın Pigmentler:** ${colorSummary || 'Doğal müze tonları'}\n• **Armoni:** ${loc.harmonyMood}\n• **Teknik & Malzeme:** ${loc.medium}\n\n${art.artist}, ${art.year} tarihli bu çalışmada renk ağırlığını kompozisyonun duygusal merkezini güçlendirmek için ustalıkla dengelemiş.`
        : `🎨 **${loc.title} — Color & Technique Summary:**\n\n• **Dominant Pigments:** ${colorSummary || 'Natural museum tones'}\n• **Harmony:** ${loc.harmonyMood}\n• **Medium:** ${loc.medium}\n\nCreated in ${art.year} by ${art.artist}, the chromatic weight anchors the emotional focus of the composition.`;
    }

    return isTr
      ? `✨ **${loc.title} (${art.artist}, ${art.year}) — Küratör Özeti & Yorumum:**\n\n${loc.story}\n\n• **Görsel Kimlik:** Paletinde özellikle ${colorSummary || 'zengin klasik tonlar'} baskın; bu da esere güçlü bir atmosfer kazandırıyor.\n• **Köken & Teknik:** ${origin.text} · ${loc.medium}.\n\nKısacası hem dönemin estetik ruhunu hem de ${art.artist}'in karakteristik anlatım gücünü çok net yansıtan, incelemeye değer bir eser.`
      : `✨ **${loc.title} (${art.artist}, ${art.year}) — Curator Summary:**\n\n${loc.story}\n\n• **Chromatic Profile:** Anchored by ${colorSummary || 'rich classical tones'}, giving the work a memorable mood.\n• **Origin & Medium:** ${origin.text} · ${loc.medium}.`;
  }

  const exclusiveCount = snapshot.artworks.filter((a) => isNevaArtExclusiveArtwork(a)).length;
  const colorFamiliesCount = COLOR_FAMILIES.length - 1;
  return isTr
    ? `🏛️ **NevaArt Canlı Durum Özeti:** Şu an **${getActiveScreenLabel(snapshot)}** ekranındasınız. Koleksiyonda **${snapshot.artworks.length} eser** (${exclusiveCount} NevaArt'a Özel dahil), **${colorFamiliesCount} renk spektrumu ailesi** ve **${artQuotes.length} sanatçı sözü** bulunuyor. Herhangi bir eseri açıp *"Bunun hakkında ne düşünüyorsun?"* dediğinizde anında küratör yorumumu ve özetimi paylaşabilirim.`
    : `🏛️ **NevaArt Live Summary:** You are currently viewing **${getActiveScreenLabel(snapshot)}**. The collection features **${snapshot.artworks.length} artworks**, **${colorFamiliesCount} color families**, and **${artQuotes.length} artist quotes**. Open any artwork and simply ask *"What do you think about this?"* for an instant summary and critique.`;
}
