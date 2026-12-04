import React, { useMemo, useRef, useState } from 'react';
import { translations } from '../data/i18n';
import { EXHIBITION_VENUES, ExhibitionVenue } from '../data/exhibitionVenues';
import { Artwork } from '../types';
import { LiveMuseumQuery } from '../services/liveMuseumApi';
import {
  X,
  MapPin,
  ExternalLink,
  Calendar,
  Building2,
  Navigation,
  Search,
  Globe,
  Compass,
  Sparkles,
  RefreshCw,
} from 'lucide-react';

interface ExhibitionMapModalProps {
  currentLang: 'tr' | 'en';
  onClose: () => void;
  artworks: Artwork[];
  onLoadMoreFromMuseum: (query?: string | LiveMuseumQuery, options?: { silent?: boolean }) => Promise<number>;
}

type RegionFilter = 'all' | 'turkey' | 'europe' | 'america';

export const ExhibitionMapModal: React.FC<ExhibitionMapModalProps> = ({
  currentLang,
  onClose,
  artworks,
  onLoadMoreFromMuseum,
}) => {
  const t = translations[currentLang];
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [selectedVenue, setSelectedVenue] = useState<ExhibitionVenue>(EXHIBITION_VENUES[0]);
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshingLive, setIsRefreshingLive] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState('');

  const sourceByVenue: Record<string, 'aic' | 'cma' | 'met' | 'vam'> = {
    'met-ny': 'met',
    'cma-ohio': 'cma',
    'artic-chicago': 'aic',
    'vam-london': 'vam',
  };
  const liveCountForVenue = (venue: ExhibitionVenue) => {
    const source = sourceByVenue[venue.id];
    return source ? artworks.filter((art) => art.sourceMuseum === source).length : 0;
  };

  const refreshLiveMuseums = async () => {
    setIsRefreshingLive(true);
    setRefreshMessage('');
    try {
      const added = await onLoadMoreFromMuseum({ source: 'all', limitPerMuseum: 5 }, { silent: true });
      setRefreshMessage(currentLang === 'tr'
        ? `${added} yeni eser canlı müze API’lerinden yüklendi.`
        : `${added} new works loaded from live museum APIs.`);
    } catch {
      setRefreshMessage(currentLang === 'tr' ? 'Canlı müzelere şu an bağlanılamadı.' : 'Could not reach live museums.');
    } finally {
      setIsRefreshingLive(false);
    }
  };

  const regionCounts = useMemo(
    () => ({
      all: EXHIBITION_VENUES.length,
      turkey: EXHIBITION_VENUES.filter((v) => v.region === 'turkey').length,
      europe: EXHIBITION_VENUES.filter((v) => v.region === 'europe').length,
      america: EXHIBITION_VENUES.filter((v) => v.region === 'america').length,
    }),
    []
  );

  const filteredVenues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EXHIBITION_VENUES.filter((v) => {
      if (regionFilter !== 'all' && v.region !== regionFilter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.city.toLowerCase().includes(q) ||
        v.country.toLowerCase().includes(q) ||
        v.exhibitionTitle.toLowerCase().includes(q) ||
        v.exhibitionTitleEn.toLowerCase().includes(q)
      );
    });
  }, [regionFilter, searchQuery]);

  const regionTabs: { id: RegionFilter; labelTr: string; labelEn: string }[] = [
    { id: 'all', labelTr: `Tümü (${regionCounts.all})`, labelEn: `All (${regionCounts.all})` },
    { id: 'turkey', labelTr: `Türkiye (${regionCounts.turkey})`, labelEn: `Turkey (${regionCounts.turkey})` },
    { id: 'europe', labelTr: `Avrupa (${regionCounts.europe})`, labelEn: `Europe (${regionCounts.europe})` },
    { id: 'america', labelTr: `Amerika (${regionCounts.america})`, labelEn: `Americas (${regionCounts.america})` },
  ];

  return (
    <div
      style={{
        paddingTop: 'calc(var(--safe-top, 0px) + 6px)',
        paddingBottom: 'calc(var(--safe-bottom, 0px) + 6px)',
      }}
      className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-md flex items-center justify-center px-2 sm:p-6 animate-in fade-in duration-200"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Sculptural Obsidian & Brushed Gold Outer Pavilion Frame */}
      <div className="relative w-full max-w-6xl h-full max-h-[92vh] rounded-[26px] sm:rounded-[48px] p-[4px] sm:p-2.5 bg-gradient-to-br from-[#2A2218] via-[#151311] to-[#261F17] border border-[#C59B5F]/65 shadow-[0_32px_90px_rgba(0,0,0,0.68)] overflow-hidden flex flex-col">
        {/* Inner Antique Parchment Studio Shell — Single smooth touch scroll on mobile */}
        <div
          ref={scrollContainerRef}
          className="relative bg-[#F8F3EA] rounded-[22px] sm:rounded-[40px] overflow-y-auto overscroll-contain touch-pan-y flex-1 border border-[#E5D7BE]/80"
        >
          {/* Artistic Cartographic Obsidian Header Band with Decorative Compass Rose & Meridian Arcs */}
          <div className="sticky top-0 z-30 bg-gradient-to-r from-[#161412] via-[#201B15] to-[#161412] text-[#FAF6EE] px-5 sm:px-8 py-4 sm:py-5 border-b border-[#C59B5F]/40 overflow-hidden">
            {/* Subtle Decorative Cartography Watermark SVG */}
            <svg
              aria-hidden="true"
              viewBox="0 0 600 120"
              className="absolute inset-0 w-full h-full opacity-[0.14] pointer-events-none"
              preserveAspectRatio="xMidYMid slice"
            >
              <g fill="none" stroke="#E3C289" strokeWidth="1">
                <circle cx="520" cy="60" r="95" strokeDasharray="3 5" />
                <circle cx="520" cy="60" r="62" />
                <path d="M520 5 L520 115 M465 60 L575 60" />
                <path d="M490 30 L550 90 M550 30 L490 90" strokeOpacity="0.55" />
                <path d="M0 95 Q160 15 340 70 T600 35" strokeDasharray="4 6" />
                <path d="M0 30 Q200 110 420 25 T600 85" strokeOpacity="0.45" />
              </g>
            </svg>

            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#241E17] border border-[#C59B5F]/75 flex items-center justify-center text-[#E3C289] shadow-inner shrink-0">
                  <Compass className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#E3C289]">
                      {currentLang === 'tr' ? 'Küratoryel Dünya Atlası' : 'Curatorial World Atlas'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#C59B5F]/20 border border-[#C59B5F]/50 text-[#F3DEB3]">
                      <Globe className="w-2.5 h-2.5" />
                      {EXHIBITION_VENUES.length} {currentLang === 'tr' ? 'Müze' : 'Museums'}
                    </span>
                  </div>
                  <h2 className="font-serif text-lg sm:text-2xl font-semibold text-white leading-tight truncate mt-0.5">
                    {t.navExhibitions} &amp; {currentLang === 'tr' ? 'Sanat Rotaları' : 'Art Routes'}
                  </h2>
                </div>
              </div>

              <button
                onClick={onClose}
                aria-label={currentLang === 'tr' ? 'Kapat' : 'Close'}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#C59B5F] text-stone-200 hover:text-[#111113] border border-white/15 flex items-center justify-center transition-all cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Main Asymmetric Artistic Pavilion Body */}
          <div className="p-3 sm:p-7 lg:p-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-start">
              {/* Left Rail on Desktop / Below Map on Mobile: Museum Passport Cards (5 cols) */}
              <div className="order-2 lg:order-1 lg:col-span-5 flex flex-col gap-3">
                {/* Antique Ink Region Pills — Single-row horizontal swipe on mobile */}
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar lg:flex-wrap pb-0.5">
                  {regionTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRegionFilter(tab.id)}
                      className={`shrink-0 px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider rounded-full border transition-all cursor-pointer ${
                        regionFilter === tab.id
                          ? 'bg-[#161412] text-[#E3C289] border-[#C59B5F] shadow-sm font-semibold'
                          : 'bg-white/80 text-stone-700 border-[#DFD2BC] hover:border-[#9A7137] hover:bg-white'
                      }`}
                    >
                      {currentLang === 'tr' ? tab.labelTr : tab.labelEn}
                    </button>
                  ))}
                </div>

                {/* Rounded Atelier Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#9A7137] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      currentLang === 'tr'
                        ? 'Müze, şehir veya ülke ara...'
                        : 'Search museum, city, or country...'
                    }
                    className="w-full pl-9 pr-4 py-2.5 text-xs bg-white/90 border border-[#DFD2BC] focus:border-[#161412] rounded-full outline-none transition-colors shadow-2xs"
                  />
                </div>

                <div className="rounded-2xl border border-[#E5D7BE] bg-white/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="text-[11px] text-stone-600 leading-relaxed">
                    {currentLang === 'tr'
                      ? `${artworks.filter((art) => ['aic', 'cma', 'met', 'vam'].includes(art.sourceMuseum || '')).length} canlı eser harita müzeleriyle eşleştirildi.`
                      : `${artworks.filter((art) => ['aic', 'cma', 'met', 'vam'].includes(art.sourceMuseum || '')).length} live works are matched to museums on the map.`}
                  </p>
                  <button type="button" onClick={refreshLiveMuseums} disabled={isRefreshingLive} className="shrink-0 px-3 py-2 rounded-full bg-[#161412] text-[#E3C289] text-[10px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer">
                    <RefreshCw className={`w-3 h-3 ${isRefreshingLive ? 'animate-spin' : ''}`} />
                    {isRefreshingLive ? (currentLang === 'tr' ? 'Yükleniyor…' : 'Loading…') : (currentLang === 'tr' ? 'Canlı müzeleri yenile' : 'Refresh live museums')}
                  </button>
                  {refreshMessage && <span role="status" className="basis-full text-[10px] text-stone-500">{refreshMessage}</span>}
                </div>

                {/* Sculpted Museum Passport List — No nested scroll trap on mobile */}
                <div className="lg:max-h-[470px] lg:overflow-y-auto lg:pr-1 space-y-2.5">
                  {filteredVenues.length === 0 ? (
                    <div className="p-6 text-center text-xs text-stone-500 bg-white/80 border border-[#DFD2BC] rounded-2xl">
                      {currentLang === 'tr'
                        ? 'Aramanızla eşleşen müze bulunamadı.'
                        : 'No museums matched your search.'}
                    </div>
                  ) : (
                    filteredVenues.map((v) => {
                      const isActive = selectedVenue.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedVenue(v);
                            if (window.innerWidth < 1024) {
                              scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                            }
                          }}
                          className={`group w-full text-left p-4 rounded-2xl border transition-all duration-200 cursor-pointer relative overflow-hidden ${
                            isActive
                              ? 'bg-gradient-to-br from-[#171411] via-[#1E1914] to-[#13110E] text-[#FAF6EE] border-[#C59B5F] shadow-lg ring-1 ring-[#C59B5F]/30'
                              : 'bg-white/75 hover:bg-white text-stone-900 border-[#E5D7BE] hover:border-[#C59B5F]/75 shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                            <span className={`inline-flex items-center gap-1 ${isActive ? 'text-[#E3C289]' : 'text-stone-500'}`}>
                              <MapPin className="w-3 h-3" />
                              {v.city}, {v.country}
                            </span>
                            {liveCountForVenue(v) > 0 ? (
                              <span className={`text-[9px] px-2 py-0.5 rounded-full font-semibold ${isActive ? 'bg-[#C59B5F] text-[#111113]' : 'bg-emerald-50 border border-emerald-200 text-emerald-900'}`}>
                                {liveCountForVenue(v)} {currentLang === 'tr' ? 'canlı eser' : 'live works'}
                              </span>
                            ) : v.featuredCount ? (
                              <span
                                className={`text-[9px] px-2 py-0.5 rounded-full font-semibold ${
                                  isActive
                                    ? 'bg-[#C59B5F] text-[#111113]'
                                    : 'bg-amber-50 border border-amber-200 text-amber-900'
                                }`}
                              >
                                {v.featuredCount} {currentLang === 'tr' ? 'Eser' : 'Works'}
                              </span>
                            ) : (
                              <span
                                className={`text-[9px] px-2 py-0.5 rounded-full ${
                                  isActive
                                    ? 'bg-white/10 text-stone-300'
                                    : 'bg-stone-100 text-stone-600'
                                }`}
                              >
                                {currentLang === 'tr' ? 'Kalıcı' : 'Permanent'}
                              </span>
                            )}
                          </div>
                          <h4 className={`font-serif text-[15px] font-semibold leading-snug ${isActive ? 'text-white' : 'text-stone-900'}`}>
                            {v.name}
                          </h4>
                          <p className={`text-xs mt-1 truncate ${isActive ? 'text-stone-300' : 'text-[#8C5B2A]'}`}>
                            {currentLang === 'tr' ? v.exhibitionTitle : v.exhibitionTitleEn}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Stage on Desktop / FIRST AT TOP on Mobile: Interactive Map + Dossier (7 cols) */}
              <div className="order-1 lg:order-2 lg:col-span-7 flex flex-col gap-4 lg:gap-5 lg:sticky lg:top-[92px] lg:h-[calc(92vh-220px)] lg:max-h-[calc(92vh-220px)] lg:min-h-[470px] lg:overflow-hidden">
                {/* Architectural Arch-Framed Interactive Map Viewport */}
                <div className="relative pt-3 sm:pt-4">
                  {/* Floating Brass Compass Crest atop the Arch */}
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 sm:px-4 sm:py-1.5 rounded-full bg-[#161412] border border-[#C59B5F] text-[#E3C289] text-[10px] font-mono tracking-wider shadow-lg inline-flex items-center gap-2 whitespace-nowrap">
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {selectedVenue.lat.toFixed(3)}° N · {selectedVenue.lng.toFixed(3)}° E
                    </span>
                  </div>

                  {/* Arched Museum Window Frame */}
                  <div className="relative p-1.5 sm:p-2 bg-gradient-to-b from-[#C59B5F]/70 via-[#DFD0B5] to-[#C59B5F]/50 rounded-t-[48px] sm:rounded-t-[136px] rounded-b-[24px] sm:rounded-b-[28px] shadow-[0_22px_50px_-14px_rgba(24,18,12,0.34)]">
                    <div className="relative w-full h-56 sm:h-72 rounded-t-[42px] sm:rounded-t-[128px] rounded-b-[20px] sm:rounded-b-[22px] overflow-hidden bg-stone-200 border border-white/60">
                      <iframe
                        key={selectedVenue.id}
                        title={selectedVenue.name}
                        width="100%"
                        height="100%"
                        style={{ border: 0 }}
                        loading="lazy"
                        src={`https://maps.google.com/maps?q=${selectedVenue.lat},${selectedVenue.lng}&z=15&output=embed`}
                      />
                      {/* Subtle Golden Gallery Rim Overlay */}
                      <div className="pointer-events-none absolute inset-0 rounded-t-[88px] sm:rounded-t-[128px] rounded-b-[22px] ring-1 ring-inset ring-black/15" />
                    </div>
                  </div>
                </div>

                {/* Curatorial Exhibition Dossier Card — No nested scroll trap on mobile */}
                <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain bg-white/95 border border-[#E5D7BE] rounded-[22px] sm:rounded-[26px] p-4 sm:p-6 shadow-xs space-y-3.5 sm:space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-[#8C5B2A] font-mono bg-[#FAF5EB] border border-[#E5D7BE] px-3 py-1 rounded-full">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>
                        {currentLang === 'tr' ? selectedVenue.dates : selectedVenue.datesEn}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-stone-600 bg-stone-100 px-3 py-1 rounded-full">
                      {selectedVenue.city} · {selectedVenue.country}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif text-2xl sm:text-[26px] text-stone-900 font-semibold leading-tight">
                      {selectedVenue.name}
                    </h3>
                    <p className="text-sm text-[#8C5B2A] font-medium mt-1">
                      {currentLang === 'tr'
                        ? selectedVenue.exhibitionTitle
                        : selectedVenue.exhibitionTitleEn}
                    </p>
                  </div>

                  <div className="flex items-start gap-2 text-xs text-stone-600">
                    <Building2 className="w-4 h-4 text-[#9A7137] shrink-0 mt-0.5" />
                    <span>{selectedVenue.address}</span>
                  </div>

                  <div className="p-4 bg-[#FAF6EE] border-l-2 border-[#C59B5F] rounded-r-2xl text-xs text-stone-700 leading-relaxed">
                    <strong className="block text-stone-900 font-serif text-sm mb-1">
                      {currentLang === 'tr' ? 'Küratör & Koleksiyon Notu' : 'Curator & Collection Note'}
                    </strong>
                    {currentLang === 'tr'
                      ? selectedVenue.curatorNotes
                      : selectedVenue.curatorNotesEn}
                  </div>

                  {liveCountForVenue(selectedVenue) > 0 && (
                    <div className="px-4 py-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900">
                      {currentLang === 'tr'
                        ? `Canlı API’den ${liveCountForVenue(selectedVenue)} eser şu an bu müzeyle eşleşiyor.`
                        : `${liveCountForVenue(selectedVenue)} works from the live API are currently matched to this museum.`}
                    </div>
                  )}

                  {/* Sculpted Pill Action Row */}
                  <div className="pt-3 border-t border-[#EFE7D8] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <a
                      href={selectedVenue.website}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full sm:w-auto px-4 py-2.5 bg-[#FAF8F5] hover:bg-stone-100 text-stone-800 border border-[#DFD2BC] text-xs font-semibold rounded-full flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#9A7137]" />
                      <span>{currentLang === 'tr' ? 'Resmi Müze Sitesi' : 'Official Museum Site'}</span>
                    </a>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${selectedVenue.lat},${selectedVenue.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full sm:w-auto px-5 py-2.5 bg-[#161412] hover:bg-black text-[#E3C289] border border-[#C59B5F]/70 text-xs font-semibold rounded-full flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{currentLang === 'tr' ? "Google Maps'te Rotayı Aç" : 'Open Route in Google Maps'}</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
