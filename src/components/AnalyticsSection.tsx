import React, { useState, useMemo } from 'react';
import { Artwork, ArtworkCategory, ColorSwatch } from '../types';
import { translations } from '../data/i18n';
import { artQuotes } from '../data/artQuotes';
import { EXHIBITION_VENUES } from '../data/exhibitionVenues';
import { COLOR_FAMILIES, hexToRgb, rgbToHsl } from '../utils/colorSearch';
import { REGION_FILTERS, isNevaArtExclusiveArtwork, matchesRegionFilter } from '../utils/artworkOrigin';
import { LiveCatalogTelemetry, DEFAULT_LIVE_CATALOG_TELEMETRY } from '../services/liveMuseumApi';
import {
  BarChart3,
  PieChart,
  Layers,
  Eye,
  Palette,
  Award,
  Quote,
  MapPin,
  Clock,
  Globe,
  Sparkles,
  Flame,
  Snowflake,
  Contrast,
} from 'lucide-react';

interface AnalyticsSectionProps {
  artworks: Artwork[];
  categories: ArtworkCategory[];
  currentLang: 'tr' | 'en';
  liveCatalogTelemetry?: LiveCatalogTelemetry;
}

type AnalyticsTab = 'category' | 'colors' | 'timeline' | 'origins';

const DISCIPLINE_COLORS: Record<string, string> = {
  nevaart_exclusive: '#C59B5F',
  turkish_ottoman: '#8C2B24',
  renaissance: '#B5893D',
  illustration: '#1D4E89',
  street: '#4A5B6E',
  digital: '#C57B2E',
  architecture: '#2E5E4E',
  concept: '#5D3F6A',
};

const FALLBACK_CHART_COLORS = ['#8C2B24', '#B5893D', '#1D4E89', '#4A5B6E', '#C57B2E', '#2E5E4E', '#5D3F6A'];

/**
 * Classifies any ColorSwatch cleanly into exactly ONE perceptual tonal family
 * so that all collection pigments distribute accurately without hex-string fragmentation.
 */
function classifySwatchFamily(swatch: ColorSwatch): {
  familyId: 'blue' | 'red' | 'gold' | 'green' | 'earth' | 'dark' | 'light';
  temp: 'warm' | 'cool' | 'neutral';
} {
  const [r, g, b] = swatch.rgb || hexToRgb(swatch.hex);
  const { h, s, l } = rgbToHsl(r, g, b);

  // Near-black / deep chiaroscuro shadows
  if (l <= 19 || (l <= 24 && s < 22)) {
    return { familyId: 'dark', temp: 'neutral' };
  }
  // High-luminance alabaster / parchment / highlights
  if (l >= 78 || (l >= 70 && s < 18)) {
    return { familyId: 'light', temp: 'neutral' };
  }
  // Chromatic families when saturation is meaningful
  if (s >= 15) {
    if ((h <= 18 || h >= 332) && r > g + 14) {
      return { familyId: 'red', temp: 'warm' };
    }
    if (h > 18 && h <= 45) {
      return l >= 52 && s >= 30
        ? { familyId: 'gold', temp: 'warm' }
        : { familyId: 'earth', temp: 'warm' };
    }
    if (h > 45 && h <= 70) {
      return l >= 36
        ? { familyId: 'gold', temp: 'warm' }
        : { familyId: 'earth', temp: 'warm' };
    }
    if (h > 70 && h <= 174) {
      return { familyId: 'green', temp: 'cool' };
    }
    if (h > 174 && h <= 275) {
      return { familyId: 'blue', temp: 'cool' };
    }
    if (h > 275 && h < 332) {
      return { familyId: 'red', temp: 'warm' };
    }
  }

  // Low-saturation midtones: separate warm earth/stone from cool slate/blue
  if (b > r + 8) return { familyId: 'blue', temp: 'cool' };
  if (r > b + 6) return { familyId: 'earth', temp: 'warm' };
  return l < 44 ? { familyId: 'dark', temp: 'neutral' } : { familyId: 'light', temp: 'neutral' };
}

