import React, { useState, useMemo } from 'react';
import { Artwork, ArtworkCategory } from '../types';
import { COLOR_FAMILIES, computeArtworkColorDensity } from '../utils/colorSearch';
import { artworkMatchesQuery, scoreArtwork } from '../utils/artworkSearch';
import { ArrowLeft, Search, Heart, ArrowUpRight, SlidersHorizontal, Landmark, Globe, X, User as UserIcon, RotateCcw, Star, Radio, Loader2, Download, Eye, Sparkles } from 'lucide-react';
import { TimelineRuler } from './TimelineRuler';
import { ColorPaletteFilter } from './ColorPaletteFilter';
import { getArtworkOrigin, isNevaArtExclusiveArtwork, matchesRegionFilter, REGION_FILTERS } from '../utils/artworkOrigin';
import { getLocalizedArtwork } from '../utils/artworkLocalization';
import { buildRankedArtistLists } from '../utils/artistRanking';
import { LiveMuseumQuery, LiveMuseumSource, LiveCatalogTelemetry, LIVE_CATALOG_INDEX_SIZE } from '../services/liveMuseumApi';

interface CategoriesPageProps {
  artworks: Artwork[];
  categories: ArtworkCategory[];
  currentLang: 'tr' | 'en';
  likedIds: number[];
  onSelectArtwork: (art: Artwork) => void;
  onLikeArtwork: (id: number) => void;
  onBack: () => void;
  onLoadMoreFromMuseum?: (query?: string | LiveMuseumQuery, options?: { silent?: boolean }) => Promise<number> | void;
  isLoadingMoreMuseum?: boolean;
  initialSearchQuery?: string;
  liveCatalogTelemetry?: LiveCatalogTelemetry;
  totalCatalogCount?: number;
}

