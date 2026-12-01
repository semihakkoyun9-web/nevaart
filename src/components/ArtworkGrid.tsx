import React, { useState, useMemo } from 'react';
import { Artwork, ArtworkCategory } from '../types';
import { translations } from '../data/i18n';
import { COLOR_FAMILIES as SHARED_COLOR_FAMILIES, computeArtworkColorDensity } from '../utils/colorSearch';
import { artworkMatchesQuery, scoreArtwork } from '../utils/artworkSearch';
import { getArtworkOrigin, isNevaArtExclusiveArtwork } from '../utils/artworkOrigin';
import { getLocalizedArtwork } from '../utils/artworkLocalization';
import { buildRankedArtistLists } from '../utils/artistRanking';
import { ColorPaletteFilter } from './ColorPaletteFilter';
import { LiveMuseumQuery, LiveCatalogTelemetry, LIVE_CATALOG_INDEX_SIZE } from '../services/liveMuseumApi';
import { Search, Heart, ArrowUpRight, Award, X, User as UserIcon, Radio, Loader2, Eye, SlidersHorizontal } from 'lucide-react';

interface ArtworkGridProps {
  artworks: Artwork[];
  categories: ArtworkCategory[];
  currentLang: 'tr' | 'en';
  onSelectArtwork: (artwork: Artwork) => void;
  onLikeArtwork: (id: number) => void;
  likedIds?: number[];
  showOnlyFavorites?: boolean;
  onResetFavoriteFilter?: () => void;
  onLoadMoreFromMuseum?: (query?: string | LiveMuseumQuery, options?: { silent?: boolean }) => Promise<number> | void;
  isLoadingMoreMuseum?: boolean;
  hideHeader?: boolean;
  maxInitialItems?: number;
  totalCatalogCount?: number;
  liveCatalogTelemetry?: LiveCatalogTelemetry;
}

