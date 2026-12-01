import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Artwork } from '../types';
import { searchAllArtworks } from '../utils/artworkSearch';
import { getLocalizedArtwork } from '../utils/artworkLocalization';
import { isNevaArtExclusiveArtwork } from '../utils/artworkOrigin';
import { Search, X, ArrowRight, CornerDownLeft, Radio, Loader2 } from 'lucide-react';
import { LiveMuseumQuery } from '../services/liveMuseumApi';

interface GlobalSearchOverlayProps {
  artworks: Artwork[];
  currentLang: 'tr' | 'en';
  onClose: () => void;
  onSelectArtwork: (artwork: Artwork) => void;
  onShowAllResults: (query: string) => void;
  onSearchLiveMuseums?: (query: LiveMuseumQuery, options?: { silent?: boolean }) => Promise<number> | void;
  isLoadingLive?: boolean;
  totalCatalogCount?: number;
}

const QUICK_TERMS = ['Van Gogh', 'Monet', 'Rembrandt', 'Vermeer', 'Portre', 'Peyzaj', 'Mitoloji', '1880'];

export const GlobalSearchOverlay: React.FC<GlobalSearchOverlayProps> = ({
  artworks,
  currentLang,
  onClose,
  onSelectArtwork,
  onShowAllResults,
  onSearchLiveMuseums,
  isLoadingLive = false,
  totalCatalogCount,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const autoSearchedRef = useRef<Set<string>>(new Set());
  const displayTotal = (totalCatalogCount || artworks.length).toLocaleString(currentLang === 'tr' ? 'tr-TR' : 'en-US');

  // Kullanıcı arama yazdığında 500.000 canlı müze indeksini otomatik tara (buton gerektirmez)
  useEffect(() => {
    const trimmed = query.trim();
    if (!onSearchLiveMuseums || trimmed.length < 3) return;
    const key = trimmed.toLowerCase();
    if (autoSearchedRef.current.has(key)) return;

    const timer = setTimeout(() => {
      autoSearchedRef.current.add(key);
      onSearchLiveMuseums({ searchTerm: trimmed, source: 'all' }, { silent: true });
    }, 550);

    return () => clearTimeout(timer);
  }, [query, onSearchLiveMuseums]);

  useEffect(() => {
    inputRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const results = useMemo(() => (query.trim() ? searchAllArtworks(artworks, query) : []), [artworks, query]);
  const visible = results.slice(0, 40);

  useEffect(() => setActiveIndex(0), [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(visible.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && visible[activeIndex]) {
      e.preventDefault();
      onSelectArtwork(visible[activeIndex]);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-md flex items-start justify-center px-3 pt-16 sm:pt-24 pb-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl bg-[#FAF8F5] border border-[#E8E2D9] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
        onKeyDown={handleKeyDown}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#E8E2D9] bg-white">
          <Search className="w-5 h-5 text-[#9A7137] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              currentLang === 'tr'
                ? `${displayTotal} eserde canlı ara: eser, sanatçı, teknik, yıl...`
                : `Search ${displayTotal} works live: title, artist, medium, year...`
            }
            className="flex-1 bg-transparent text-base sm:text-lg text-stone-900 placeholder:text-stone-400 outline-none font-medium"
          />
          {isLoadingLive && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full shrink-0">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>{currentLang === 'tr' ? '500.000 İndeks Taranıyor...' : 'Scanning 500k Index...'}</span>
            </span>
          )}
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs text-stone-500 hover:text-black px-2 py-1 rounded-full hover:bg-stone-100 cursor-pointer"
            >
              {currentLang === 'tr' ? 'Temizle' : 'Clear'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={currentLang === 'tr' ? 'Kapat' : 'Close'}
            className="w-8 h-8 rounded-full flex items-center justify-center text-stone-500 hover:text-black hover:bg-stone-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {!query.trim() ? (
            <div className="p-5 space-y-3">
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-stone-500">
                {currentLang === 'tr' ? 'Hızlı Aramalar' : 'Quick Searches'}
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_TERMS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="px-3.5 py-1.5 bg-white border border-stone-200 hover:border-black rounded-full text-xs text-stone-700 hover:text-black cursor-pointer transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
              <p className="text-xs text-stone-500 leading-relaxed pt-2">
                {currentLang === 'tr'
                  ? `Arama, yerel arşiv ile birlikte 500.000+ canlı müze API indeksinde (Chicago, Cleveland, Londra V&A, The Met) yazdığınız anda otomatik yapılır.`
                  : `Search scans both the curated archive and the 500,000+ live museum index (Chicago, Cleveland, London V&A, The Met) automatically as you type.`}
              </p>
            </div>
          ) : visible.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-serif text-xl text-stone-800">
                {currentLang === 'tr' ? 'Yerel arşivde sonuç bulunamadı' : 'No local matches found'}
              </p>
              <p className="text-xs text-stone-500 mt-1">
                {currentLang === 'tr'
                  ? 'Doğrudan canlı müze API’lerinde (Chicago, Cleveland, Londra V&A, The Met) arayabilirsiniz.'
                  : 'You can search live museum APIs (Chicago, Cleveland, London V&A, The Met) directly.'}
              </p>
              {onSearchLiveMuseums && (
                <button
                  type="button"
                  disabled={isLoadingLive}
                  onClick={() => onSearchLiveMuseums({ searchTerm: query.trim(), source: 'all' })}
                  className="mt-4 px-5 py-2.5 bg-[#111113] hover:bg-stone-800 disabled:opacity-55 text-white text-xs font-semibold rounded-full inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  {isLoadingLive ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E3C289]" />
                  ) : (
                    <Radio className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>
                    {isLoadingLive
                      ? (currentLang === 'tr' ? 'Canlı Müze API’lerinde Aranıyor...' : 'Searching Live Museum APIs...')
                      : (currentLang === 'tr'
                        ? `Canlı Müze API’lerinde "${query.trim()}" Ara`
                        : `Search "${query.trim()}" in Live Museum APIs`)}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[#EFE9E1]">
              {visible.map((art, idx) => (
                <li key={art.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onSelectArtwork(art);
                      onClose();
                    }}
                    className={`w-full flex items-center gap-3.5 px-5 py-3 text-left cursor-pointer transition-colors ${
                      idx === activeIndex ? 'bg-white' : 'hover:bg-white/70'
                    }`}
                  >
                    <img
                      src={art.imageUrl}
                      alt={art.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-xl object-cover border border-stone-200 shrink-0 bg-stone-100"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="font-serif text-[15px] font-semibold text-stone-900 truncate">
                          {getLocalizedArtwork(art, currentLang).title}
                        </p>
                        {isNevaArtExclusiveArtwork(art) ? (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#161412] border border-[#C59B5F] text-[#E3C289] text-[9px] font-mono font-semibold">
                            ✦ {currentLang === 'tr' ? "NevaArt'a Özel" : 'NevaArt Exclusive'}
                          </span>
                        ) : art.sourceMuseum && art.sourceMuseum !== 'local' ? (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[9px] font-mono uppercase">
                            {art.sourceMuseum.toUpperCase()} · Live
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-stone-600 truncate">
                        {art.artist} · {art.year} · {getLocalizedArtwork(art, currentLang).originFlag} {getLocalizedArtwork(art, currentLang).originText}
                      </p>
                      <p className="text-[10px] font-mono text-stone-400 truncate">
                        {art.accessionNumber} · {art.exhibitionLocation?.venue}
                      </p>
                    </div>
                    {idx === activeIndex && <CornerDownLeft className="w-4 h-4 text-stone-400 shrink-0 hidden sm:block" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        {query.trim() && results.length > 0 && (
          <div className="px-5 py-3 border-t border-[#E8E2D9] bg-white flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs text-stone-600">
              <strong className="text-black">{results.length}</strong>{' '}
              {currentLang === 'tr' ? `eser bulundu (toplam ${artworks.length})` : `results (of ${artworks.length})`}
            </span>
            <div className="flex items-center gap-2">
              {onSearchLiveMuseums && (
                <button
                  type="button"
                  disabled={isLoadingLive}
                  onClick={() => onSearchLiveMuseums({ searchTerm: query.trim(), source: 'all' })}
                  className="px-3.5 py-2 bg-[#FAF8F5] hover:bg-stone-100 disabled:opacity-50 border border-stone-300 text-stone-900 text-xs font-medium rounded-full flex items-center gap-1.5 cursor-pointer"
                >
                  {isLoadingLive ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A7137]" />
                  ) : (
                    <Radio className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                  <span>{currentLang === 'tr' ? 'Canlı Müzeden Daha Çek' : 'Fetch More Live'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onShowAllResults(query.trim());
                  onClose();
                }}
                className="px-4 py-2 bg-[#111113] hover:bg-stone-800 text-white text-xs font-semibold rounded-full flex items-center gap-1.5 cursor-pointer"
              >
                <span>{currentLang === 'tr' ? 'Koleksiyonda Tümünü Gör' : 'View All in Collection'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