export const CategoriesPage: React.FC<CategoriesPageProps> = ({
  artworks,
  categories,
  currentLang,
  likedIds,
  onSelectArtwork,
  onLikeArtwork,
  onBack,
  onLoadMoreFromMuseum,
  isLoadingMoreMuseum = false,
  initialSearchQuery = '',
  liveCatalogTelemetry,
  totalCatalogCount,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedArtist, setSelectedArtist] = useState<string>('all');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [customHex, setCustomHex] = useState<string>('#204E8A');
  const [yearRange, setYearRange] = useState<[number, number]>([1400, 2026]);
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [selectedMuseum, setSelectedMuseum] = useState<string>('all');
  const [sourceScope, setSourceScope] = useState<'all' | 'nevaart' | 'local' | 'live'>('all');
  const [liveTargetSource, setLiveTargetSource] = useState<LiveMuseumSource>('all');
  const [sortBy, setSortBy] = useState<'color' | 'views' | 'likes' | 'year_asc' | 'year_desc' | 'title'>('color');
  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 24;

  const exclusiveCount = useMemo(
    () => artworks.filter((a) => isNevaArtExclusiveArtwork(a)).length,
    [artworks]
  );
  const liveCount = useMemo(
    () => artworks.filter((a) => a.sourceMuseum && a.sourceMuseum !== 'local' && a.sourceMuseum !== 'nevaart').length,
    [artworks]
  );
  const localCount = artworks.length - liveCount - exclusiveCount;
  const artworkYears = useMemo(() => artworks.map((a) => a.year).filter(Boolean), [artworks]);
  const rankedArtists = useMemo(() => buildRankedArtistLists(artworks), [artworks]);

  React.useEffect(() => {
    if (initialSearchQuery !== undefined) {
      setSearchQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedArtist, selectedColor, customHex, yearRange, selectedRegion, selectedMuseum, sourceScope, sortBy, searchQuery]);

  const colorCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const cf of COLOR_FAMILIES) {
      map[cf.id] = cf.id === 'all'
        ? artworks.length
        : artworks.filter((a) => computeArtworkColorDensity(a, cf.id) >= 8).length;
    }
    return map;
  }, [artworks]);

  const rankedArtworks = useMemo(() => {
    const q = searchQuery.trim();
    const list = artworks
      .map((art) => ({
        art,
        colorDensity: computeArtworkColorDensity(art, selectedColor, customHex),
        relevance: q ? scoreArtwork(art, q) : 0,
      }))
      .filter(({ art, colorDensity }) => {
        const isExclusiveArt = isNevaArtExclusiveArtwork(art);
        if (selectedCategory === 'favorites' && !likedIds.includes(art.id)) return false;
        if (selectedCategory === 'nevaart_exclusive') {
          if (!isExclusiveArt) return false;
        } else if (selectedCategory !== 'all' && selectedCategory !== 'favorites' && art.category !== selectedCategory) {
          return false;
        }

        if (selectedArtist !== 'all' && art.artist.trim() !== selectedArtist) return false;

        if (selectedColor !== 'all' && colorDensity < 8) return false;

        // Kaynak Filtresi (Tümü / NevaArt'a Özel / Seçki Arşivi / Canlı Müze API)
        const isLiveArt = Boolean(art.sourceMuseum && art.sourceMuseum !== 'local' && art.sourceMuseum !== 'nevaart');
        if (sourceScope === 'nevaart' && !isExclusiveArt) return false;
        if (sourceScope === 'local' && (isLiveArt || isExclusiveArt)) return false;
        if (sourceScope === 'live' && !isLiveArt) return false;

        // Zaman Cetveli Yıl Aralığı Filtresi (1400–2026)
        if (art.year < yearRange[0] || art.year > yearRange[1]) return false;

        // Bölge / Köken Filtresi
        if (selectedRegion !== 'all' && !matchesRegionFilter(art, selectedRegion)) return false;

        if (selectedMuseum !== 'all') {
          const v = `${art.exhibitionLocation.venue} ${art.exhibitionLocation.city}`.toLowerCase();
          if (selectedMuseum === 'nevaart' && !isExclusiveArt) return false;
          if (selectedMuseum === 'met' && art.sourceMuseum !== 'met' && !v.includes('met') && !v.includes('new york')) return false;
          if (selectedMuseum === 'cma' && art.sourceMuseum !== 'cma' && !v.includes('cleveland')) return false;
          if (selectedMuseum === 'louvre' && !v.includes('louvre')) return false;
          if (selectedMuseum === 'istanbul' && !v.includes('istanbul') && !v.includes('İstanbul') && !v.includes('pera') && !v.includes('topkap') && !v.includes('sabanc')) return false;
          if (selectedMuseum === 'prado' && !v.includes('prado')) return false;
          if (selectedMuseum === 'chicago' && art.sourceMuseum !== 'aic' && !v.includes('chicago')) return false;
          if (selectedMuseum === 'vam' && art.sourceMuseum !== 'vam' && !v.includes('victoria') && !v.includes('london')) return false;
        }

        if (q && !artworkMatchesQuery(art, q)) {
          return false;
        }
        return true;
      });

    list.sort((a, b) => {
      if (q && b.relevance !== a.relevance) {
        return b.relevance - a.relevance;
      }
      if (selectedColor !== 'all' && sortBy === 'color') {
        return b.colorDensity - a.colorDensity;
      }
      if (sortBy === 'views') return (b.art.views || 0) - (a.art.views || 0);
      if (sortBy === 'likes') return (b.art.likes || 0) - (a.art.likes || 0);
      if (sortBy === 'year_asc') return a.art.year - b.art.year;
      if (sortBy === 'year_desc') return b.art.year - a.art.year;
      if (sortBy === 'title') return a.art.title.localeCompare(b.art.title, 'tr');
      // Varsayılan düzende NevaArt'a Özel eserler ilk bakışta öne çıksın
      const aEx = isNevaArtExclusiveArtwork(a.art) ? 1 : 0;
      const bEx = isNevaArtExclusiveArtwork(b.art) ? 1 : 0;
      if (bEx !== aEx) return bEx - aEx;
      return b.colorDensity - a.colorDensity || a.art.id - b.art.id;
    });

    return list;
  }, [artworks, selectedCategory, selectedArtist, selectedColor, customHex, yearRange, selectedRegion, selectedMuseum, sourceScope, sortBy, searchQuery, likedIds]);

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedArtist !== 'all' ||
    selectedColor !== 'all' ||
    selectedRegion !== 'all' ||
    selectedMuseum !== 'all' ||
    sourceScope !== 'all' ||
    searchQuery.trim() !== '' ||
    yearRange[0] !== 1400 ||
    yearRange[1] !== 2026;

  const resetAllFilters = () => {
    setSelectedCategory('all');
    setSelectedArtist('all');
    setSelectedColor('all');
    setYearRange([1400, 2026]);
    setSelectedRegion('all');
    setSelectedMuseum('all');
    setSourceScope('all');
    setSearchQuery('');
  };

  const liveIndexedSize = liveCatalogTelemetry?.indexedTotal || LIVE_CATALOG_INDEX_SIZE;
  const fullCatalogTotal = totalCatalogCount || liveIndexedSize + localCount + exclusiveCount;
  const autoFetchedSigsRef = React.useRef<Set<string>>(new Set());

  // Arama, renk, tarih cetveli, sanatçı veya canlı müze seçildiğinde 500.000 canlı indeksten OTOMATİK akış yap
  React.useEffect(() => {
    if (!onLoadMoreFromMuseum) return;
    const hasSearch = searchQuery.trim().length >= 2;
    const hasArtist = selectedArtist !== 'all';
    const hasColor = selectedColor !== 'all';
    const hasCustomYears = yearRange[0] !== 1400 || yearRange[1] !== 2026;
    const museumToSource: Partial<Record<string, LiveMuseumSource>> = {
      chicago: 'aic',
      cma: 'cma',
      vam: 'vam',
      met: 'met',
    };
    const mappedSource: LiveMuseumSource = museumToSource[selectedMuseum] || liveTargetSource;
    const hasLiveMuseumPick = Boolean(museumToSource[selectedMuseum]) || sourceScope === 'live';

    if (!hasSearch && !hasArtist && !hasColor && !hasCustomYears && !hasLiveMuseumPick) return;

    const sig = JSON.stringify({
      q: searchQuery.trim().toLowerCase(),
      a: selectedArtist,
      c: selectedColor,
      h: selectedColor === 'custom' ? customHex : '',
      y: yearRange,
      s: mappedSource,
      sc: sourceScope,
    });
    if (autoFetchedSigsRef.current.has(sig)) return;

    const timer = setTimeout(() => {
      autoFetchedSigsRef.current.add(sig);
      onLoadMoreFromMuseum(
        {
          source: mappedSource,
          searchTerm: searchQuery.trim() || (hasArtist ? selectedArtist : undefined),
          yearRange,
          colorFamily: selectedColor,
          customHex,
        },
        { silent: true }
      );
    }, 650);

    return () => clearTimeout(timer);
  }, [
    searchQuery,
    selectedArtist,
    selectedColor,
    customHex,
    yearRange,
    selectedMuseum,
    liveTargetSource,
    sourceScope,
    onLoadMoreFromMuseum,
  ]);

  const triggerLiveMuseumFetch = () => {
    if (!onLoadMoreFromMuseum || isLoadingMoreMuseum) return;
    const effectiveSearch =
      searchQuery.trim() ||
      (selectedArtist !== 'all' ? selectedArtist : '');
    onLoadMoreFromMuseum({
      source: liveTargetSource,
      searchTerm: effectiveSearch || undefined,
      yearRange,
      colorFamily: selectedColor,
      customHex,
    });
  };

  const activeColorLabel =
    selectedColor === 'custom'
      ? customHex.toUpperCase()
      : COLOR_FAMILIES.find((c) => c.id === selectedColor)?.[currentLang === 'tr' ? 'nameTr' : 'nameEn'] || '';

  return (
    <div className="min-h-screen bg-[#FAFAFA] py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-stone-200 mb-8">
        <div>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-stone-600 hover:text-black mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{currentLang === 'tr' ? 'Ana Galeriye Dön' : 'Back to Gallery'}</span>
          </button>

          <div className="flex items-center gap-2 mb-2">
            <span className="w-5 h-px bg-amber-700" />
            <span className="text-[11px] uppercase tracking-[0.25em] text-amber-800 font-mono font-semibold">
              {currentLang === 'tr' ? 'GELİŞMİŞ KATEGORİ & RENK SPEKTRUMU KEŞFİ' : 'ADVANCED CATEGORY & COLOR EXPLORER'}
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-display font-extrabold uppercase text-black tracking-tight leading-tight">
            {currentLang === 'tr' ? (
              <>
                KATEGORİLER &amp; <span className="font-light text-stone-600">RENK YOĞUNLUĞU</span>
              </>
            ) : (
              <>
                CATEGORIES &amp; <span className="font-light text-stone-600">COLOR DENSITY</span>
              </>
            )}
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-2 max-w-2xl">
            {currentLang === 'tr'
              ? 'Bir disiplin, yüzyıl, müze veya renk seçin — seçtiğiniz rengin piksel yoğunluğu en yüksek olan başyapıtlar otomatik olarak en üstte sıralanır.'
              : 'Select a discipline, century, museum, or color — artworks with the highest pixel density of that color are automatically ranked first.'}
          </p>
        </div>

        <div className="text-xs font-mono text-stone-500 text-left sm:text-right">
          <div>
            <span className="text-black font-bold text-xl tabular-nums">
              {hasActiveFilters
                ? rankedArtworks.length.toLocaleString(currentLang === 'tr' ? 'tr-TR' : 'en-US')
                : fullCatalogTotal.toLocaleString(currentLang === 'tr' ? 'tr-TR' : 'en-US')}
            </span>{' '}
            {currentLang === 'tr'
              ? (hasActiveFilters ? 'eşleşen eser' : 'erişilebilir eser')
              : (hasActiveFilters ? 'matching works' : 'accessible works')}
          </div>
          <div className="text-[10px] text-emerald-700 mt-0.5">
            {currentLang === 'tr'
              ? `● ${liveIndexedSize.toLocaleString('tr-TR')} Canlı İndeks · ${artworks.length} Anlık Yüklü`
              : `● ${liveIndexedSize.toLocaleString('en-US')} Live Index · ${artworks.length} Loaded`}
          </div>
        </div>
      </div>

      {/* Detailed Visual Category Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5 sm:gap-3 mb-8">
        {categories.map((cat) => {
          const isExclusiveCat = cat.id === 'nevaart_exclusive';
          const sample = isExclusiveCat
            ? artworks.find((a) => isNevaArtExclusiveArtwork(a))
            : artworks.find((a) => a.category === cat.id);
          const count = isExclusiveCat
            ? exclusiveCount
            : artworks.filter((a) => a.category === cat.id).length;
          const isActive = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(isActive ? 'all' : cat.id)}
              className={`group text-left rounded-2xl overflow-hidden border transition-all cursor-pointer flex flex-col ${
                isExclusiveCat
                  ? isActive
                    ? 'border-[#E3C289] ring-2 ring-[#C59B5F] shadow-xl bg-[#161412] text-[#FAF6EE]'
                    : 'border-[#C59B5F]/75 hover:border-[#E3C289] bg-gradient-to-b from-[#1A1612] to-[#12100E] text-[#FAF6EE] shadow-md'
                  : isActive
                    ? 'border-black ring-2 ring-black shadow-lg bg-stone-900 text-white'
                    : 'border-stone-200 hover:border-stone-500 bg-white text-stone-900 shadow-xs'
              }`}
            >
              <div className={`h-16 sm:h-24 w-full overflow-hidden relative ${isExclusiveCat ? 'bg-gradient-to-br from-[#2B2216] via-[#1C1712] to-[#110F0D]' : 'bg-stone-200'}`}>
                {sample ? (
                  <img
                    src={sample.imageUrl}
                    alt={cat.nameTr}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : isExclusiveCat ? (
                  <div className="w-full h-full flex flex-col items-center justify-center text-[#E3C289]/90 gap-1">
                    <Sparkles className="w-5 h-5" />
                    <span className="text-[9px] font-mono uppercase tracking-[0.2em]">NEVAART</span>
                  </div>
                ) : null}
                <span className={`absolute top-1.5 right-1.5 sm:top-2 sm:right-2 text-[9px] sm:text-[10px] font-mono px-1.5 sm:px-2 py-0.5 rounded-full ${
                  isExclusiveCat ? 'bg-[#C59B5F] text-[#111113] font-bold' : 'bg-black/80 text-white'
                }`}>
                  {count} {currentLang === 'tr' ? 'Eser' : 'Works'}
                </span>
              </div>
              <div className="p-2.5 sm:p-3">
                <h3 className={`font-display font-bold text-xs uppercase tracking-wide leading-snug ${isExclusiveCat ? 'text-[#E3C289]' : ''}`}>
                  {isExclusiveCat ? `✦ ${currentLang === 'tr' ? cat.nameTr : cat.nameEn}` : (currentLang === 'tr' ? cat.nameTr : cat.nameEn)}
                </h3>
                <p className={`text-[11px] mt-1 line-clamp-2 ${isExclusiveCat ? 'text-stone-300' : isActive ? 'text-stone-300' : 'text-stone-500'}`}>
                  {currentLang === 'tr' ? cat.descriptionTr : cat.descriptionEn}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Unified, Compact Filter Studio */}
      <div className="bg-white border border-stone-200/90 rounded-3xl p-4 sm:p-5 mb-6 shadow-xs space-y-4">
        {/* Row 1: Search + Live Match Badge + One-Click Reset */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#111113] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                currentLang === 'tr'
                  ? `${fullCatalogTotal.toLocaleString('tr-TR')} eserde canlı ara: eser, sanatçı, teknik, yıl...`
                  : `Search ${fullCatalogTotal.toLocaleString('en-US')} works live: title, artist, medium, year...`
              }
              className="w-full pl-11 pr-24 py-3 bg-[#FAF8F5] focus:bg-white border border-stone-300 focus:border-[#111113] rounded-2xl text-xs sm:text-sm font-medium text-stone-900 placeholder:text-stone-500 outline-none transition-all"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              <span className="px-2.5 py-1 rounded-full bg-[#111113] text-[#E3C289] text-[10px] font-mono font-bold tabular-nums">
                {rankedArtworks.length} / {artworks.length}
              </span>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={currentLang === 'tr' ? 'Aramayı temizle' : 'Clear search'}
                  className="p-1 text-stone-500 hover:text-black rounded-full hover:bg-stone-200/70 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-3.5 py-2.5 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{currentLang === 'tr' ? 'Temizle' : 'Reset'}</span>
            </button>
          )}
        </div>

        {/* Row 2: 4-Column Compact Select Controls (Artist with Famous Masters on Top · Region · Museum · Sort) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Artist Filter (Most Famous Masters First) */}
          <div className="flex items-center gap-2 bg-[#FAF8F5] hover:bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5">
            <UserIcon className="w-3.5 h-3.5 text-[#9A7137] shrink-0" />
            <select
              value={selectedArtist}
              onChange={(e) => setSelectedArtist(e.target.value)}
              aria-label={currentLang === 'tr' ? 'Sanatçıya göre filtrele' : 'Filter by artist'}
              className="bg-transparent text-xs text-stone-800 font-medium outline-none w-full cursor-pointer"
            >
              <option value="all">
                {currentLang === 'tr'
                  ? `Tüm Sanatçılar (${rankedArtists.famous.length + rankedArtists.others.length})`
                  : `All Artists (${rankedArtists.famous.length + rankedArtists.others.length})`}
              </option>
              <optgroup label={currentLang === 'tr' ? '★ En Meşhur Sanatçılar' : '★ Most Famous Masters'}>
                {rankedArtists.famous.map((a) => (
                  <option key={a.name} value={a.name}>
                    ★ {a.name} ({a.count})
                  </option>
                ))}
              </optgroup>
              <optgroup label={currentLang === 'tr' ? 'Diğer Sanatçılar (A–Z)' : 'All Other Artists (A–Z)'}>
                {rankedArtists.others.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name} ({a.count})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Region / Origin Filter */}
          <div className="flex items-center gap-2 bg-[#FAF8F5] hover:bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5">
            <Globe className="w-3.5 h-3.5 text-stone-500 shrink-0" />
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              aria-label={currentLang === 'tr' ? 'Bölgeye göre filtrele' : 'Filter by region'}
              className="bg-transparent text-xs text-stone-800 font-medium outline-none w-full cursor-pointer"
            >
              {REGION_FILTERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.flag} {currentLang === 'tr' ? r.labelTr : r.labelEn}
                </option>
              ))}
            </select>
          </div>

          {/* Museum Filter */}
          <div className="flex items-center gap-2 bg-[#FAF8F5] hover:bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5">
            <Landmark className="w-3.5 h-3.5 text-stone-500 shrink-0" />
            <select
              value={selectedMuseum}
              onChange={(e) => setSelectedMuseum(e.target.value)}
              aria-label={currentLang === 'tr' ? 'Müzeye göre filtrele' : 'Filter by museum'}
              className="bg-transparent text-xs text-stone-800 font-medium outline-none w-full cursor-pointer"
            >
              <option value="all">{currentLang === 'tr' ? 'Tüm Müzeler & Koleksiyonlar' : 'All Museums & Collections'}</option>
              <option value="nevaart">{currentLang === 'tr' ? "✦ NevaArt'a Özel (Bağımsız Yayınlar)" : '✦ NevaArt Exclusive (Original Works)'}</option>
              <option value="istanbul">{currentLang === 'tr' ? 'İstanbul Müzeleri (Pera, Topkapı, İRHM, SSM)' : 'Istanbul Museums'}</option>
              <option value="met">The Metropolitan Museum of Art (NY)</option>
              <option value="cma">The Cleveland Museum of Art (Ohio)</option>
              <option value="chicago">Art Institute of Chicago</option>
              <option value="vam">Victoria &amp; Albert Museum (London)</option>
              <option value="louvre">Musée du Louvre (Paris)</option>
              <option value="prado">Museo del Prado (Madrid)</option>
            </select>
          </div>

          {/* Sort Filter */}
          <div className="flex items-center gap-2 bg-[#FAF8F5] hover:bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-stone-500 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label={currentLang === 'tr' ? 'Sıralama ölçütü' : 'Sort order'}
              className="bg-transparent text-xs text-stone-800 font-medium outline-none w-full cursor-pointer"
            >
              <option value="color">{currentLang === 'tr' ? 'Sırala: Renk Yoğunluğu' : 'Sort: Color Intensity'}</option>
              <option value="views">{currentLang === 'tr' ? 'En Çok İzlenen (Görüntülenme)' : 'Most Viewed'}</option>
              <option value="likes">{currentLang === 'tr' ? 'En Çok Beğenilen' : 'Most Liked'}</option>
              <option value="year_desc">{currentLang === 'tr' ? 'Kronolojik (En Yeni · 2026)' : 'Year (Newest First)'}</option>
              <option value="year_asc">{currentLang === 'tr' ? 'Kronolojik (Eskiden Yeniye)' : 'Year (Oldest First)'}</option>
              <option value="title">{currentLang === 'tr' ? 'Alfabetik (A–Z)' : 'Alphabetical (A–Z)'}</option>
            </select>
          </div>
        </div>

        {/* Row 3: Quick Famous Masters Strip (Top 12 Most Famous) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-stone-500 shrink-0 mr-1">
            <Star className="w-3 h-3 text-[#C59B5F]" />
            <span>{currentLang === 'tr' ? 'Ünlü Ustalar:' : 'Masters:'}</span>
          </span>
          {rankedArtists.famous.slice(0, 12).map((artist) => {
            const isSel = selectedArtist === artist.name;
            return (
              <button
                key={artist.name}
                type="button"
                onClick={() => setSelectedArtist(isSel ? 'all' : artist.name)}
                className={`text-[11px] px-2.5 py-1 rounded-full whitespace-nowrap transition-all cursor-pointer border ${
                  isSel
                    ? 'bg-[#111113] text-white border-[#111113] font-semibold shadow-2xs'
                    : 'bg-[#FAF8F5] hover:bg-stone-100 text-stone-700 border-stone-200'
                }`}
              >
                {artist.name}
              </button>
            );
          })}
        </div>

        {/* Row 4: Refined Artist's Color Palette Surface with Custom HEX & Paste */}
        <ColorPaletteFilter
          selectedColor={selectedColor}
          onSelectColor={(id) => {
            setSelectedColor(id);
            if (id !== 'all') setSortBy('color');
          }}
          customHex={customHex}
          onChangeCustomHex={(hex) => {
            setCustomHex(hex);
            setSortBy('color');
          }}
          colorCounts={colorCounts}
          currentLang={currentLang}
        />

        {/* Row 5: Live Museum API Control Bar (Source Filter + Synced Live Fetch with Timeline/Color/Search) */}
        {onLoadMoreFromMuseum && (
          <div className="pt-3 border-t border-stone-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Source Scope Switcher */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-stone-500 mr-1">
                <Radio className="w-3.5 h-3.5 text-emerald-600" />
                <span>{currentLang === 'tr' ? 'Kaynak:' : 'Source:'}</span>
              </span>
              {[
                { id: 'all' as const, label: currentLang === 'tr' ? `Tümü (${fullCatalogTotal.toLocaleString('tr-TR')})` : `All (${fullCatalogTotal.toLocaleString('en-US')})`, exclusive: false },
                { id: 'nevaart' as const, label: currentLang === 'tr' ? `✦ NevaArt'a Özel (${exclusiveCount})` : `✦ NevaArt Exclusive (${exclusiveCount})`, exclusive: true },
                { id: 'local' as const, label: currentLang === 'tr' ? `Arşiv (${localCount})` : `Archive (${localCount})`, exclusive: false },
                { id: 'live' as const, label: currentLang === 'tr' ? `Canlı İndeks (${liveIndexedSize.toLocaleString('tr-TR')} · ${liveCount} yüklü)` : `Live Index (${liveIndexedSize.toLocaleString('en-US')} · ${liveCount} live)`, exclusive: false },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSourceScope(opt.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-all cursor-pointer border ${
                    opt.exclusive
                      ? sourceScope === opt.id
                        ? 'bg-[#161412] text-[#E3C289] border-[#C59B5F] font-semibold shadow-sm'
                        : 'bg-[#FAF5EB] hover:bg-[#F3E8D2] text-[#7A541C] border-[#D8BC8E]'
                      : sourceScope === opt.id
                        ? 'bg-[#111113] text-white border-[#111113] shadow-2xs'
                        : 'bg-[#FAF8F5] hover:bg-stone-100 text-stone-700 border-stone-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Automatic Live Streaming Status + Source Selector */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[10px] font-mono">
                {isLoadingMoreMuseum ? (
                  <Loader2 className="w-3 h-3 animate-spin text-emerald-700" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                )}
                <span>
                  {isLoadingMoreMuseum
                    ? (currentLang === 'tr' ? '500.000 İndeksten Otomatik Akış...' : 'Auto-Streaming from 500k Index...')
                    : (currentLang === 'tr' ? 'Otomatik Canlı Akış Aktif' : 'Auto Live Stream Active')}
                </span>
              </span>

              <select
                value={liveTargetSource}
                onChange={(e) => setLiveTargetSource(e.target.value as LiveMuseumSource)}
                aria-label={currentLang === 'tr' ? 'Canlı müze API seç' : 'Select live museum API'}
                className="bg-[#FAF8F5] border border-stone-200 rounded-full px-3 py-1.5 text-[11px] font-medium text-stone-800 outline-none cursor-pointer"
              >
                <option value="all">
                  {currentLang === 'tr' ? '4 Canlı Müze (Chicago · Cleveland · V&A · Met)' : '4 Live Museums (AIC · CMA · V&A · Met)'}
                </option>
                <option value="aic">Art Institute of Chicago (62.285)</option>
                <option value="cma">Cleveland Museum of Art (41.902)</option>
                <option value="vam">Victoria &amp; Albert Museum (255.045)</option>
                <option value="met">The Metropolitan Museum of Art (140.768)</option>
              </select>

              <button
                type="button"
                onClick={triggerLiveMuseumFetch}
                disabled={isLoadingMoreMuseum}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black text-white hover:bg-stone-800 disabled:opacity-50 text-[11px] font-semibold transition-all cursor-pointer shadow-xs"
              >
                {isLoadingMoreMuseum ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Globe className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span>
                  {isLoadingMoreMuseum
                    ? (currentLang === 'tr' ? 'Eser Çekiliyor...' : 'Fetching...')
                    : (currentLang === 'tr' ? "Canlı API'den Eser Çek" : 'Fetch from Live API')}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Timeline Ruler (Zaman Cetveli: 1400 - 2026) */}
      <div className="mb-8">
        <TimelineRuler
          minYear={1400}
          maxYear={2026}
          selectedRange={yearRange}
          onChange={setYearRange}
          currentLang={currentLang}
          artworkYears={artworkYears}
          filteredCount={rankedArtworks.length}
        />
      </div>

      {/* Results Grid */}
      {rankedArtworks.length === 0 ? (
        <div className="py-16 px-6 text-center bg-white border border-dashed border-stone-300 rounded-2xl">
          <p className="font-serif text-xl text-stone-700">
            {currentLang === 'tr' ? 'Bu filtre kombinasyonunda eser bulunamadı.' : 'No artworks match these filters.'}
          </p>
          <p className="text-xs text-stone-500 mt-1.5 max-w-md mx-auto">
            {currentLang === 'tr'
              ? 'Dilerseniz mevcut arama, renk ve zaman cetveli kriterlerinizle doğrudan uluslararası canlı müze API’lerinden yeni eser çekebilirsiniz.'
              : 'You can fetch matching open-access works directly from live international museum APIs using your active filters.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {onLoadMoreFromMuseum && (
              <button
                type="button"
                disabled={isLoadingMoreMuseum}
                onClick={triggerLiveMuseumFetch}
                className="px-5 py-2.5 bg-[#111113] hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-semibold rounded-full cursor-pointer transition-colors inline-flex items-center gap-1.5"
              >
                {isLoadingMoreMuseum ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E3C289]" />
                ) : (
                  <Radio className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>
                  {currentLang === 'tr'
                    ? 'Bu Kriterlerle Canlı Müze API’den Çek'
                    : 'Fetch Live Museum Works for Filters'}
                </span>
              </button>
            )}
            <button
              onClick={resetAllFilters}
              className="px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-900 text-xs font-medium rounded-full cursor-pointer transition-colors"
            >
              {currentLang === 'tr' ? 'Tüm Filtreleri Sıfırla' : 'Reset All Filters'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {rankedArtworks
            .slice((currentPage - 1) * pageSize, currentPage * pageSize)
            .map(({ art, colorDensity }, localIdx) => {
              const rankIdx = (currentPage - 1) * pageSize + localIdx;
              const isExclusive = isNevaArtExclusiveArtwork(art);
              const liveBadgeLabel =
                art.sourceMuseum === 'aic'
                  ? 'AIC · Live'
                  : art.sourceMuseum === 'cma'
                    ? 'CMA · Live'
                    : art.sourceMuseum === 'vam'
                      ? 'V&A · Live'
                      : art.sourceMuseum === 'met'
                        ? 'THE MET · Live'
                        : null;
              return (
            <article
              key={art.id}
              onClick={() => onSelectArtwork(art)}
              className={`group rounded-2xl overflow-hidden flex flex-col cursor-pointer transition-all duration-300 hover:shadow-xl hover:-translate-y-1 ${
                isExclusive
                  ? 'bg-gradient-to-b from-[#171411] via-[#1C1814] to-[#12100E] border-2 border-[#C59B5F]/85 hover:border-[#E3C289] ring-1 ring-[#C59B5F]/25 text-[#FAF6EE] shadow-lg'
                  : 'bg-white border border-stone-200 hover:border-black'
              }`}
            >
              <div className={`aspect-4/3 w-full relative overflow-hidden border-b ${isExclusive ? 'bg-[#1F1A15] border-[#C59B5F]/30' : 'bg-[#F4EFEB] border-stone-100'}`}>
                <img
                  src={art.imageUrl}
                  alt={art.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.src.includes('museum-1.jpg')) {
                      target.src = '/artworks/museum-1.jpg';
                    }
                  }}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />

                {/* Color Intensity Rank Badge OR NevaArt Exclusive Badge OR Live API Badge */}
                {selectedColor !== 'all' ? (
                  <span className="absolute top-3 left-3 bg-black/90 text-white text-[10px] font-mono px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-md">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/40"
                      style={{
                        backgroundColor:
                          selectedColor === 'custom'
                            ? customHex
                            : COLOR_FAMILIES.find((c) => c.id === selectedColor)?.dot,
                      }}
                    />
                    <span>
                      #{rankIdx + 1} · %{colorDensity} {activeColorLabel}
                    </span>
                  </span>
                ) : isExclusive ? (
                  <span className="absolute top-3 left-3 bg-[#C59B5F] text-[#111113] text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                    <span>✦</span>
                    <span>{currentLang === 'tr' ? "NevaArt'a Özel" : 'NevaArt Exclusive'}</span>
                  </span>
                ) : liveBadgeLabel ? (
                  <span className="absolute top-3 left-3 bg-black/80 backdrop-blur-xs text-white text-[9px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>{liveBadgeLabel}</span>
                  </span>
                ) : null}

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onLikeArtwork(art.id);
                  }}
                  className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-xs cursor-pointer ${
                    likedIds.includes(art.id)
                      ? 'bg-red-50 text-red-600 border border-red-200'
                      : isExclusive
                        ? 'bg-[#161412]/90 text-[#E3C289] border border-[#C59B5F]/50 hover:text-red-400'
                        : 'bg-white/90 text-stone-700 hover:text-red-600'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${likedIds.includes(art.id) ? 'fill-red-600 text-red-600' : ''}`} />
                </button>

                {/* Real 5-Color Bar */}
                <div className="absolute bottom-0 left-0 right-0 h-1.5 flex">
                  {art.colorPalette.slice(0, 5).map((c, i) => (
                    <div key={i} style={{ backgroundColor: c.hex, width: `${c.percentage}%` }} className="h-full" />
                  ))}
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                    <span className={`text-[10px] font-mono uppercase tracking-wider ${isExclusive ? 'text-[#E3C289]' : 'text-stone-400'}`}>
                      {art.accessionNumber} · {art.year}
                    </span>
                    {(() => {
                      const origin = getArtworkOrigin(art, currentLang);
                      return (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            isExclusive
                              ? 'bg-[#2A2218] border-[#C59B5F]/50 text-[#F1D5A5]'
                              : 'bg-stone-100 border-stone-200/80 text-stone-700'
                          }`}
                        >
                          <span>{origin.flag}</span>
                          <span className="truncate max-w-[130px]">{origin.text}</span>
                        </span>
                      );
                    })()}
                  </div>
                  <h3 className={`font-serif text-lg font-bold leading-snug ${isExclusive ? 'text-[#FFFDF8] group-hover:text-[#E3C289]' : 'text-stone-900 group-hover:text-amber-900'}`}>
                    {getLocalizedArtwork(art, currentLang).title}
                  </h3>
                  <p className={`text-xs font-medium mt-0.5 ${isExclusive ? 'text-stone-300' : 'text-stone-600'}`}>{art.artist}</p>
                </div>

                <div className={`mt-4 pt-3 border-t flex items-center justify-between gap-2 text-xs ${isExclusive ? 'border-[#C59B5F]/25' : 'border-stone-100'}`}>
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-1">
                      {art.colorPalette.slice(0, 5).map((c, i) => (
                        <span
                          key={i}
                          title={`${c.name} (${c.hex}) · %${c.percentage}`}
                          className={`w-3.5 h-3.5 rounded-full inline-block border ${isExclusive ? 'border-white/25' : 'border-black/15'}`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                    <span className={`inline-flex items-center gap-2 text-[10px] font-mono ${isExclusive ? 'text-stone-400' : 'text-stone-400'}`}>
                      <span className="inline-flex items-center gap-0.5">
                        <Eye className="w-3 h-3" />
                        {(art.views || 0).toLocaleString(currentLang === 'tr' ? 'tr-TR' : 'en-US')}
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <Heart className="w-2.5 h-2.5" />
                        {art.likes || 0}
                      </span>
                    </span>
                  </div>
                  <span className={`font-semibold flex items-center gap-1 shrink-0 ${isExclusive ? 'text-[#E3C289]' : 'text-black'}`}>
                    <span>{currentLang === 'tr' ? 'İncele' : 'Inspect'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </article>
              );
            })}
        </div>
      )}

      {/* Clean Museum Pagination (24 artworks per page across all 200+ works) */}
      {rankedArtworks.length > pageSize && (
        <div className="mt-12 flex flex-wrap items-center justify-center gap-2">
          <button
            disabled={currentPage === 1}
            onClick={() => {
              setCurrentPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 320, behavior: 'smooth' });
            }}
            className="px-4 py-2 text-xs font-medium bg-white border border-stone-200 hover:border-black disabled:opacity-40 rounded-md cursor-pointer"
          >
            ← {currentLang === 'tr' ? 'Önceki' : 'Prev'}
          </button>

          {Array.from({ length: Math.ceil(rankedArtworks.length / pageSize) }, (_, i) => i + 1).map((pageNum) => (
            <button
              key={pageNum}
              onClick={() => {
                setCurrentPage(pageNum);
                window.scrollTo({ top: 320, behavior: 'smooth' });
              }}
              className={`w-9 h-9 text-xs font-mono font-semibold rounded-md transition-colors cursor-pointer ${
                currentPage === pageNum
                  ? 'bg-[#111113] text-white'
                  : 'bg-white border border-stone-200 text-stone-700 hover:border-black'
              }`}
            >
              {pageNum}
            </button>
          ))}

          <button
            disabled={currentPage >= Math.ceil(rankedArtworks.length / pageSize) && isLoadingMoreMuseum}
            onClick={() => {
              const totalPages = Math.ceil(rankedArtworks.length / pageSize);
              if (currentPage >= totalPages - 1 && onLoadMoreFromMuseum && !isLoadingMoreMuseum) {
                onLoadMoreFromMuseum(
                  {
                    source: liveTargetSource,
                    searchTerm: searchQuery.trim() || (selectedArtist !== 'all' ? selectedArtist : undefined),
                    yearRange,
                    colorFamily: selectedColor,
                    customHex,
                  },
                  { silent: true }
                );
              }
              setCurrentPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 320, behavior: 'smooth' });
            }}
            className="px-4 py-2 text-xs font-medium bg-white border border-stone-200 hover:border-black disabled:opacity-40 rounded-md cursor-pointer"
          >
            {currentLang === 'tr' ? 'Sonraki (Canlı Akış)' : 'Next (Live Stream)'} →
          </button>
        </div>
      )}
    </div>
  );
};
