import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Artwork } from '../types';
import { searchAllArtworks } from '../utils/artworkSearch';
import { getLocalizedArtwork } from '../utils/artworkLocalization';
import { Search, X, ArrowRight, CornerDownLeft } from 'lucide-react';

interface GlobalSearchOverlayProps {
  artworks: Artwork[];
  currentLang: 'tr' | 'en';
  onClose: () => void;
  onSelectArtwork: (artwork: Artwork) => void;
  onShowAllResults: (query: string) => void;
}

const QUICK_TERMS = ['Van Gogh', 'Monet', 'Rembrandt', 'Vermeer', 'Portre', 'Peyzaj', 'Mitoloji', '1880'];

export const GlobalSearchOverlay: React.FC<GlobalSearchOverlayProps> = ({
  artworks,
  currentLang,
  onClose,
  onSelectArtwork,
  onShowAllResults,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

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
                ? `Tüm ${artworks.length} eserde ara: eser, sanatçı, teknik, yıl...`
                : `Search all ${artworks.length} works: title, artist, medium, year...`
            }
            className="flex-1 bg-transparent text-base sm:text-lg text-stone-900 placeholder:text-stone-400 outline-none font-medium"
          />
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
                  ? `Arama, sayfadaki birkaç eserle sınırlı değildir; koleksiyondaki tüm ${artworks.length} eserin başlık, sanatçı, envanter no, teknik, müze ve hikaye metinlerinde yapılır.`
                  : `Search covers all ${artworks.length} artworks, not just the ones on the current page.`}
              </p>
            </div>
          ) : visible.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-serif text-xl text-stone-800">
                {currentLang === 'tr' ? 'Sonuç bulunamadı' : 'No results found'}
              </p>
              <p className="text-xs text-stone-500 mt-1">
                {currentLang === 'tr' ? 'Farklı bir kelime deneyin.' : 'Try a different keyword.'}
              </p>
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
                      <p className="font-serif text-[15px] font-semibold text-stone-900 truncate">{getLocalizedArtwork(art, currentLang).title}</p>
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
          <div className="px-5 py-3 border-t border-[#E8E2D9] bg-white flex items-center justify-between gap-3">
            <span className="text-xs text-stone-600">
              <strong className="text-black">{results.length}</strong>{' '}
              {currentLang === 'tr' ? `eser bulundu (toplam ${artworks.length})` : `results (of ${artworks.length})`}
            </span>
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
        )}
      </div>
    </div>
  );
};