export const ArtworkGrid: React.FC<ArtworkGridProps> = ({
  artworks,
  categories,
  currentLang,
  onSelectArtwork,
  onLikeArtwork,
  likedIds = [],
  showOnlyFavorites = false,
  onResetFavoriteFilter,
  onLoadMoreFromMuseum,
  isLoadingMoreMuseum = false,
  hideHeader = false,
  maxInitialItems,
  totalCatalogCount,
  liveCatalogTelemetry,
}) => {
  const t = translations[currentLang];
  const [selectedCategory, setSelectedCategory] = useState<string>(showOnlyFavorites ? 'favorites' : 'all');
  const [selectedArtist, setSelectedArtist] = useState<string>('all');
  const [selectedColorFamily, setSelectedColorFamily] = useState<string>('all');
  const [customHex, setCustomHex] = useState<string>('#204E8A');
  const [sortBy, setSortBy] = useState<'default' | 'views' | 'likes' | 'year_desc'>('default');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const rankedArtists = useMemo(() => buildRankedArtistLists(artworks), [artworks]);

  const autoFetchedHomeRef = React.useRef<Set<string>>(new Set());
  const liveIndexedSize = liveCatalogTelemetry?.indexedTotal || LIVE_CATALOG_INDEX_SIZE;
  const displayCatalogTotal = (totalCatalogCount || liveIndexedSize + artworks.length).toLocaleString(
    currentLang === 'tr' ? 'tr-TR' : 'en-US'
  );

  // Ana vitrinde arama veya renk seçildiğinde 500.000 canlı indeksten otomatik akış yap
  React.useEffect(() => {
    if (!onLoadMoreFromMuseum) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3 && selectedColorFamily === 'all') return;
    const sig = `${trimmed.toLowerCase()}|${selectedColorFamily}|${selectedColorFamily === 'custom' ? customHex : ''}`;
    if (autoFetchedHomeRef.current.has(sig)) return;

    const timer = setTimeout(() => {
      autoFetchedHomeRef.current.add(sig);
      onLoadMoreFromMuseum(
        {
          source: 'all',
          searchTerm: trimmed || undefined,
          colorFamily: selectedColorFamily,
          customHex,
        },
        { silent: true }
      );
    }, 600);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedColorFamily, customHex, onLoadMoreFromMuseum]);

  React.useEffect(() => {
    if (showOnlyFavorites) {
      setSelectedCategory('favorites');
    }
  }, [showOnlyFavorites]);

  const categoryLabels: Record<string, { tr: string; en: string }> = {
    nevaart_exclusive: { tr: "✦ NEVAART'A ÖZEL", en: '✦ NEVAART EXCLUSIVE' },
    turkish_ottoman: { tr: 'ANADOLU & KLASİK', en: 'ANATOLIAN & CLASSICAL' },
    renaissance: { tr: 'RÖNESANS & KLASİK', en: 'RENAISSANCE & CLASSIC' },
    digital: { tr: 'RENK TEORİSİ', en: 'COLOR THEORY' },
    street: { tr: 'PORTRE & YAŞAM', en: 'PORTRAIT & LIFE' },
    illustration: { tr: 'EMPRESYONİZM & UKİYO-E', en: 'IMPRESSIONISM & UKIYO-E' },
    architecture: { tr: 'PEYZAJ & MEKÂN', en: 'LANDSCAPE & SPACE' },
    concept: { tr: 'TARİH & MİTOLOJİ', en: 'HISTORY & MYTHOLOGY' },
  };

  const filteredArtworks = useMemo(() => {
    const q = searchQuery.trim();
    const matched = artworks
      .map((art) => ({
        art,
        density: computeArtworkColorDensity(art, selectedColorFamily, customHex),
        relevance: q ? scoreArtwork(art, q) : 0,
      }))
      .filter(({ art, density }) => {
        let matchesCategory = false;
        if (selectedCategory === 'favorites') {
          matchesCategory = likedIds.includes(art.id);
        } else if (selectedCategory === 'all') {
          matchesCategory = true;
        } else if (selectedCategory === 'nevaart_exclusive') {
          matchesCategory = isNevaArtExclusiveArtwork(art);
        } else {
          matchesCategory = art.category === selectedCategory;
        }

        const matchesArtist = selectedArtist === 'all' || art.artist.trim() === selectedArtist;
        const matchesColor = selectedColorFamily === 'all' || density >= 8;
        const matchesSearch = !q || artworkMatchesQuery(art, q);

        return matchesCategory && matchesArtist && matchesColor && matchesSearch;
      });

    if (q) {
      matched.sort((a, b) => b.relevance - a.relevance);
    } else if (sortBy === 'views') {
      matched.sort((a, b) => (b.art.views || 0) - (a.art.views || 0));
    } else if (sortBy === 'likes') {
      matched.sort((a, b) => (b.art.likes || 0) - (a.art.likes || 0));
    } else if (sortBy === 'year_desc') {
      matched.sort((a, b) => b.art.year - a.art.year);
    } else if (selectedColorFamily !== 'all') {
      matched.sort((a, b) => b.density - a.density);
    } else {
      // Varsayılan görünümde NevaArt'a Özel yayınlar ilk bakışta vitrinin başında görünsün
      matched.sort((a, b) => {
        const aEx = isNevaArtExclusiveArtwork(a.art) ? 1 : 0;
        const bEx = isNevaArtExclusiveArtwork(b.art) ? 1 : 0;
        return bEx - aEx;
      });
    }
    return matched.map((m) => m.art);
  }, [artworks, selectedCategory, selectedArtist, selectedColorFamily, customHex, sortBy, searchQuery, likedIds]);

  const isUnfiltered =
    !searchQuery.trim() &&
    selectedCategory === 'all' &&
    selectedArtist === 'all' &&
    selectedColorFamily === 'all' &&
    sortBy === 'default';
  const displayedArtworks =
    maxInitialItems && isUnfiltered
      ? filteredArtworks.slice(0, maxInitialItems)
      : filteredArtworks;

  return (
    <section id="katalog" className={hideHeader ? '' : 'py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto'}>
      {/* Section Header */}
      {!hideHeader && (
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 pb-6 border-b border-stone-200">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <span className="w-5 h-px bg-stone-400" />
              <span className="text-[11px] uppercase tracking-[0.25em] text-stone-500 font-mono font-semibold">
                {currentLang === 'tr' ? 'YENİ — KOLEKSİYON' : 'NEW — ARTWORKS'}
              </span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-display font-extrabold uppercase text-black tracking-tight leading-tight">
              {currentLang === 'tr' ? (
                <>
                  ÇAĞDAŞ SANATÇILAR <br />
                  <span className="font-light text-stone-700">MODERN GALERİ</span>
                </>
              ) : (
                <>
                  DRAMATIC ARTIST <br />
                  <span className="font-light text-stone-700">MODERN GALLERY</span>
                </>
              )}
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 mt-2 max-w-xl">
              {currentLang === 'tr'
                ? 'Küratör onaylı başyapıtlar, bağımsız sanatçı çizimleri ve derin renk teorisi analitiği.'
                : 'Curator-approved masterpieces, independent artist submissions, and deep chromatic spectrum analytics.'}
            </p>
          </div>

          <div className="text-xs text-stone-500 font-mono self-start md:self-auto">
            <span className="text-black font-bold text-sm">{filteredArtworks.length}</span> {currentLang === 'tr' ? 'eser sergileniyor' : 'artworks displayed'}
          </div>
        </div>
      )}

      {/* Clean, Compact Filter Console */}
      <div className="bg-white border border-stone-200/90 rounded-3xl p-4 sm:p-5 mb-10 shadow-xs space-y-3.5">
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
          {/* Discipline Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              onClick={() => {
                setSelectedCategory('all');
                onResetFavoriteFilter?.();
              }}
              className={`px-3.5 py-2 text-xs font-medium rounded-full transition-all cursor-pointer whitespace-nowrap border ${selectedCategory === 'all'
                ? 'bg-black text-white border-black shadow-xs font-semibold'
                : 'bg-[#FAF8F5] text-stone-700 border-stone-200 hover:border-black hover:text-black'
                }`}
            >
              {t.allCategories}
            </button>

            {categories.map((cat) => {
              const isExclusiveCat = cat.id === 'nevaart_exclusive';
              const isActive = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-full transition-all cursor-pointer whitespace-nowrap border ${
                    isExclusiveCat
                      ? isActive
                        ? 'bg-[#161412] text-[#E3C289] border-[#C59B5F] shadow-sm font-semibold'
                        : 'bg-[#FAF5EB] text-[#7A541C] border-[#D8BC8E] hover:bg-[#161412] hover:text-[#E3C289] hover:border-[#C59B5F] font-semibold'
                      : isActive
                        ? 'bg-black text-white border-black shadow-xs font-semibold'
                        : 'bg-[#FAF8F5] text-stone-700 border-stone-200 hover:border-black hover:text-black'
                  }`}
                >
                  {isExclusiveCat ? `✦ ${currentLang === 'tr' ? cat.nameTr : cat.nameEn}` : (currentLang === 'tr' ? cat.nameTr : cat.nameEn)}
                </button>
              );
            })}
          </div>

          {/* Paired Artist Selector + Sort + Search Input */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 bg-[#FAF8F5] border border-stone-200 rounded-full px-3 py-2 sm:w-[155px]">
              <SlidersHorizontal className="w-3.5 h-3.5 text-stone-500 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label={currentLang === 'tr' ? 'Sırala' : 'Sort'}
                className="bg-transparent text-xs font-medium text-stone-800 outline-none w-full cursor-pointer"
              >
                <option value="default">{currentLang === 'tr' ? 'Öne Çıkanlar' : 'Featured'}</option>
                <option value="views">{currentLang === 'tr' ? 'En Çok İzlenen' : 'Most Viewed'}</option>
                <option value="likes">{currentLang === 'tr' ? 'En Çok Beğenilen' : 'Most Liked'}</option>
                <option value="year_desc">{currentLang === 'tr' ? 'En Yeni (2026)' : 'Newest (2026)'}</option>
              </select>
            </div>
            <div className="flex items-center gap-2 bg-[#FAF8F5] border border-stone-200 rounded-full px-3.5 py-2 sm:w-[215px]">
              <UserIcon className="w-3.5 h-3.5 text-[#9A7137] shrink-0" />
              <select
                value={selectedArtist}
                onChange={(e) => setSelectedArtist(e.target.value)}
                aria-label={currentLang === 'tr' ? 'Sanatçı seç' : 'Select artist'}
                className="bg-transparent text-xs font-medium text-stone-800 outline-none w-full cursor-pointer"
              >
                <option value="all">{currentLang === 'tr' ? 'Tüm Sanatçılar' : 'All Artists'}</option>
                <optgroup label={currentLang === 'tr' ? '★ En Meşhur Sanatçılar' : '★ Most Famous Masters'}>
                  {rankedArtists.famous.map((a) => (
                    <option key={a.name} value={a.name}>
                      ★ {a.name} ({a.count})
                    </option>
                  ))}
                </optgroup>
                <optgroup label={currentLang === 'tr' ? 'Diğer Sanatçılar (A–Z)' : 'All Other Artists'}>
                  {rankedArtists.others.map((a) => (
                    <option key={a.name} value={a.name}>
                      {a.name} ({a.count})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="relative sm:w-[260px]">
              <Search className="w-4 h-4 text-[#111113] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  currentLang === 'tr'
                    ? `${artworks.length} eserde ara...`
                    : `Search ${artworks.length} works...`
                }
                className="w-full pl-10 pr-16 py-2 bg-[#FAF8F5] focus:bg-white border border-stone-300 focus:border-[#111113] rounded-full text-xs font-medium text-stone-900 placeholder:text-stone-500 outline-none transition-all"
              />
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {!isUnfiltered && (
                  <span className="px-2 py-0.5 rounded-full bg-[#111113] text-[#E3C289] text-[10px] font-mono font-bold">
                    {filteredArtworks.length}
                  </span>
                )}
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={currentLang === 'tr' ? 'Aramayı temizle' : 'Clear search'}
                    className="p-0.5 text-stone-500 hover:text-black rounded-full hover:bg-stone-200/70 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Subtle Artist's Palette Bar with Custom HEX & Paste */}
        <ColorPaletteFilter
          selectedColor={selectedColorFamily}
          onSelectColor={setSelectedColorFamily}
          customHex={customHex}
          onChangeCustomHex={setCustomHex}
          currentLang={currentLang}
          compact
        />
      </div>

      {/* Artworks Catalog Grid */}
      {filteredArtworks.length === 0 ? (
        <div className="py-20 text-center border border-dashed border-stone-300 bg-white rounded-2xl p-6">
          <p className="font-serif text-2xl text-stone-700">
            {selectedCategory === 'favorites'
              ? (currentLang === 'tr' ? '❤️ Henüz beğenilen eseriniz bulunmuyor.' : '❤️ No favorite artworks yet.')
              : (currentLang === 'tr' ? 'Aradığınız kriterlere uygun eser bulunamadı.' : 'No artworks found matching your criteria.')}
          </p>
          <p className="text-xs text-stone-400 mt-2 max-w-md mx-auto">
            {selectedCategory === 'favorites'
              ? (currentLang === 'tr' ? 'Katalogdaki eserlerin sağ üst köşesindeki kalp ikonuna tıklayarak beğendiğiniz şaheserleri bu alanda toplayabilirsiniz.' : 'Click the heart icon on any artwork to add it to your personal curation list.')
              : (currentLang === 'tr' ? 'Farklı bir arama terimi deneyebilir veya filtreleri sıfırlayabilirsiniz.' : 'Try different keywords or clear the filters.')}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {onLoadMoreFromMuseum && selectedCategory !== 'favorites' && (
              <button
                type="button"
                disabled={isLoadingMoreMuseum}
                onClick={() =>
                  onLoadMoreFromMuseum({
                    source: 'all',
                    searchTerm: searchQuery.trim() || (selectedArtist !== 'all' ? selectedArtist : undefined),
                    colorFamily: selectedColorFamily,
                    customHex,
                  })
                }
                className="px-5 py-2.5 bg-[#111113] hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {isLoadingMoreMuseum ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E3C289]" />
                ) : (
                  <Radio className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>
                  {currentLang === 'tr' ? 'Canlı Müze API’den Çek' : 'Fetch from Live Museum APIs'}
                </span>
              </button>
            )}
            <button
              onClick={() => {
                setSelectedCategory('all');
                setSelectedArtist('all');
                setSelectedColorFamily('all');
                setSearchQuery('');
                onResetFavoriteFilter?.();
              }}
              className="px-6 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-900 text-xs font-semibold rounded-full transition-colors cursor-pointer"
            >
              {currentLang === 'tr' ? 'Tüm Kataloğu Göster' : 'Browse All Artworks'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {displayedArtworks.map((art) => {
            const isExclusive = isNevaArtExclusiveArtwork(art);
            return (
              <article
                key={art.id}
                onClick={() => onSelectArtwork(art)}
                className={`group transition-all duration-300 rounded-2xl overflow-hidden flex flex-col cursor-pointer hover:shadow-xl hover:-translate-y-1 ${
                  isExclusive
                    ? 'bg-gradient-to-b from-[#171411] via-[#1C1814] to-[#12100E] border-2 border-[#C59B5F]/85 hover:border-[#E3C289] ring-1 ring-[#C59B5F]/25 text-[#FAF6EE] shadow-lg'
                    : 'bg-white border border-stone-200 hover:border-black'
                }`}
              >
                {/* Image slot */}
                <div className={`aspect-4/3 w-full relative overflow-hidden border-b ${isExclusive ? 'bg-[#1F1A15] border-[#C59B5F]/30' : 'bg-[#F4EFEB] border-stone-100'}`}>
                  <img
                    src={art.imageUrl}
                    alt={art.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (!target.src.includes('museum-1.jpg')) {
                        target.src = '/artworks/museum-1.jpg';
                      }
                    }}
                    className="w-full h-full object-cover group-hover:scale-106 transition-transform duration-700 ease-out"
                    loading="lazy"
                  />

                  {/* NevaArt Exclusive, Curator Pick, or Live Museum Label */}
                  {isExclusive ? (
                    <span className="absolute top-3 left-3 bg-[#C59B5F] text-[#111113] text-[10px] uppercase font-mono font-bold tracking-wider px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                      <span>✦</span>
                      <span>{currentLang === 'tr' ? "NevaArt'a Özel" : 'NevaArt Exclusive'}</span>
                    </span>
                  ) : art.isCuratorPick ? (
                    <span className="absolute top-3 left-3 bg-black/85 backdrop-blur-xs text-white text-[9px] uppercase font-mono tracking-widest px-2.5 py-1 rounded shadow-xs">
                      {currentLang === 'tr' ? 'Küratör Seçkisi' : 'Curator Pick'}
                    </span>
                  ) : art.sourceMuseum && art.sourceMuseum !== 'local' ? (
                    <span className="absolute top-3 left-3 bg-black/80 backdrop-blur-xs text-white text-[9px] uppercase font-mono tracking-wider px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span>{art.sourceMuseum.toUpperCase()} · Live</span>
                    </span>
                  ) : null}

                  {/* Quick Like Action Button (Kırmızı Kalp Durumu) */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onLikeArtwork(art.id);
                    }}
                    className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-xs cursor-pointer ${likedIds.includes(art.id)
                      ? 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 scale-105'
                      : isExclusive
                        ? 'bg-[#161412]/90 text-[#E3C289] border border-[#C59B5F]/50 hover:text-red-400'
                        : 'bg-white/90 hover:bg-white text-stone-700 hover:text-red-600'
                      }`}
                    title={likedIds.includes(art.id) ? (currentLang === 'tr' ? 'Beğeniden Çıkar' : 'Unlike') : (currentLang === 'tr' ? 'Beğen' : 'Like')}
                  >
                    <Heart className={`w-4 h-4 transition-colors ${likedIds.includes(art.id) ? 'fill-red-600 text-red-600' : ''}`} />
                  </button>

                  {/* Discipline / Year indicator */}
                  <div className={`absolute bottom-3 left-3 text-[10px] font-mono px-2.5 py-0.5 rounded-full flex items-center gap-1 backdrop-blur-xs ${
                    isExclusive ? 'bg-[#161412]/90 text-[#E3C289] border border-[#C59B5F]/50' : 'bg-black/80 text-white'
                  }`}>
                    <Award className="w-3 h-3 text-amber-300" />
                    <span>{categoryLabels[art.category]?.[currentLang] || art.category.toUpperCase()} · {art.year}</span>
                  </div>

                  {/* Color bar */}
                  <div className="absolute bottom-0 left-0 right-0 h-1 flex">
                    {art.colorPalette.slice(0, 5).map((color, i) => (
                      <div
                        key={i}
                        style={{
                          backgroundColor: color.hex,
                          width: `${color.percentage}%`,
                        }}
                        className="h-full"
                      />
                    ))}
                  </div>
                </div>

                {/* Card Content */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className={`flex items-center gap-1.5 flex-wrap text-[10px] font-mono mb-1.5 ${isExclusive ? 'text-[#E3C289]' : 'text-stone-500'}`}>
                      <span>{art.accessionNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span>{art.year}</span>
                      {(() => {
                        const origin = getArtworkOrigin(art, currentLang);
                        return (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-medium border ${
                              isExclusive
                                ? 'bg-[#2A2218] border-[#C59B5F]/50 text-[#F1D5A5]'
                                : 'bg-stone-100 border-stone-200/80 text-stone-700'
                            }`}
                          >
                            <span>{origin.flag}</span>
                            <span className="truncate max-w-[120px]">{origin.text}</span>
                          </span>
                        );
                      })()}
                    </div>

                    {(() => {
                      const loc = getLocalizedArtwork(art, currentLang);
                      return (
                        <>
                          <h3 className={`font-serif text-lg font-bold transition-colors leading-snug ${isExclusive ? 'text-[#FFFDF8] group-hover:text-[#E3C289]' : 'text-stone-900 group-hover:text-amber-900'}`}>
                            {loc.title}
                          </h3>
                          <p className={`text-xs mt-0.5 font-medium ${isExclusive ? 'text-stone-300' : 'text-stone-600'}`}>
                            {art.artist}
                          </p>
                          <p className={`text-xs mt-2 line-clamp-2 leading-relaxed ${isExclusive ? 'text-stone-400' : 'text-stone-500'}`}>
                            {loc.story}
                          </p>
                        </>
                      );
                    })()}
                  </div>

                  {/* Action row */}
                  <div className={`mt-4 pt-3 border-t flex items-center justify-between gap-2 text-xs ${isExclusive ? 'border-[#C59B5F]/25' : 'border-stone-100'}`}>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        {art.colorPalette.slice(0, 4).map((c, i) => (
                          <span
                            key={i}
                            className={`w-3 h-3 rounded-full inline-block border ${isExclusive ? 'border-white/25' : 'border-black/10'}`}
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-stone-400">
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

                    <span className={`font-semibold flex items-center gap-1 shrink-0 ${isExclusive ? 'text-[#E3C289]' : 'text-black group-hover:text-amber-900'}`}>
                      <span>{currentLang === 'tr' ? 'İncele' : 'Inspect'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 500.000 Canlı Müze İndeksi Otomatik Akış Durum Çubuğu */}
      {onLoadMoreFromMuseum && selectedCategory !== 'favorites' && (
        <div className="mt-10 flex flex-col items-center gap-2 text-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-2.5 px-5 py-2.5 rounded-full bg-white border border-stone-200 shadow-2xs text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-stone-900">
              {isLoadingMoreMuseum ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
              ) : (
                <Radio className="w-3.5 h-3.5 text-emerald-600" />
              )}
              <span>
                {isLoadingMoreMuseum
                  ? (currentLang === 'tr' ? '500.000 Canlı İndeksten Eserler Akıyor...' : 'Streaming from 500,000 Live Index...')
                  : (currentLang === 'tr'
                    ? `${displayCatalogTotal} Eserlik Canlı Müze İndeksi Aktif`
                    : `${displayCatalogTotal} Live Museum Index Active`)}
              </span>
            </span>
            <span className="text-stone-300">·</span>
            <span className="text-[11px] font-mono text-stone-500">
              {currentLang === 'tr'
                ? `${artworks.length} anlık yüklü · Chicago · Cleveland · V&A Londra · The Met`
                : `${artworks.length} loaded in memory · Chicago · Cleveland · V&A London · The Met`}
            </span>
          </div>
          <p className="text-[11px] text-stone-400 font-mono">
            {currentLang === 'tr'
              ? 'Tüm aramalar, renk seçimleri ve zaman cetveli 500.000 canlı müze eserinden anında otomatik akar (sıfır depo yükü).'
              : 'Searches, color picks, and timeline filters auto-stream live from 500,000 museum works with zero repo bloat.'}
          </p>
        </div>
      )}
    </section>
  );
};
