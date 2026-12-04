import React from 'react';
import { User as UserType } from '../types';
import { translations } from '../data/i18n';
import { NevaArtLogo } from './NevaArtLogo';
import {
  Heart,
  Plus,
  User as UserIcon,
  MapPin,
  Compass,
  LayoutGrid,
  Quote,
  Search,
} from 'lucide-react';

export type ActivePage = 'home' | 'collection' | 'quotes' | 'favorites' | 'admin' | 'auth';

interface HeaderProps {
  activePage: ActivePage;
  currentLang: 'tr' | 'en';
  onToggleLang: () => void;
  currentUser: UserType | null;
  onNavigate: (page: ActivePage) => void;
  onOpenUpload: () => void;
  onOpenAuth: () => void;
  onOpenMap: () => void;
  onOpenSearch: () => void;
  favoritesCount?: number;
  pendingCount?: number;
  avatarUrl?: string | null;
}

export const Header: React.FC<HeaderProps> = ({
  activePage,
  currentLang,
  onToggleLang,
  currentUser,
  onNavigate,
  onOpenUpload,
  onOpenAuth,
  onOpenMap,
  onOpenSearch,
  favoritesCount = 0,
  pendingCount = 0,
  avatarUrl = null,
}) => {
  const t = translations[currentLang];

  const navItems: {
    id: ActivePage;
    labelTr: string;
    labelEn: string;
    Icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'home', labelTr: 'Keşfet', labelEn: 'Explore', Icon: Compass },
    { id: 'collection', labelTr: 'Koleksiyon', labelEn: 'Collection', Icon: LayoutGrid },
    { id: 'quotes', labelTr: 'Sözler', labelEn: 'Quotes', Icon: Quote },
  ];

  const isCurator = currentUser?.role === 'curator';
  const isMember = currentUser?.role === 'member';

  const roleBadge = !currentUser
    ? currentLang === 'tr'
      ? 'Ziyaretçi · Giriş Yap'
      : 'Visitor · Sign In'
    : currentUser.role === 'curator'
    ? t.roleCurator
    : currentUser.role === 'member'
    ? t.roleMember
    : t.roleVisitor;

  // Mücevher çerçeveli rol halkası: Baş Küratör = Yakut Kırmızı, Ziyaretçi = Zümrüt Yeşil, Sanatçı = Altın Amber
  const profileOuterBezel = isCurator
    ? 'bg-gradient-to-tr from-red-700 via-rose-500 to-amber-400 shadow-[0_0_16px_rgba(220,38,38,0.4)]'
    : isMember
    ? 'bg-gradient-to-tr from-amber-600 via-[#C59B5F] to-yellow-300 shadow-[0_0_14px_rgba(197,155,95,0.35)]'
    : 'bg-gradient-to-tr from-emerald-600 via-emerald-400 to-teal-300 shadow-[0_0_14px_rgba(16,185,129,0.32)]';

  const profileInnerMedallion = isCurator
    ? 'bg-[#161415] text-rose-200 group-hover:bg-[#1f1719]'
    : isMember
    ? 'bg-[#FAF8F5] text-amber-800 group-hover:bg-white'
    : 'bg-[#FAF8F5] text-emerald-700 group-hover:bg-white';

  const profileTooltip = currentUser
    ? `${currentUser.name} · ${roleBadge}`
    : roleBadge;

  return (
    <>
      {/* TOP FLOATING GLASS PILL BAR */}
      <header
        style={{ top: 'calc(var(--safe-top, 0px) + 10px)' }}
        className="fixed inset-x-0 z-40 px-2.5 sm:px-6 pointer-events-none"
      >
        <div className="pointer-events-auto max-w-6xl mx-auto rounded-full bg-white/30 sm:bg-white/55 backdrop-blur-2xl backdrop-saturate-150 border border-white/45 sm:border-white/70 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.65)] transition-all duration-300">
          <div className="px-2.5 sm:px-5 h-13 sm:h-[62px] flex items-center justify-between gap-1.5 sm:gap-3">
            {/* Left: Bespoke Museum Crest & Wordmark */}
            <button
              onClick={() => onNavigate('home')}
              className="shrink-0 flex items-center gap-2 sm:gap-2.5 text-left group cursor-pointer"
            >
              <NevaArtLogo theme="light" size="sm" />
              <div className="flex flex-col">
                <span className="font-serif text-[15px] sm:text-[20px] font-semibold tracking-[0.12em] sm:tracking-[0.14em] text-[#111113] leading-none uppercase">
                  NevaArt
                </span>
                <span className="hidden xl:block text-[8px] uppercase tracking-[0.24em] font-mono text-stone-600 font-medium mt-1 whitespace-nowrap leading-none">
                  {currentLang === 'tr' ? 'Dijital Sanat Müzesi' : 'Digital Art Museum'}
                </span>
              </div>
            </button>

            {/* Center: Integrated Animated Glass Navigation (Desktop Only) */}
            <nav
              aria-label={currentLang === 'tr' ? 'Ana Müze Navigasyonu' : 'Primary Museum Navigation'}
              className="hidden lg:flex items-center gap-1.5 xl:gap-2.5"
            >
              {navItems.map(({ id, labelTr, labelEn, Icon }) => {
                const isActive = activePage === id;
                return (
                  <button
                    key={id}
                    onClick={() => onNavigate(id)}
                    className={`group relative px-3.5 py-2 rounded-full flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] font-semibold transition-all duration-300 cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#111113] text-white shadow-sm'
                        : 'text-stone-800 hover:text-[#111113] hover:bg-white/75'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 ${
                        isActive
                          ? 'text-[#E3C289]'
                          : 'text-stone-600 group-hover:text-[#9A7137]'
                      }`}
                    />
                    <span className="transition-transform duration-300 group-hover:-translate-y-0.5">
                      {currentLang === 'tr' ? labelTr : labelEn}
                    </span>
                    {!isActive && (
                      <span className="absolute bottom-1 left-4 right-4 h-[1.5px] rounded-full bg-[#C59B5F] origin-center scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out" />
                    )}
                  </button>
                );
              })}

              <button
                onClick={onOpenMap}
                className="group relative px-3.5 py-2 rounded-full flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] font-semibold text-stone-800 hover:text-[#111113] hover:bg-white/75 transition-all duration-300 cursor-pointer whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[#9A7137] transition-transform duration-300 group-hover:-translate-y-0.5" />
                <span className="transition-transform duration-300 group-hover:-translate-y-0.5">
                  {currentLang === 'tr' ? 'Müze Haritası' : 'Museum Map'}
                </span>
                <span className="absolute bottom-1 left-4 right-4 h-[1.5px] rounded-full bg-[#C59B5F] origin-center scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out" />
              </button>
            </nav>

            {/* Right: Unified Translucent Controls Capsule + Signature Profile Medallion */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {/* Şeffaf Cam Kapsül: Arama · Favoriler · Dil · Eser Ekle (+) */}
              <div className="flex items-center gap-0.5 px-1.5 py-1 rounded-full bg-white/28 backdrop-blur-md border border-white/45 shadow-2xs">
                {/* Icon-only Global Search Trigger */}
                <button
                  type="button"
                  onClick={onOpenSearch}
                  aria-label={currentLang === 'tr' ? 'Tüm Eserlerde Ara' : 'Search All Artworks'}
                  title={currentLang === 'tr' ? 'Tüm Eserlerde Ara (Ctrl+K)' : 'Search All Artworks (Ctrl+K)'}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-stone-800 hover:text-[#111113] hover:bg-white/80 transition-all duration-200 cursor-pointer"
                >
                  <Search className="w-[16px] h-[16px] stroke-[2.2]" />
                </button>

                {/* Favorites Heart Trigger */}
                <button
                  onClick={() => onNavigate('favorites')}
                  aria-label={currentLang === 'tr' ? 'Beğenilen Eserler ve Sözler' : 'Favorites'}
                  className={`relative w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${
                    activePage === 'favorites'
                      ? 'text-red-600 bg-red-50/90'
                      : 'text-stone-800 hover:text-[#111113] hover:bg-white/80'
                  }`}
                  title={
                    currentLang === 'tr'
                      ? `Favorilerim (${favoritesCount})`
                      : `Favorites (${favoritesCount})`
                  }
                >
                  <Heart
                    className={`w-[16px] h-[16px] transition-colors ${
                      favoritesCount > 0 || activePage === 'favorites'
                        ? 'text-red-600 fill-red-600'
                        : ''
                    }`}
                  />
                  {favoritesCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 bg-red-600 text-white rounded-full text-[9px] font-mono font-bold flex items-center justify-center">
                      {favoritesCount}
                    </span>
                  )}
                </button>

                <span className="w-px h-4 bg-stone-400/35 mx-0.5" />

                {/* Sleek Language Toggle (TR / EN) inside capsule */}
                <button
                  onClick={onToggleLang}
                  aria-label={currentLang === 'tr' ? 'Switch to English' : 'Türkçeye Geç'}
                  title={currentLang === 'tr' ? 'İngilizceye Geç (EN)' : 'Switch to Turkish (TR)'}
                  className="h-8 px-2.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider text-stone-800 hover:text-[#111113] hover:bg-white/80 flex items-center justify-center transition-colors duration-200 cursor-pointer"
                >
                  {currentLang.toUpperCase()}
                </button>

                {/* Compact Black "+" Submit Artwork Button */}
                <button
                  onClick={onOpenUpload}
                  aria-label={currentLang === 'tr' ? 'Eser Gönder' : 'Submit Artwork'}
                  title={currentLang === 'tr' ? 'Eser Gönder' : 'Submit Artwork'}
                  className="w-8 h-8 rounded-full bg-[#111113] hover:bg-stone-800 text-white shadow-xs hover:scale-105 active:scale-95 transition-all duration-200 flex items-center justify-center cursor-pointer shrink-0 group ml-0.5"
                >
                  <Plus className="w-4 h-4 stroke-[2.5] text-white group-hover:rotate-90 transition-transform duration-300" />
                </button>
              </div>

              {/* Signature Far-Right Circular Profile Medallion */}
              <button
                onClick={onOpenAuth}
                aria-label={profileTooltip}
                title={profileTooltip}
                className={`group relative box-border p-[2px] rounded-full transition-all duration-250 hover:scale-105 active:scale-95 cursor-pointer shrink-0 ${profileOuterBezel} ${
                  activePage === 'auth' ? 'scale-105 ring-2 ring-[#111113]/25' : ''
                }`}
              >
                <span
                  className={`relative box-border w-[32px] h-[32px] sm:w-[36px] sm:h-[36px] rounded-full flex items-center justify-center border border-white/85 transition-colors overflow-hidden ${profileInnerMedallion}`}
                >
                  {avatarUrl && currentUser ? (
                    <img
                      src={avatarUrl}
                      alt={currentUser.name}
                      className="absolute inset-0 w-full h-full object-cover rounded-full"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 sm:w-[17px] sm:h-[17px] stroke-[2.1]" />
                  )}
                </span>
                {isCurator && pendingCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-red-600 text-white rounded-full text-[9px] font-mono font-bold flex items-center justify-center ring-2 ring-white">
                    {pendingCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* MOBILE FLOATING BOTTOM ICON-ONLY GLASS BAR */}
      <nav
        aria-label={currentLang === 'tr' ? 'Mobil Alt Navigasyon' : 'Mobile Bottom Navigation'}
        style={{ bottom: 'calc(var(--safe-bottom, 0px) + 14px)' }}
        className="lg:hidden fixed inset-x-0 z-50 px-4 pointer-events-none"
      >
        <div className="pointer-events-auto max-w-[308px] mx-auto rounded-full bg-white/22 backdrop-blur-2xl backdrop-saturate-150 border border-white/40 shadow-[0_14px_38px_-6px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.55)] px-2 py-1.5 flex items-center justify-between gap-2">
          {/* Harita dışındaki ana navigasyon butonları: belirgin şeffaf cam kutu içinde */}
          <div className="flex items-center gap-1 rounded-full bg-white/30 backdrop-blur-xl border border-white/55 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_4px_14px_rgba(0,0,0,0.14)] px-1.5 py-1">
            {navItems.map(({ id, labelTr, labelEn, Icon }) => {
              const isActive = activePage === id;
              const label = currentLang === 'tr' ? labelTr : labelEn;
              return (
                <button
                  key={id}
                  onClick={() => onNavigate(id)}
                  aria-label={label}
                  title={label}
                  className={`w-12 h-10 rounded-full flex items-center justify-center transition-all duration-250 cursor-pointer active:scale-90 ${
                    isActive
                      ? 'bg-[#111113]/90 text-[#E3C289] shadow-md scale-105'
                      : 'text-stone-900 hover:bg-white/45'
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" />
                </button>
              );
            })}
          </div>

          <button
            onClick={onOpenMap}
            aria-label={currentLang === 'tr' ? 'Müze Haritası' : 'Museum Map'}
            title={currentLang === 'tr' ? 'Müze Haritası' : 'Museum Map'}
            className="w-12 h-11 rounded-full bg-white/25 hover:bg-white/45 border border-white/45 flex items-center justify-center text-stone-900 transition-all duration-250 cursor-pointer active:scale-90 shadow-xs"
          >
            <MapPin className="w-[19px] h-[19px] text-[#9A7137]" />
          </button>
        </div>
      </nav>
    </>
  );
};