export const AnalyticsSection: React.FC<AnalyticsSectionProps> = ({
  artworks,
  categories,
  currentLang,
  liveCatalogTelemetry = DEFAULT_LIVE_CATALOG_TELEMETRY,
}) => {
  const t = translations[currentLang];
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('category');
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);
  const [hoveredToneId, setHoveredToneId] = useState<string | null>(null);

  // Core live telemetry (auto-syncs in real time with Live Museum API artworks)
  const totalArtworksCount = artworks.length;
  const liveSourceStats = useMemo(() => {
    let aic = 0;
    let cma = 0;
    let vam = 0;
    let met = 0;
    let exclusive = 0;
    for (const art of artworks) {
      if (isNevaArtExclusiveArtwork(art)) exclusive += 1;
      else if (art.sourceMuseum === 'aic') aic += 1;
      else if (art.sourceMuseum === 'cma') cma += 1;
      else if (art.sourceMuseum === 'vam') vam += 1;
      else if (art.sourceMuseum === 'met') met += 1;
    }
    const totalLive = aic + cma + vam + met;
    return { aic, cma, vam, met, exclusive, totalLive, totalLocal: artworks.length - totalLive - exclusive };
  }, [artworks]);
  const uniqueArtistsCount = useMemo(
    () => new Set(artworks.map((a) => a.artist.trim())).size,
    [artworks]
  );
  const totalQuotesCount = artQuotes.length;
  const totalVenuesCount = useMemo(() => {
    const venueNames = new Set(EXHIBITION_VENUES.map((v) => v.name.toLowerCase()));
    if (liveSourceStats.aic > 0) venueNames.add('art institute of chicago');
    if (liveSourceStats.cma > 0) venueNames.add('cleveland museum of art');
    if (liveSourceStats.vam > 0) venueNames.add('victoria & albert museum');
    if (liveSourceStats.met > 0) venueNames.add('the metropolitan museum of art');
    return venueNames.size;
  }, [liveSourceStats]);
  const uniqueVenueCountriesCount = useMemo(
    () => new Set(EXHIBITION_VENUES.map((v) => v.country)).size,
    []
  );
  const curatorPicksCount = useMemo(
    () => artworks.filter((a) => a.isCuratorPick).length,
    [artworks]
  );
  const totalViews = useMemo(
    () => artworks.reduce((acc, a) => acc + (a.views || 0), 0),
    [artworks]
  );
  const yearSpan = useMemo(() => {
    const years = artworks.map((a) => a.year).filter((y) => y > 1000 && y <= 2030);
    if (!years.length) return { min: 1480, max: 2026, centuries: 6 };
    const min = Math.min(...years);
    const max = Math.max(...years);
    const centuries = Math.max(1, Math.ceil((max - min) / 100));
    return { min, max, centuries };
  }, [artworks]);

  // 1) Category distribution with exact percentages & SVG Donut segments
  const categoryStats = useMemo(() => {
    const rows = categories
      .map((cat, idx) => {
        const count =
          cat.id === 'nevaart_exclusive'
            ? artworks.filter((a) => isNevaArtExclusiveArtwork(a)).length
            : artworks.filter((a) => a.category === cat.id).length;
        const rawPct = totalArtworksCount > 0 ? (count / totalArtworksCount) * 100 : 0;
        return {
          id: cat.id,
          name: currentLang === 'tr' ? cat.nameTr : cat.nameEn,
          count,
          percentage: Math.round(rawPct * 10) / 10,
          color: DISCIPLINE_COLORS[cat.id] || FALLBACK_CHART_COLORS[idx % FALLBACK_CHART_COLORS.length],
        };
      })
      .sort((a, b) => b.count - a.count);

    const sumCounts = rows.reduce((acc, r) => acc + r.count, 0) || 1;
    let cumulative = 0;
    return rows.map((row) => {
      const startPct = cumulative;
      cumulative += (row.count / sumCounts) * 100;
      return { ...row, startPct, endPct: cumulative };
    });
  }, [artworks, categories, currentLang, totalArtworksCount]);

  // 2) FIXED Perceptual Tonal Distribution across all artworks
  const tonalAnalysis = useMemo(() => {
    const famDefs = COLOR_FAMILIES.filter((f) => f.id !== 'all');
    const buckets: Record<
      string,
      {
        id: string;
        nameTr: string;
        nameEn: string;
        dot: string;
        totalWeight: number;
        artworkIds: Set<number>;
        sampleHexes: string[];
      }
    > = {};

    for (const f of famDefs) {
      buckets[f.id] = {
        id: f.id,
        nameTr: f.nameTr,
        nameEn: f.nameEn,
        dot: f.dot,
        totalWeight: 0,
        artworkIds: new Set<number>(),
        sampleHexes: [],
      };
    }

    let warmWeight = 0;
    let coolWeight = 0;
    let neutralWeight = 0;

    for (const art of artworks) {
      const palette = art.colorPalette || [];
      for (const swatch of palette) {
        const w = Math.max(1, swatch.percentage || 15);
        const { familyId, temp } = classifySwatchFamily(swatch);
        const bucket = buckets[familyId];
        if (bucket) {
          bucket.totalWeight += w;
          bucket.artworkIds.add(art.id);
          const hexUpper = swatch.hex.toUpperCase();
          if (bucket.sampleHexes.length < 5 && !bucket.sampleHexes.includes(hexUpper)) {
            bucket.sampleHexes.push(hexUpper);
          }
        }
        if (temp === 'warm') warmWeight += w;
        else if (temp === 'cool') coolWeight += w;
        else neutralWeight += w;
      }
    }

    const totalWeightAll =
      Object.values(buckets).reduce((acc, b) => acc + b.totalWeight, 0) || 1;
    const totalTempWeight = warmWeight + coolWeight + neutralWeight || 1;

    const families = Object.values(buckets)
      .map((b) => ({
        id: b.id,
        name: currentLang === 'tr' ? b.nameTr : b.nameEn,
        dot: b.dot,
        percentage: Math.round((b.totalWeight / totalWeightAll) * 1000) / 10,
        artworkCount: b.artworkIds.size,
        sampleHexes: b.sampleHexes.length ? b.sampleHexes : [b.dot],
      }))
      .sort((a, b) => b.percentage - a.percentage);

    return {
      families,
      temperature: {
        warm: Math.round((warmWeight / totalTempWeight) * 100),
        cool: Math.round((coolWeight / totalTempWeight) * 100),
        neutral: Math.max(
          0,
          100 -
            Math.round((warmWeight / totalTempWeight) * 100) -
            Math.round((coolWeight / totalTempWeight) * 100)
        ),
      },
    };
  }, [artworks, currentLang]);

  // 3) Chronological / Century Distribution
  const centuryStats = useMemo(() => {
    const bins = [
      { id: '15c', labelTr: '≤15. yy', labelEn: '≤15th c.', eraTr: 'Erken Rönesans', eraEn: 'Early Renaissance', min: 1000, max: 1499, count: 0 },
      { id: '16c', labelTr: '16. yy', labelEn: '16th c.', eraTr: 'Yüksek Rönesans', eraEn: 'High Renaissance', min: 1500, max: 1599, count: 0 },
      { id: '17c', labelTr: '17. yy', labelEn: '17th c.', eraTr: 'Barok & Altın Çağ', eraEn: 'Baroque & Golden Age', min: 1600, max: 1699, count: 0 },
      { id: '18c', labelTr: '18. yy', labelEn: '18th c.', eraTr: 'Rokoko & Neoklasik', eraEn: 'Rococo & Neoclassical', min: 1700, max: 1799, count: 0 },
      { id: '19c', labelTr: '19. yy', labelEn: '19th c.', eraTr: 'Empresyonizm & Ukiyo-e', eraEn: 'Impressionism & Ukiyo-e', min: 1800, max: 1899, count: 0 },
      { id: '20c', labelTr: '20.–21. yy', labelEn: '20th–21st c.', eraTr: 'Modern & Çağdaş', eraEn: 'Modern & Contemporary', min: 1900, max: 2030, count: 0 },
    ];
    for (const art of artworks) {
      const target = bins.find((b) => art.year >= b.min && art.year <= b.max);
      if (target) target.count += 1;
    }
    const maxCount = Math.max(1, ...bins.map((b) => b.count));
    return bins.map((b) => ({
      ...b,
      pctOfTotal: totalArtworksCount > 0 ? Math.round((b.count / totalArtworksCount) * 100) : 0,
      barHeightPct: Math.max(8, Math.round((b.count / maxCount) * 100)),
    }));
  }, [artworks, totalArtworksCount]);

  // 4) Geographic / Cultural Heritage Distribution
  const originStats = useMemo(() => {
    const regions = REGION_FILTERS.filter((r) => r.id !== 'all');
    return regions
      .map((r) => {
        const count = artworks.filter((a) => matchesRegionFilter(a, r.id)).length;
        return {
          id: r.id,
          flag: r.flag,
          name: currentLang === 'tr' ? r.labelTr : r.labelEn,
          count,
          percentage: totalArtworksCount > 0 ? Math.round((count / totalArtworksCount) * 1000) / 10 : 0,
        };
      })
      .filter((r) => r.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [artworks, currentLang, totalArtworksCount]);

  // Top represented master artists in the museum
  const topArtists = useMemo(() => {
    const counts = new Map<string, number>();
    for (const art of artworks) {
      const name = art.artist.trim();
      if (!name || name.toLowerCase().includes('unknown')) continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count }));
  }, [artworks]);

  const topCategory = categoryStats[0];
  const secondCategory = categoryStats[1];
  const activeDonutItem = hoveredCatId
    ? categoryStats.find((c) => c.id === hoveredCatId) || topCategory
    : topCategory;
  const topTone = tonalAnalysis.families[0];
  const secondTone = tonalAnalysis.families[1];

  // SVG Donut math
  const donutRadius = 64;
  const donutCircumference = 2 * Math.PI * donutRadius;

  return (
    <section id="analitik" className="py-16 sm:py-20 px-4 sm:px-6 max-w-7xl mx-auto border-t border-[#E8E2D9]">
      {/* Section Header */}
      <div className="text-center max-w-2xl mx-auto mb-12">
        <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-[#78350F] font-semibold font-mono px-3 py-1 rounded-full bg-[#F6EFE4] border border-[#E6D5BC]">
          <Sparkles className="w-3 h-3 text-[#C59B5F]" />
          <span>{currentLang === 'tr' ? 'Canlı Müze Veri Gözlemevi' : 'Live Museum Data Observatory'}</span>
        </span>
        <h2 className="text-3xl lg:text-4xl font-serif text-[#1C1917] mt-3 font-medium tracking-tight">
          {t.statsTitle}
        </h2>
        <p className="text-stone-500 text-xs md:text-sm mt-2 font-sans leading-relaxed">
          {currentLang === 'tr'
            ? 'Koleksiyondaki tüm eserlerin disiplin, algısal renk spektrumu, yüzyıl ve coğrafi köken dağılımlarının gerçek zamanlı analizi.'
            : 'Real-time analytics of curatorial disciplines, perceptual color spectrums, centuries, and cultural origins across the entire collection.'}
        </p>

        {/* Live Museum API Sync Status Strip (500,000 Fixed Federated Index + Live Streamed Count) */}
        <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 rounded-full bg-white border border-[#E8E2D9] shadow-2xs text-[11px] font-mono text-stone-700">
          <span className="inline-flex items-center gap-1.5 font-semibold text-stone-900">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              {currentLang === 'tr'
                ? `${liveCatalogTelemetry.indexedTotal.toLocaleString('tr-TR')} Canlı Müze İndeksi`
                : `${liveCatalogTelemetry.indexedTotal.toLocaleString('en-US')} Live Museum Index`}
            </span>
          </span>
          <span className="text-stone-300">·</span>
          <span>
            {liveSourceStats.totalLocal} {currentLang === 'tr' ? 'Arşiv' : 'Archive'}
          </span>
          <span className="text-stone-300">+</span>
          <span className={liveSourceStats.exclusive > 0 ? 'text-[#9A7137] font-bold' : 'text-stone-500'}>
            ✦ {liveSourceStats.exclusive} {currentLang === 'tr' ? "NevaArt'a Özel" : 'NevaArt Exclusive'}
          </span>
          <span className="text-stone-300">+</span>
          <span className="text-emerald-700 font-bold">
            {liveSourceStats.totalLive} {currentLang === 'tr' ? 'Anlık Akan' : 'Streamed'}
          </span>
          <span className="text-stone-300">·</span>
          <span className="text-[10px] text-stone-500">
            4 API (AIC · CMA · V&amp;A · Met)
          </span>
        </div>
      </div>

      {/* 6 Refined Telemetry Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4 mb-10">
        <div className="group bg-white border border-[#E8E2D9] hover:border-[#C59B5F] p-5 rounded-2xl shadow-xs transition-all duration-300 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[10px] uppercase font-mono tracking-wider text-stone-500">
              {t.totalArtworks}
            </span>
            <Layers className="w-4 h-4 text-[#9A7137]" />
          </div>
          <div className="text-2xl sm:text-[26px] font-serif font-semibold text-stone-900 tabular-nums leading-9">
            {(liveCatalogTelemetry.indexedTotal + liveSourceStats.totalLocal + liveSourceStats.exclusive).toLocaleString(
              currentLang === 'tr' ? 'tr-TR' : 'en-US'
            )}
          </div>
          <span className="text-[10px] text-stone-500 font-mono mt-1.5 block">
            {currentLang === 'tr'
              ? `${liveCatalogTelemetry.indexedTotal.toLocaleString('tr-TR')} Canlı · ${totalArtworksCount} Yüklü`
              : `${liveCatalogTelemetry.indexedTotal.toLocaleString('en-US')} Live · ${totalArtworksCount} Loaded`}
          </span>
        </div>

        <div className="group bg-white border border-[#E8E2D9] hover:border-[#C59B5F] p-5 rounded-2xl shadow-xs transition-all duration-300 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[10px] uppercase font-mono tracking-wider text-stone-500">
              {t.totalArtists}
            </span>
            <Award className="w-4 h-4 text-[#9A7137]" />
          </div>
          <div className="text-3xl font-serif font-semibold text-stone-900 tabular-nums">
            {uniqueArtistsCount}
          </div>
          <span className="text-[11px] text-stone-500 font-mono mt-1.5 block">
            {currentLang === 'tr' ? 'Usta & Bağımsız Sanatçı' : 'Master & Independent Artists'}
          </span>
        </div>

        <div className="group bg-white border border-[#E8E2D9] hover:border-[#C59B5F] p-5 rounded-2xl shadow-xs transition-all duration-300 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[10px] uppercase font-mono tracking-wider text-stone-500">
              {currentLang === 'tr' ? 'Sanat Sözleri' : 'Art Quotes'}
            </span>
            <Quote className="w-4 h-4 text-[#9A7137]" />
          </div>
          <div className="text-3xl font-serif font-semibold text-stone-900 tabular-nums">
            {totalQuotesCount}
          </div>
          <span className="text-[11px] text-stone-500 font-mono mt-1.5 block">
            {currentLang === 'tr' ? 'Sanatçı & Düşünür Alıntısı' : 'Verified Artist Quotes'}
          </span>
        </div>

        <div className="group bg-white border border-[#E8E2D9] hover:border-[#C59B5F] p-5 rounded-2xl shadow-xs transition-all duration-300 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[10px] uppercase font-mono tracking-wider text-stone-500">
              {currentLang === 'tr' ? 'Müze & Harita' : 'Museum Map'}
            </span>
            <MapPin className="w-4 h-4 text-[#9A7137]" />
          </div>
          <div className="text-3xl font-serif font-semibold text-stone-900 tabular-nums">
            {totalVenuesCount}
          </div>
          <span className="text-[11px] text-stone-500 font-mono mt-1.5 block">
            {uniqueVenueCountriesCount} {currentLang === 'tr' ? 'Ülkeden Müze' : 'Countries Mapped'}
          </span>
        </div>

        <div className="group bg-white border border-[#E8E2D9] hover:border-[#C59B5F] p-5 rounded-2xl shadow-xs transition-all duration-300 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[10px] uppercase font-mono tracking-wider text-stone-500">
              {currentLang === 'tr' ? 'Görüntülenme' : 'Total Views'}
            </span>
            <Eye className="w-4 h-4 text-[#9A7137]" />
          </div>
          <div className="text-2xl sm:text-[26px] font-serif font-semibold text-stone-900 tabular-nums leading-9">
            {totalViews.toLocaleString(currentLang === 'tr' ? 'tr-TR' : 'en-US')}
          </div>
          <span className="text-[11px] text-stone-500 font-mono mt-1.5 block">
            {currentLang === 'tr' ? 'Toplam Eser Görüntülenme' : 'Total Artwork Views'}
          </span>
        </div>

        <div className="group bg-[#111113] border border-[#2B2927] p-5 rounded-2xl shadow-xs transition-all duration-300 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#E3C289]">
              {currentLang === 'tr' ? 'Zaman Kapsamı' : 'Time Span'}
            </span>
            <Clock className="w-4 h-4 text-[#E3C289]" />
          </div>
          <div className="text-2xl sm:text-[26px] font-serif font-semibold text-white tabular-nums leading-9">
            {yearSpan.min}–{yearSpan.max}
          </div>
          <span className="text-[11px] text-stone-400 font-mono mt-1.5 block">
            {yearSpan.centuries} {currentLang === 'tr' ? 'Yüzyıllık Sanat Arşivi' : 'Centuries Archived'}
          </span>
        </div>
      </div>

      {/* Main Interactive Observatory Card */}
      <div className="bg-white border border-[#E8E2D9] p-5 sm:p-7 lg:p-8 rounded-3xl shadow-xs">
        {/* Top Bar + 4 Analytical Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-7 pb-5 border-b border-[#F2ECE3]">
          <div>
            <h3 className="font-serif text-xl sm:text-2xl font-medium text-stone-900">
              {activeTab === 'category'
                ? currentLang === 'tr'
                  ? 'Disiplinlere Göre Koleksiyon Dağılımı'
                  : 'Collection Breakdown by Discipline'
                : activeTab === 'colors'
                  ? currentLang === 'tr'
                    ? 'Algısal Tonal Spektrum & Sıcaklık Dengesi'
                    : 'Perceptual Tonal Spectrum & Temperature Balance'
                  : activeTab === 'timeline'
                    ? currentLang === 'tr'
                      ? 'Yüzyıllara Göre Tarihsel Yoğunluk'
                      : 'Chronological Density Across Centuries'
                    : currentLang === 'tr'
                      ? 'Coğrafi Köken & Sanat Ekolleri'
                      : 'Geographic Origins & Artistic Schools'}
            </h3>
            <span className="text-xs text-stone-500 font-sans mt-0.5 block">
              {activeTab === 'colors'
                ? currentLang === 'tr'
                  ? `Tüm ${totalArtworksCount} eserin gerçek piksel renk paletleri 7 algısal pigment ailesinde ağırlıklı olarak analiz edilmiştir.`
                  : `Extracted pixel palettes of all ${totalArtworksCount} artworks weighted across 7 perceptual pigment families.`
                : currentLang === 'tr'
                  ? `${totalArtworksCount} doğrulanmış eser üzerinden anlık hesaplanan müze dağılımı`
                  : `Live archival distribution calculated across ${totalArtworksCount} verified artworks`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4EFEB] rounded-2xl border border-stone-200/80">
            {[
              { id: 'category' as AnalyticsTab, icon: PieChart, tr: 'Kategoriler', en: 'Disciplines' },
              { id: 'colors' as AnalyticsTab, icon: Palette, tr: 'Tonal Dağılım', en: 'Tonal Spectrum' },
              { id: 'timeline' as AnalyticsTab, icon: BarChart3, tr: 'Yüzyıllar', en: 'Centuries' },
              { id: 'origins' as AnalyticsTab, icon: Globe, tr: 'Kökenler', en: 'Origins' },
            ].map((tab) => {
              const Icon = tab.icon;
              const isAct = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                    isAct
                      ? 'bg-[#111113] text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isAct ? 'text-[#E3C289]' : ''}`} />
                  <span>{currentLang === 'tr' ? tab.tr : tab.en}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Analytical Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 8 Columns: Interactive Data Visualization */}
          <div className="lg:col-span-8">
            {activeTab === 'category' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                {/* Interactive SVG Donut Chart */}
                <div className="md:col-span-5 flex flex-col items-center justify-center">
                  <div className="relative w-48 h-48 flex items-center justify-center">
                    <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                      <circle
                        cx="80"
                        cy="80"
                        r={donutRadius}
                        fill="none"
                        stroke="#F4EFEB"
                        strokeWidth="18"
                      />
                      {categoryStats.map((seg) => {
                        const segLen = (seg.endPct - seg.startPct) / 100 * donutCircumference;
                        const dashOffset = -(seg.startPct / 100) * donutCircumference;
                        const isHov = hoveredCatId === seg.id;
                        return (
                          <circle
                            key={seg.id}
                            cx="80"
                            cy="80"
                            r={donutRadius}
                            fill="none"
                            stroke={seg.color}
                            strokeWidth={isHov ? 22 : 18}
                            strokeDasharray={`${Math.max(0, segLen - 1.5)} ${donutCircumference}`}
                            strokeDashoffset={dashOffset}
                            className="transition-all duration-300 cursor-pointer"
                            onMouseEnter={() => setHoveredCatId(seg.id)}
                            onMouseLeave={() => setHoveredCatId(null)}
                          />
                        );
                      })}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                      <span className="text-2xl font-serif font-bold text-stone-900 tabular-nums">
                        {activeDonutItem?.count || totalArtworksCount}
                      </span>
                      <span className="text-[10px] font-mono text-[#78350F] font-semibold">
                        %{activeDonutItem?.percentage || 100}
                      </span>
                      <span className="text-[10px] text-stone-500 leading-tight mt-0.5 line-clamp-2">
                        {activeDonutItem?.name}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Progress Bars */}
                <div className="md:col-span-7 space-y-3.5">
                  {categoryStats.map((item) => {
                    const isHov = hoveredCatId === item.id;
                    return (
                      <div
                        key={item.id}
                        onMouseEnter={() => setHoveredCatId(item.id)}
                        onMouseLeave={() => setHoveredCatId(null)}
                        className={`p-2 rounded-xl transition-colors cursor-default ${
                          isHov ? 'bg-[#FAF7F2]' : ''
                        }`}
                      >
                        <div className="flex justify-between text-xs mb-1.5 font-sans">
                          <span className="font-semibold text-stone-800 flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span>{item.name}</span>
                          </span>
                          <span className="font-mono text-stone-600 tabular-nums text-[11px]">
                            <strong className="text-stone-900">{item.count}</strong>{' '}
                            {currentLang === 'tr' ? 'Eser' : 'Works'} · %{item.percentage}
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[#F4EFEB] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${Math.max(3, item.percentage)}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'colors' && (
              <div className="space-y-6">
                {/* 100% Continuous Museum Pigment Spectrum Ribbon */}
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-stone-500 mb-2">
                    <span>
                      {currentLang === 'tr'
                        ? 'TÜM MÜZE ARŞİVİ PİGMENT SPEKTRUMU (%100)'
                        : 'FULL MUSEUM PIGMENT SPECTRUM (100%)'}
                    </span>
                    <span>{totalArtworksCount} {currentLang === 'tr' ? 'Eser Paleti' : 'Artwork Palettes'}</span>
                  </div>
                  <div className="h-6 w-full rounded-full overflow-hidden flex shadow-inner border border-stone-200/80">
                    {tonalAnalysis.families.map((fam) => (
                      <div
                        key={fam.id}
                        onMouseEnter={() => setHoveredToneId(fam.id)}
                        onMouseLeave={() => setHoveredToneId(null)}
                        style={{
                          width: `${fam.percentage}%`,
                          backgroundColor: fam.dot,
                        }}
                        title={`${fam.name}: %${fam.percentage}`}
                        className="h-full transition-all duration-300 hover:brightness-110 cursor-pointer relative"
                      />
                    ))}
                  </div>
                </div>

                {/* Perceptual Tonal Families List (Zero Duplicates, 100% Accurate) */}
                <div className="space-y-3">
                  {tonalAnalysis.families.map((fam) => {
                    const isHov = hoveredToneId === fam.id;
                    const barColor = fam.id === 'light' ? '#C5B8A5' : fam.dot;
                    return (
                      <div
                        key={fam.id}
                        onMouseEnter={() => setHoveredToneId(fam.id)}
                        onMouseLeave={() => setHoveredToneId(null)}
                        className={`p-2.5 rounded-xl border transition-all ${
                          isHov
                            ? 'bg-[#FAF7F2] border-[#E6D5BC]'
                            : 'bg-white border-transparent hover:bg-stone-50/70'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-4 h-4 rounded-full border border-black/15 shrink-0 shadow-2xs"
                              style={{ backgroundColor: fam.dot }}
                            />
                            <span className="font-semibold text-stone-900">{fam.name}</span>
                            <span className="hidden sm:inline-flex items-center gap-1 ml-1">
                              {fam.sampleHexes.slice(0, 4).map((hx) => (
                                <span
                                  key={hx}
                                  title={hx}
                                  className="w-2.5 h-2.5 rounded-xs border border-black/10"
                                  style={{ backgroundColor: hx }}
                                />
                              ))}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-stone-600 tabular-nums flex items-center gap-2">
                            <span className="text-stone-400">
                              {fam.artworkCount} {currentLang === 'tr' ? 'eserde' : 'works'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-900 font-bold">
                              %{fam.percentage}
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-2.5 bg-[#F4EFEB] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${Math.max(3, fam.percentage)}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Warm / Cool / Neutral Temperature Balance */}
                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div className="p-3.5 rounded-2xl bg-[#FDF6EE] border border-[#F0DEC7] flex items-center gap-3">
                    <Flame className="w-5 h-5 text-[#B45309] shrink-0" />
                    <div>
                      <span className="text-[10px] font-mono uppercase text-amber-900/70 block">
                        {currentLang === 'tr' ? 'Sıcak Tonlar' : 'Warm Tones'}
                      </span>
                      <strong className="text-lg font-serif text-stone-900 tabular-nums">
                        %{tonalAnalysis.temperature.warm}
                      </strong>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#F0F5FA] border border-[#D4E2F0] flex items-center gap-3">
                    <Snowflake className="w-5 h-5 text-[#1D4E89] shrink-0" />
                    <div>
                      <span className="text-[10px] font-mono uppercase text-sky-900/70 block">
                        {currentLang === 'tr' ? 'Soğuk Tonlar' : 'Cool Tones'}
                      </span>
                      <strong className="text-lg font-serif text-stone-900 tabular-nums">
                        %{tonalAnalysis.temperature.cool}
                      </strong>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-stone-100/80 border border-stone-200 flex items-center gap-3">
                    <Contrast className="w-5 h-5 text-stone-700 shrink-0" />
                    <div>
                      <span className="text-[10px] font-mono uppercase text-stone-500 block">
                        {currentLang === 'tr' ? 'Nötr & Işık' : 'Neutral & Light'}
                      </span>
                      <strong className="text-lg font-serif text-stone-900 tabular-nums">
                        %{tonalAnalysis.temperature.neutral}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'timeline' && (
              <div className="space-y-6">
                {/* Vertical Architectural Century Bar Chart */}
                <div className="h-60 pt-6 pb-2 px-2 sm:px-4 bg-[#FAF8F5] rounded-2xl border border-[#EFE7DC] flex items-end justify-between gap-2 sm:gap-4">
                  {centuryStats.map((bin) => (
                    <div
                      key={bin.id}
                      className="flex-1 h-full flex flex-col items-center justify-end group"
                    >
                      <span className="text-[11px] font-mono font-bold text-stone-900 mb-1.5 tabular-nums">
                        {bin.count}
                      </span>
                      <div className="w-full max-w-[54px] flex-1 flex items-end">
                        <div
                          style={{ height: `${bin.barHeightPct}%` }}
                          className="w-full rounded-t-xl bg-gradient-to-t from-[#111113] via-[#3A3530] to-[#C59B5F] group-hover:from-[#78350F] group-hover:to-[#E3C289] transition-all duration-500 shadow-xs relative"
                        />
                      </div>
                      <span className="text-[11px] font-mono font-semibold text-stone-800 mt-2.5 whitespace-nowrap">
                        {currentLang === 'tr' ? bin.labelTr : bin.labelEn}
                      </span>
                      <span className="text-[9px] text-stone-500 text-center line-clamp-1 hidden sm:block">
                        {currentLang === 'tr' ? bin.eraTr : bin.eraEn}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {centuryStats.map((bin) => (
                    <div
                      key={bin.id}
                      className="px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200/70 flex items-center justify-between text-xs"
                    >
                      <span className="font-medium text-stone-800">
                        {currentLang === 'tr' ? bin.labelTr : bin.labelEn}
                      </span>
                      <span className="font-mono text-[11px] text-stone-600 tabular-nums">
                        {bin.count} (%{bin.pctOfTotal})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'origins' && (
              <div className="space-y-3.5">
                {originStats.map((orig) => (
                  <div key={orig.id} className="p-2.5 rounded-xl hover:bg-[#FAF7F2] transition-colors">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-stone-900 flex items-center gap-2">
                        <span className="text-base">{orig.flag}</span>
                        <span>{orig.name}</span>
                      </span>
                      <span className="font-mono text-[11px] text-stone-600 tabular-nums">
                        <strong className="text-stone-900">{orig.count}</strong>{' '}
                        {currentLang === 'tr' ? 'Eser' : 'Works'} · %{orig.percentage}
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-[#F4EFEB] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${Math.max(4, orig.percentage)}%`,
                          backgroundColor: orig.id === 'turkish_ottoman' ? '#8C2B24' : '#111113',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right 4 Columns: Dynamic Curatorial Insight & Top Masters */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-[#FAF8F5] p-5 border border-[#E8E2D9] rounded-2xl text-xs space-y-3">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#78350F] font-semibold block">
                {currentLang === 'tr' ? 'Kürasyon Raporu Özeti' : 'Curatorial Report Summary'}
              </span>
              <h4 className="font-serif text-lg font-semibold text-stone-900 leading-snug">
                {activeTab === 'colors'
                  ? currentLang === 'tr'
                    ? 'Algısal Renk Dengesi & Pigment Analizi'
                    : 'Perceptual Pigment & Tonal Balance'
                  : currentLang === 'tr'
                    ? 'Koleksiyon Çeşitliliği ve Sanatsal Denge'
                    : 'Collection Diversity & Curatorial Balance'}
              </h4>
              <p className="text-stone-600 leading-relaxed font-sans">
                {activeTab === 'colors'
                  ? currentLang === 'tr'
                    ? `Tüm ${totalArtworksCount} eserin piksel dağılımında en baskın pigment ailesi %${topTone?.percentage || 0} ile ${topTone?.name || ''} olurken, onu %${secondTone?.percentage || 0} ile ${secondTone?.name || ''} izlemektedir. Arşivin %${tonalAnalysis.temperature.warm}’i sıcak, %${tonalAnalysis.temperature.cool}’i soğuk ve %${tonalAnalysis.temperature.neutral}’i nötr-ışık tonlarından oluşur.`
                    : `Across all ${totalArtworksCount} artworks, ${topTone?.name || ''} leads the spectrum at ${topTone?.percentage || 0}%, followed by ${secondTone?.name || ''} at ${secondTone?.percentage || 0}%. Overall balance is ${tonalAnalysis.temperature.warm}% warm, ${tonalAnalysis.temperature.cool}% cool, and ${tonalAnalysis.temperature.neutral}% neutral.`
                  : currentLang === 'tr'
                    ? `NEVAART arşivinde yer alan ${totalArtworksCount} eserin %${topCategory?.percentage || 0}’i ${topCategory?.name || ''} disiplininde yer alırken; onu %${secondCategory?.percentage || 0} ile ${secondCategory?.name || ''} izlemektedir. Koleksiyon ${yearSpan.min}–${yearSpan.max} yılları arasındaki ${yearSpan.centuries} yüzyıllık sanat mirasını kapsar.`
                    : `Across ${totalArtworksCount} cataloged works in NEVAART, ${topCategory?.percentage || 0}% belong to ${topCategory?.name || ''}, followed by ${secondCategory?.name || ''} at ${secondCategory?.percentage || 0}%, spanning ${yearSpan.centuries} centuries (${yearSpan.min}–${yearSpan.max}).`}
              </p>
            </div>

            {/* Most Represented Master Artists */}
            <div className="bg-white p-5 border border-[#E8E2D9] rounded-2xl">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-mono uppercase tracking-widest text-stone-500 font-semibold">
                  {currentLang === 'tr' ? 'Arşivde En Çok Eseri Olan Ustalar' : 'Most Represented Masters'}
                </span>
                <Award className="w-3.5 h-3.5 text-[#C59B5F]" />
              </div>
              <div className="space-y-2">
                {topArtists.map((artist, idx) => (
                  <div
                    key={artist.name}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-stone-100 last:border-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-[#F4EFEB] text-[#78350F] text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-medium text-stone-800 truncate">{artist.name}</span>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-stone-600 shrink-0 ml-2">
                      {artist.count} {currentLang === 'tr' ? 'Eser' : 'Works'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
