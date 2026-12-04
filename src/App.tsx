import React, { useState, useEffect, useRef } from 'react';
import { initialArtworks, initialCategories, initialReviews } from './data/mockArtworks';
import { Artwork, CuratorReview, User, UserRole } from './types';
import {
  fetchLiveMuseumArtworks,
  fetchLiveCatalogTotals,
  LiveMuseumQuery,
  LiveCatalogTelemetry,
  DEFAULT_LIVE_CATALOG_TELEMETRY,
  createDedupeIndex,
  isDuplicateAndRegister,
} from './services/liveMuseumApi';
import { extractColorsFromImage } from './utils/colorExtractor';
import { isNevaArtExclusiveArtwork } from './utils/artworkOrigin';
import { loadUserAvatar, saveUserAvatar } from './data/profileAvatars';
import {
  purgeLegacyLocalAuthStorage,
  evaluatePasswordStrength,
  getLoginLockoutRemainingSeconds,
  recordFailedLoginAttempt,
  clearFailedLoginAttempts,
} from './utils/authSecurity';
import { Header, ActivePage } from './components/Header';
import { PanoramicGalleryShowcase } from './components/PanoramicGalleryShowcase';
import { CuratedDarkSection } from './components/CuratedDarkSection';
import { FeatureBannersSection } from './components/FeatureBannersSection';
import { ArtworkGrid } from './components/ArtworkGrid';
import { TestimonialsSection } from './components/TestimonialsSection';
import { AnalyticsSection } from './components/AnalyticsSection';
import { ArtworkDetailModal } from './components/ArtworkDetailModal';
import { UploadModal } from './components/UploadModal';
import { ExhibitionMapModal } from './components/ExhibitionMapModal';
import { AuthPage } from './components/AuthPage';
import { Footer } from './components/Footer';
import { GlobalSearchOverlay } from './components/GlobalSearchOverlay';
import { WhatsAppModal } from './components/WhatsAppModal';
import { PdfToTextModal } from './components/PdfToTextModal';
import { RimAIBot } from './components/RimAIBot';
import { useIsMobileApp } from './utils/mobileMode';
import {
  FOUNDER_CURATOR_EMAIL,
  loginWithFirebaseGoogle,
  loginWithFirebaseEmail,
  registerWithFirebaseEmail,
  sendFirebasePasswordReset,
  changeFirebasePassword,
  subscribeToFirebaseAuthState,
  logoutFirebase,
  fetchFirestoreUsers,
  updateFirestoreUserRole,
} from './lib/firebase';
import { ArtQuotesPage } from './components/ArtQuotesPage';
import { CategoriesPage } from './components/CategoriesPage';
import { FavoritesPage } from './components/FavoritesPage';
import { CuratorAdminPage, RegisteredAccount, PendingSubmission } from './components/CuratorAdminPage';

const GUEST_USER: User = {
  id: 0,
  name: 'Misafir Ziyaretçi',
  email: 'misafir@nevaart.org',
  role: 'visitor',
  joinedDate: '2026-01-01',
};

const NEVAART_EXCLUSIVE_STORAGE_KEY = 'nevaart_exclusive_artworks_v1';

function loadInitialArtworksWithExclusive(): Artwork[] {
  try {
    const raw = localStorage.getItem(NEVAART_EXCLUSIVE_STORAGE_KEY);
    if (!raw) return initialArtworks;
    const saved: Artwork[] = JSON.parse(raw);
    if (!Array.isArray(saved) || saved.length === 0) return initialArtworks;
    const normalized = saved.map((art) => ({
      ...art,
      isNevaArtExclusive: true,
      sourceMuseum: 'nevaart' as const,
      originTr: art.originTr || "NevaArt'a Özel",
      originEn: art.originEn || 'NevaArt Exclusive',
      region: 'nevaart' as const,
    }));
    const existingIds = new Set(initialArtworks.map((a) => a.id));
    const uniqueSaved = normalized.filter((a) => !existingIds.has(a.id));
    return [...uniqueSaved, ...initialArtworks];
  } catch {
    return initialArtworks;
  }
}

export default function App() {
  const isMobileApp = useIsMobileApp();
  const [currentLang, setCurrentLang] = useState<'tr' | 'en'>('tr');
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [artworks, setArtworks] = useState<Artwork[]>(loadInitialArtworksWithExclusive);
  const [categories] = useState(initialCategories);
  const [reviews, setReviews] = useState<CuratorReview[]>(initialReviews);

  // NevaArt'a Özel yayınlanan eserleri ve güncel izlenme/beğeni sayılarını tarayıcıda koru
  useEffect(() => {
    try {
      const exclusives = artworks.filter((a) => isNevaArtExclusiveArtwork(a));
      localStorage.setItem(NEVAART_EXCLUSIVE_STORAGE_KEY, JSON.stringify(exclusives));
    } catch { }
  }, [artworks]);

  // Yalnızca RAM içi hesap listesi (localStorage'a ASLA hesap/oturum/şifre yazılmaz!)
  const [accounts, setAccounts] = useState<RegisteredAccount[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser?.email) {
      setUserAvatarUrl(loadUserAvatar(currentUser.email));
    } else {
      setUserAvatarUrl(null);
    }
  }, [currentUser?.email]);

  const handleUpdateUserAvatar = (nextUrl: string | null) => {
    if (!currentUser?.email) return;
    saveUserAvatar(currentUser.email, nextUrl);
    setUserAvatarUrl(nextUrl);
    showToast(
      currentLang === 'tr'
        ? nextUrl
          ? '🎨 Profil avatarınız güncellendi!'
          : 'Profil avatarı baş harf görünümüne sıfırlandı.'
        : nextUrl
          ? '🎨 Profile avatar updated!'
          : 'Profile avatar reset to initials.'
    );
  };

  // Başlangıçta eski tarayıcılarda kalan hassas localStorage kimlik anahtarlarını temizle
  // ve %100 Firebase Authentication oturum dinleyicisini başlat
  useEffect(() => {
    purgeLegacyLocalAuthStorage();

    const unsub = subscribeToFirebaseAuthState(async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        return;
      }

      setCurrentUser(fbUser);
      setAccounts((prev) => {
        const cleanEmail = fbUser.email.toLowerCase();
        const exists = prev.some((a) => a.email.toLowerCase() === cleanEmail);
        if (exists) {
          return prev.map((a) =>
            a.email.toLowerCase() === cleanEmail ? { ...a, ...fbUser } : a
          );
        }
        return [fbUser, ...prev];
      });

      if (fbUser.role === 'curator') {
        const remoteUsers = await fetchFirestoreUsers();
        if (remoteUsers.length > 0) {
          setAccounts((prev) => {
            const byEmail = new Map<string, RegisteredAccount>();
            for (const u of [...remoteUsers, ...prev, fbUser]) {
              byEmail.set(u.email.toLowerCase(), u);
            }
            return Array.from(byEmail.values());
          });
        }
      }
    });

    return () => unsub();
  }, []);

  // Onay Bekleyen Eserler Kuyruğu (Sadece yetkili küratör onaylarsa yayınlanır!)
  const [pendingSubmissions, setPendingSubmissions] = useState<PendingSubmission[]>(() => {
    try {
      const saved = localStorage.getItem('nevaart_pending_artworks');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null);
  const [previousArtwork, setPreviousArtwork] = useState<Artwork | null>(null);
  const [rimAiOpenSignal, setRimAiOpenSignal] = useState(0);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isCuratorPanelOpen, setIsCuratorPanelOpen] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [collectionSearchQuery, setCollectionSearchQuery] = useState('');
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [isPdfToolOpen, setIsPdfToolOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const [likedIds, setLikedIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('nevaart_liked_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [likedQuoteIds, setLikedQuoteIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('nevaart_liked_quote_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [museumApiSkip, setMuseumApiSkip] = useState(55);
  const [isLoadingMoreMuseum, setIsLoadingMoreMuseum] = useState(false);
  const [liveCatalogTelemetry, setLiveCatalogTelemetry] = useState<LiveCatalogTelemetry>(
    DEFAULT_LIVE_CATALOG_TELEMETRY
  );
  const artworksRef = useRef<Artwork[]>(artworks);
  const isFetchingLiveRef = useRef(false);
  const hasAutoBootedLiveRef = useRef(false);

  useEffect(() => {
    artworksRef.current = artworks;
  }, [artworks]);

  const localAndExclusiveCount = artworks.filter(
    (a) => !a.sourceMuseum || a.sourceMuseum === 'local' || a.sourceMuseum === 'nevaart'
  ).length;
  const totalCatalogCount = liveCatalogTelemetry.indexedTotal + localAndExclusiveCount;

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const getPagePath = (page: ActivePage): string => {
    const map: Record<ActivePage, string> = {
      home: '/',
      collection: '/koleksiyon',
      quotes: '/sozler',
      favorites: '/favoriler',
      auth: '/hesap',
      admin: '/kurator',
    };
    return map[page] || '/';
  };

  const navigateTo = (page: ActivePage) => {
    if (page === 'admin' && currentUser?.role !== 'curator') {
      showToast('Küratör paneline yalnızca yetkili Küratör hesapları erişebilir.');
      return;
    }
    setActivePage(page);
    try {
      const targetPath = getPagePath(page);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ page }, '', targetPath);
      }
    } catch { }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // SEO Dostu URL senkronizasyonu (ilk açılış ve Tarayıcı Geri/İleri tuşları)
  useEffect(() => {
    const syncFromPath = () => {
      const path = window.location.pathname.replace(/\/+$/, '') || '/';
      if (path.startsWith('/eser/')) {
        const slug = decodeURIComponent(path.slice('/eser/'.length));
        const found = artworks.find((a) => a.slug === slug || String(a.id) === slug);
        if (found) {
          setSelectedArtwork(found);
          return;
        }
      } else {
        setSelectedArtwork(null);
      }
      if (path === '/koleksiyon' || path.startsWith('/kategori/')) {
        setActivePage('collection');
      } else if (path === '/sozler') {
        setActivePage('quotes');
      } else if (path === '/favoriler') {
        setActivePage('favorites');
      } else if (path === '/hesap') {
        setActivePage('auth');
      } else if (path === '/kurator') {
        setActivePage('admin');
      } else {
        setActivePage('home');
      }
    };
    syncFromPath();
    window.addEventListener('popstate', syncFromPath);
    return () => window.removeEventListener('popstate', syncFromPath);
  }, []);

  // --- %100 FIREBASE AUTHENTICATION (Sıfır localStorage Kimlik Saklama) ---
  const handleLogin = async (
    email: string,
    password: string,
    rememberMe = true
  ): Promise<{ ok: boolean; message: string }> => {
    const lockedSec = getLoginLockoutRemainingSeconds();
    if (lockedSec > 0) {
      return {
        ok: false,
        message: `Çok fazla hatalı deneme yapıldı. Güvenlik nedeniyle lütfen ${lockedSec} saniye bekleyin.`,
      };
    }

    const fbRes = await loginWithFirebaseEmail(email.trim(), password, rememberMe);
    if (!fbRes.ok || !fbRes.user) {
      const { lockedSeconds, remainingTries } = recordFailedLoginAttempt();
      if (lockedSeconds > 0) {
        return {
          ok: false,
          message: `5 hatalı deneme sınırı aşıldı. Güvenlik için ${lockedSeconds} saniye bekleyin.`,
        };
      }
      return {
        ok: false,
        message: `${fbRes.message} (Kalan deneme hakkı: ${remainingTries})`,
      };
    }

    clearFailedLoginAttempts();
    setCurrentUser(fbRes.user);
    showToast(
      `Hoş geldiniz, ${fbRes.user.name}! (${fbRes.user.role === 'curator'
        ? 'Baş Küratör'
        : fbRes.user.role === 'member'
          ? 'Kayıtlı Sanatçı'
          : 'Ziyaretçi'
      })`
    );
    return { ok: true, message: fbRes.message };
  };

  const handleRegister = async (
    name: string,
    email: string,
    password: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Lütfen geçerli bir e-posta adresi girin.' };
    }
    const strength = evaluatePasswordStrength(password);
    if (!strength.isValid) {
      return {
        ok: false,
        message: 'Şifreniz en az 8 karakter olmalı; büyük harf, küçük harf ve rakam içermelidir.',
      };
    }

    const fbRes = await registerWithFirebaseEmail(name.trim(), cleanEmail, password);
    if (!fbRes.ok || !fbRes.user) {
      return { ok: false, message: fbRes.message };
    }

    setCurrentUser(fbRes.user);
    showToast(`Hesabınız Firebase üzerinde oluşturuldu, ${fbRes.user.name}!`);
    return { ok: true, message: fbRes.message };
  };

  const isFounderAccount = currentUser?.email.toLowerCase() === FOUNDER_CURATOR_EMAIL;

  const handleGoogleSignIn = async (): Promise<{ ok: boolean; message: string }> => {
    const fbRes = await loginWithFirebaseGoogle();
    if (!fbRes.ok || !fbRes.user) {
      return { ok: false, message: fbRes.message };
    }
    clearFailedLoginAttempts();
    setCurrentUser(fbRes.user);
    showToast(`Google ile giriş yapıldı: ${fbRes.user.name}`);
    return { ok: true, message: fbRes.message };
  };

  const handleChangePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!currentUser) return { ok: false, message: 'Aktif oturum bulunamadı.' };
    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.isValid) {
      return {
        ok: false,
        message: 'Yeni şifreniz en az 8 karakter, büyük/küçük harf ve rakam içermelidir.',
      };
    }

    const res = await changeFirebasePassword(currentPassword, newPassword);
    if (res.ok) {
      showToast('✓ Şifreniz Firebase Authentication üzerinde güncellendi.');
    }
    return res;
  };

  const handleResetPassword = async (
    email: string
  ): Promise<{ ok: boolean; message: string }> => {
    const res = await sendFirebasePasswordReset(email);
    if (res.ok) {
      clearFailedLoginAttempts();
      showToast('✓ Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.');
    }
    return res;
  };

  // Kurucu Baş Küratör kendi rolünü test için değiştirdiyse tek tıkla geri alabilir
  const handleRestoreCuratorRole = async () => {
    if (!currentUser || !isFounderAccount) return;
    setAccounts((prev) =>
      prev.map((acc) =>
        acc.email.toLowerCase() === FOUNDER_CURATOR_EMAIL ? { ...acc, role: 'curator' as UserRole } : acc
      )
    );
    setCurrentUser({ ...currentUser, role: 'curator' });
    await updateFirestoreUserRole(FOUNDER_CURATOR_EMAIL, 'curator');
    showToast('✓ Baş Küratör yetkiniz geri yüklendi!');
  };

  const handleLogout = async () => {
    await logoutFirebase();
    purgeLegacyLocalAuthStorage();
    setCurrentUser(null);
    if (activePage === 'admin') setActivePage('home');
    showToast('Oturumunuz güvenli şekilde kapatıldı.');
  };

  // Yalnızca Baş Küratör başkalarına veya kendisine rol atayabilir!
  const handleChangeUserRole = async (targetEmail: string, newRole: UserRole) => {
    if (!currentUser || currentUser.role !== 'curator') {
      showToast('Rol değiştirme yetkiniz bulunmuyor.');
      return;
    }
    setAccounts((prev) =>
      prev.map((acc) =>
        acc.email.toLowerCase() === targetEmail.toLowerCase() ? { ...acc, role: newRole } : acc
      )
    );

    if (currentUser.email.toLowerCase() === targetEmail.toLowerCase()) {
      setCurrentUser({ ...currentUser, role: newRole });
      if (newRole !== 'curator') {
        setActivePage('home');
      }
    }
    await updateFirestoreUserRole(targetEmail, newRole);
    showToast(`${targetEmail} hesabının rolü "${newRole}" olarak güncellendi.`);
  };

  // --- ESER GÖNDERME & KÜRATÖR ONAY KUYRUĞU ---
  const handleRequestUpload = () => {
    if (!currentUser) {
      showToast('Eser göndermek için lütfen önce giriş yapın veya kayıt olun.');
      navigateTo('auth');
      return;
    }
    setIsUploadOpen(true);
  };

  const savePending = (next: PendingSubmission[]) => {
    setPendingSubmissions(next);
    try {
      localStorage.setItem('nevaart_pending_artworks', JSON.stringify(next));
    } catch { }
  };

  const handleArtworkUploaded = (newArtwork: Artwork) => {
    const exclusiveArtwork: Artwork = {
      ...newArtwork,
      isNevaArtExclusive: true,
      sourceMuseum: 'nevaart',
      originTr: newArtwork.originTr || "NevaArt'a Özel",
      originEn: newArtwork.originEn || 'NevaArt Exclusive',
      region: 'nevaart',
    };

    if (currentUser?.role === 'curator') {
      // Baş Küratör doğrudan NevaArt'a Özel olarak yayınlayabilir
      const published = { ...exclusiveArtwork, views: Math.max(1, exclusiveArtwork.views || 1), likes: exclusiveArtwork.likes || 0, isCuratorPick: true };
      setArtworks((prev) => [published, ...prev]);
      setSelectedArtwork(published);
      showToast(`✦ "${published.title}" NevaArt'a Özel kategorisinde doğrudan yayınlandı!`);
      return;
    }

    // Ziyaretçi ve Sanatçı gönderimleri KÜRATÖR ONAY KUYRUĞUNA düşer!
    const submission: PendingSubmission = {
      id: Date.now(),
      artwork: { ...exclusiveArtwork, views: 0, likes: 0, isCuratorPick: false },
      submittedByEmail: currentUser?.email || 'bilinmiyor',
      submittedByName: currentUser?.name || 'Üye',
      submittedAt: new Date().toLocaleDateString('tr-TR'),
    };
    savePending([submission, ...pendingSubmissions]);
    showToast(`✦ "${exclusiveArtwork.title}" NevaArt'a Özel küratör onayına gönderildi! Onaylandığında yayınlanacaktır.`);
  };

  const handleApproveSubmission = (submissionId: number) => {
    if (currentUser?.role !== 'curator') return;
    const target = pendingSubmissions.find((s) => s.id === submissionId);
    if (!target) return;
    const approvedExclusive: Artwork = {
      ...target.artwork,
      isNevaArtExclusive: true,
      sourceMuseum: 'nevaart',
      originTr: target.artwork.originTr || "NevaArt'a Özel",
      originEn: target.artwork.originEn || 'NevaArt Exclusive',
      region: 'nevaart',
    };
    setArtworks((prev) => [approvedExclusive, ...prev]);
    savePending(pendingSubmissions.filter((s) => s.id !== submissionId));
    showToast(`✦ "${approvedExclusive.title}" onaylandı ve NevaArt'a Özel olarak yayınlandı!`);
  };

  const handleRejectSubmission = (submissionId: number) => {
    if (currentUser?.role !== 'curator') return;
    const target = pendingSubmissions.find((s) => s.id === submissionId);
    savePending(pendingSubmissions.filter((s) => s.id !== submissionId));
    showToast(`✕ "${target?.artwork.title || 'Eser'}" onay kuyruğundan reddedildi.`);
  };

  const handleToggleCuratorPick = (artworkId: number) => {
    if (currentUser?.role !== 'curator') return;
    setArtworks((prev) =>
      prev.map((a) => (a.id === artworkId ? { ...a, isCuratorPick: !a.isCuratorPick } : a))
    );
  };

  const handleDeleteArtwork = (artworkId: number) => {
    if (currentUser?.role !== 'curator') return;
    setArtworks((prev) => prev.filter((a) => a.id !== artworkId));
    showToast('Eser arşivden kaldırıldı.');
  };

  // --- ETKİLEŞİM (GERÇEK GÖRÜNTÜLENME & BEĞENİLER) ---
  const handleToggleLang = () => setCurrentLang((prev) => (prev === 'tr' ? 'en' : 'tr'));

  const handleSelectArtwork = (art: Artwork) => {
    setArtworks((prev) =>
      prev.map((item) => (item.id === art.id ? { ...item, views: item.views + 1 } : item))
    );
    setSelectedArtwork((prevSelected) => {
      if (prevSelected && prevSelected.id !== art.id) {
        setPreviousArtwork(prevSelected);
      }
      return { ...art, views: art.views + 1 };
    });
    try {
      const slug = art.slug || String(art.id);
      window.history.pushState({ page: activePage, eser: slug }, '', `/eser/${encodeURIComponent(slug)}`);
    } catch { }
  };

  const handleLikeArtwork = (id: number) => {
    setLikedIds((prev) => {
      const isAlreadyLiked = prev.includes(id);
      const updated = isAlreadyLiked ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem('nevaart_liked_ids', JSON.stringify(updated));
      } catch { }
      setArtworks((artworksPrev) =>
        artworksPrev.map((art) =>
          art.id === id ? { ...art, likes: isAlreadyLiked ? Math.max(0, art.likes - 1) : art.likes + 1 } : art
        )
      );
      showToast(isAlreadyLiked ? 'Eser beğenilerden çıkarıldı.' : '❤️ Eser favorilerinize eklendi!');
      return updated;
    });
  };

  const handleToggleLikeQuote = (id: number) => {
    setLikedQuoteIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('nevaart_liked_quote_ids', JSON.stringify(next));
      } catch { }
      showToast(exists ? 'Söz favorilerden çıkarıldı.' : '❤️ Söz favorilerinize kaydedildi!');
      return next;
    });
  };

  const handleAddReview = (newRev: Omit<CuratorReview, 'id' | 'date'>) => {
    const fullReview: CuratorReview = {
      ...newRev,
      id: Date.now(),
      date: new Date().toISOString().split('T')[0],
    };
    setReviews((prev) => [fullReview, ...prev]);
    showToast('Değerlendirmeniz kaydedildi.');
  };

  const liveOffsetByKeyRef = useRef<Record<string, number>>({});

  const extractLiveColorsInBackground = (newWorks: Artwork[]) => {
    const batchSize = 4;
    (async () => {
      for (let i = 0; i < newWorks.length; i += batchSize) {
        const chunk = newWorks.slice(i, i + batchSize);
        const updates = await Promise.all(
          chunk.map(async (work) => {
            try {
              const extracted = await extractColorsFromImage(work.imageUrl, work.colorPalette);
              return extracted && extracted.palette.length > 0
                ? { id: work.id, palette: extracted.palette }
                : null;
            } catch {
              return null;
            }
          })
        );
        const validMap = new Map<number, Artwork['colorPalette']>();
        for (const u of updates) {
          if (u && u.palette.length > 0) {
            validMap.set(u.id, u.palette);
          }
        }
        if (validMap.size > 0) {
          setArtworks((prev) =>
            prev.map((a) => (validMap.has(a.id) ? { ...a, colorPalette: validMap.get(a.id)! } : a))
          );
          setSelectedArtwork((prev) =>
            prev && validMap.has(prev.id) ? { ...prev, colorPalette: validMap.get(prev.id)! } : prev
          );
        }
      }
    })();
  };

  const handleLoadMoreFromMuseum = async (
    queryOrTerm?: string | LiveMuseumQuery,
    options?: { silent?: boolean }
  ): Promise<number> => {
    if (isFetchingLiveRef.current) return 0;
    isFetchingLiveRef.current = true;
    setIsLoadingMoreMuseum(true);
    const silent = Boolean(options?.silent);
    try {
      const normalizedQuery: LiveMuseumQuery =
        typeof queryOrTerm === 'string'
          ? { searchTerm: queryOrTerm, source: 'all' }
          : { source: 'all', ...(queryOrTerm || {}) };

      const queryKey = JSON.stringify({
        source: normalizedQuery.source || 'all',
        q: (normalizedQuery.searchTerm || '').trim().toLowerCase(),
        yr: normalizedQuery.yearRange || [1400, 2026],
        cf: normalizedQuery.colorFamily || 'all',
        hex: normalizedQuery.colorFamily === 'custom' ? normalizedQuery.customHex || '' : '',
      });
      const currentOffset = normalizedQuery.pageOffset ?? (liveOffsetByKeyRef.current[queryKey] || 0);

      const result = await fetchLiveMuseumArtworks(
        {
          ...normalizedQuery,
          pageOffset: currentOffset,
        },
        artworksRef.current
      );

      let actuallyAdded: Artwork[] = [];
      let totalAfterMerge = artworksRef.current.length;

      if (result.artworks.length > 0) {
        // Atomic functional deduplication guard so concurrent fetches can never insert duplicates
        const addedLocal: Artwork[] = [];
        setArtworks((prev) => {
          const dedupeIndex = createDedupeIndex(prev);
          const fresh: Artwork[] = [];
          for (const candidate of result.artworks) {
            if (!isDuplicateAndRegister(candidate, dedupeIndex)) {
              fresh.push(candidate);
            }
          }
          addedLocal.push(...fresh);
          totalAfterMerge = prev.length + fresh.length;
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });
        actuallyAdded = addedLocal.length > 0 ? addedLocal : result.artworks;
        liveOffsetByKeyRef.current[queryKey] = currentOffset + 12;
        setMuseumApiSkip((s) => s + 12);

        // Run authentic Canvas pixel color extraction in the background for newly fetched artworks
        extractLiveColorsInBackground(actuallyAdded);

        setLiveCatalogTelemetry((prev) => ({
          ...prev,
          isLiveConnected: true,
          syncedAt: new Date().toISOString(),
        }));

        if (!silent) {
          const sourceParts: string[] = [];
          if (result.fetchedBySource.aic > 0) sourceParts.push(`Chicago: ${result.fetchedBySource.aic}`);
          if (result.fetchedBySource.cma > 0) sourceParts.push(`Cleveland: ${result.fetchedBySource.cma}`);
          if (result.fetchedBySource.vam > 0) sourceParts.push(`V&A Londra: ${result.fetchedBySource.vam}`);
          if (result.fetchedBySource.met > 0) sourceParts.push(`The Met: ${result.fetchedBySource.met}`);
          const breakdown = sourceParts.length ? ` (${sourceParts.join(' · ')})` : '';

          showToast(
            currentLang === 'tr'
              ? `🏛️ Canlı 500.000 İndeksten +${actuallyAdded.length} benzersiz eser aktarıldı${breakdown}. Yüklü: ${totalAfterMerge}`
              : `🏛️ Streamed +${actuallyAdded.length} unique works from the 500,000 live index${breakdown}. Loaded: ${totalAfterMerge}`
          );
        }
        return actuallyAdded.length;
      } else {
        if (!silent) {
          showToast(
            currentLang === 'tr'
              ? result.errors.length
                ? `Müze API yanıtı kısmi/boş kaldı. Farklı bir terim veya aralık deneyin.`
                : `Bu filtrelerde eklenebilecek yeni benzersiz eser bulunamadı (mevcutlar tekrarlanmadı).`
              : `No additional unique artworks found for these filters (duplicates automatically excluded).`
          );
        }
        return 0;
      }
    } catch {
      if (!silent) {
        showToast(
          currentLang === 'tr'
            ? 'Canlı Müze API bağlantısı geçici olarak yanıt vermedi.'
            : 'Live Museum API connection temporarily unavailable.'
        );
      }
      return 0;
    } finally {
      isFetchingLiveRef.current = false;
      setIsLoadingMoreMuseum(false);
    }
  };

  // Site açılır açılmaz 500.000 canlı müze indeksini doğrula ve ilk canlı eser akışını otomatik başlat
  // (GitHub deposuna 0 KB yük; tarayıcıya yalnızca hafif dilimler akar!)
  useEffect(() => {
    if (hasAutoBootedLiveRef.current) return;
    hasAutoBootedLiveRef.current = true;

    fetchLiveCatalogTotals()
      .then((telemetry) => setLiveCatalogTelemetry(telemetry))
      .catch(() => { });

    // İlk canlı eser akışını arka planda sessizce başlat
    handleLoadMoreFromMuseum({ source: 'all', limitPerMuseum: 7 }, { silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111111] selection:bg-black selection:text-white">
      {notification && (
        <div className="fixed bottom-20 lg:bottom-6 right-3 left-3 sm:left-auto sm:right-6 z-50 bg-black text-white px-4 py-2.5 rounded-2xl sm:rounded-full text-xs font-medium shadow-2xl flex items-center gap-2 border border-stone-800 max-w-md sm:w-auto">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
          <span className="leading-snug">{notification}</span>
        </div>
      )}

      {/* Kurucu Küratör başka bir rolü test ederken tek tıkla geri alma çubuğu */}
      {isFounderAccount && currentUser && currentUser.role !== 'curator' && (
        <div className="fixed bottom-20 lg:bottom-6 left-3 right-3 sm:right-auto sm:left-6 z-50 bg-[#111113] text-white px-4 py-2.5 rounded-lg text-xs shadow-2xl border border-amber-500/40 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <span className="text-stone-300">
            Şu an <strong className="text-white">{currentUser.role === 'member' ? 'Kayıtlı Sanatçı' : 'Ziyaretçi'}</strong> rolünü test ediyorsunuz
          </span>
          <button
            onClick={handleRestoreCuratorRole}
            className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-black font-semibold rounded text-[11px] cursor-pointer transition-colors shrink-0"
          >
            ↩ Küratör Rolüne Dön
          </button>
        </div>
      )}

      <Header
        activePage={activePage}
        currentLang={currentLang}
        onToggleLang={handleToggleLang}
        currentUser={currentUser}
        onNavigate={navigateTo}
        onOpenUpload={handleRequestUpload}
        onOpenAuth={() => navigateTo('auth')}
        onOpenMap={() => setIsMapOpen(true)}
        onOpenSearch={() => setIsSearchOpen(true)}
        favoritesCount={likedIds.length + likedQuoteIds.length}
        pendingCount={pendingSubmissions.length}
        avatarUrl={userAvatarUrl}
      />

      <main
        style={activePage !== 'home' ? { paddingTop: 'calc(var(--safe-top, 0px) + 76px)' } : undefined}
        className={`flex-1 ${activePage === 'home' ? '' : 'sm:pt-24'}`}
      >
        {activePage === 'quotes' ? (
          <ArtQuotesPage
            currentLang={currentLang}
            likedQuoteIds={likedQuoteIds}
            onToggleLikeQuote={handleToggleLikeQuote}
            onBack={() => navigateTo('home')}
          />
        ) : activePage === 'collection' ? (
          <CategoriesPage
            artworks={artworks}
            categories={categories}
            currentLang={currentLang}
            likedIds={likedIds}
            onSelectArtwork={handleSelectArtwork}
            onLikeArtwork={handleLikeArtwork}
            onBack={() => navigateTo('home')}
            onLoadMoreFromMuseum={handleLoadMoreFromMuseum}
            isLoadingMoreMuseum={isLoadingMoreMuseum}
            initialSearchQuery={collectionSearchQuery}
            liveCatalogTelemetry={liveCatalogTelemetry}
            totalCatalogCount={totalCatalogCount}
          />
        ) : activePage === 'favorites' ? (
          <FavoritesPage
            artworks={artworks}
            likedArtworkIds={likedIds}
            likedQuoteIds={likedQuoteIds}
            currentLang={currentLang}
            onSelectArtwork={handleSelectArtwork}
            onToggleLikeArtwork={handleLikeArtwork}
            onToggleLikeQuote={handleToggleLikeQuote}
            onGoToCollection={() => navigateTo('collection')}
            onGoToQuotes={() => navigateTo('quotes')}
          />
        ) : activePage === 'auth' ? (
          <>
          <AuthPage
            currentUser={currentUser}
            isFounderAccount={isFounderAccount}
            currentLang={currentLang}
            pendingCount={pendingSubmissions.length}
            favoritesCount={likedIds.length + likedQuoteIds.length}
            onBack={() => navigateTo('home')}
            onLogin={handleLogin}
            onRegister={handleRegister}
            onGoogleLogin={handleGoogleSignIn}
            onChangePassword={handleChangePassword}
            onResetPassword={handleResetPassword}
            onLogout={handleLogout}
            onRestoreCuratorRole={handleRestoreCuratorRole}
            onOpenAdminPanel={() => setIsCuratorPanelOpen((open) => !open)}
            isAdminPanelOpen={isCuratorPanelOpen}
            onOpenFavorites={() => navigateTo('favorites')}
            avatarUrl={userAvatarUrl}
            onUpdateAvatar={handleUpdateUserAvatar}
          />
          {isCuratorPanelOpen && currentUser?.role === 'curator' && (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
              <CuratorAdminPage
                currentUser={currentUser}
                accounts={accounts}
                pendingSubmissions={pendingSubmissions}
                artworks={artworks}
                currentLang={currentLang}
                onApproveSubmission={handleApproveSubmission}
                onRejectSubmission={handleRejectSubmission}
                onChangeUserRole={handleChangeUserRole}
                onToggleCuratorPick={handleToggleCuratorPick}
                onDeleteArtwork={handleDeleteArtwork}
                onBack={() => setIsCuratorPanelOpen(false)}
                embedded
              />
            </div>
          )}
          </>
        ) : activePage === 'admin' ? (
          <CuratorAdminPage
            currentUser={currentUser || GUEST_USER}
            accounts={accounts}
            pendingSubmissions={pendingSubmissions}
            artworks={artworks}
            currentLang={currentLang}
            onApproveSubmission={handleApproveSubmission}
            onRejectSubmission={handleRejectSubmission}
            onChangeUserRole={handleChangeUserRole}
            onToggleCuratorPick={handleToggleCuratorPick}
            onDeleteArtwork={handleDeleteArtwork}
            onBack={() => navigateTo('home')}
          />
        ) : (
          <>
            <PanoramicGalleryShowcase
              artworks={artworks}
              currentLang={currentLang}
              onSelectArtwork={handleSelectArtwork}
            />

            <CuratedDarkSection
              artworks={artworks}
              currentLang={currentLang}
              onSelectArtwork={handleSelectArtwork}
              onBrowseAll={() => navigateTo('collection')}
            />

            {/* Clean Museum Highlights Showcase (No duplicate heading, clean category pills!) */}
            <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 pb-6 border-b border-stone-200">
                <div>
                  <div className="inline-flex items-center gap-2 mb-2">
                    <span className="w-5 h-px bg-amber-700" />
                    <span className="text-[11px] uppercase tracking-[0.25em] text-amber-800 font-mono font-semibold">
                      {currentLang === 'tr' ? 'ÖNE ÇIKAN SEÇKİ' : 'CURATED HIGHLIGHTS'}
                    </span>
                  </div>
                  <h2 className="text-3xl sm:text-5xl font-display font-extrabold uppercase text-black tracking-tight leading-tight">
                    {currentLang === 'tr' ? (
                      <>MÜZE VİTRİNİ <span className="font-light text-stone-600">BAŞYAPITLAR</span></>
                    ) : (
                      <>MUSEUM <span className="font-light text-stone-600">HIGHLIGHTS</span></>
                    )}
                  </h2>
                </div>

                <button
                  onClick={() => navigateTo('collection')}
                  className="px-6 py-3 bg-black hover:bg-stone-800 text-white text-xs font-semibold uppercase tracking-wider rounded-full transition-all cursor-pointer shadow-sm whitespace-nowrap self-start md:self-auto"
                >
                  {currentLang === 'tr'
                    ? `Tüm ${totalCatalogCount.toLocaleString('tr-TR')} Eseri & Renk Filtresini Aç →`
                    : `Explore All ${totalCatalogCount.toLocaleString('en-US')} Works & Colors →`}
                </button>
              </div>

              <ArtworkGrid
                artworks={artworks}
                maxInitialItems={6}
                categories={categories}
                currentLang={currentLang}
                onSelectArtwork={handleSelectArtwork}
                onLikeArtwork={handleLikeArtwork}
                likedIds={likedIds}
                hideHeader={true}
                onLoadMoreFromMuseum={handleLoadMoreFromMuseum}
                isLoadingMoreMuseum={isLoadingMoreMuseum}
                totalCatalogCount={totalCatalogCount}
                liveCatalogTelemetry={liveCatalogTelemetry}
              />
            </section>

            <FeatureBannersSection
              artworks={artworks}
              currentLang={currentLang}
              onSelectArtwork={handleSelectArtwork}
              onOpenUpload={handleRequestUpload}
              onBrowseCategory={() => navigateTo('collection')}
            />

            <TestimonialsSection
              currentLang={currentLang}
              onOpenAllQuotes={() => navigateTo('quotes')}
            />

            <AnalyticsSection
              artworks={artworks}
              categories={categories}
              currentLang={currentLang}
              liveCatalogTelemetry={liveCatalogTelemetry}
            />
          </>
        )}
      </main>

      <Footer
        currentLang={currentLang}
        onOpenAnalytics={() => {
          navigateTo('home');
          setTimeout(() => document.getElementById('analitik')?.scrollIntoView({ behavior: 'smooth' }), 60);
        }}
        onOpenMap={() => setIsMapOpen(true)}
        onOpenUpload={handleRequestUpload}
        onOpenWhatsApp={() => setIsWhatsAppOpen(true)}
        onOpenPdfTool={() => setIsPdfToolOpen(true)}
      />

      {selectedArtwork && (
        <ArtworkDetailModal
          artwork={selectedArtwork}
          allArtworks={artworks}
          reviews={reviews}
          currentUser={currentUser || GUEST_USER}
          currentLang={currentLang}
          onClose={() => {
            setSelectedArtwork(null);
            try {
              window.history.pushState({ page: activePage }, '', getPagePath(activePage));
            } catch { }
          }}
          onSelectArtwork={handleSelectArtwork}
          onAddReview={handleAddReview}
          onAskRimAI={isMobileApp ? undefined : () => setRimAiOpenSignal((s) => s + 1)}
        />
      )}

      {isUploadOpen && currentUser && (
        <UploadModal
          categories={categories}
          currentUser={currentUser}
          currentLang={currentLang}
          onClose={() => setIsUploadOpen(false)}
          onArtworkUploaded={handleArtworkUploaded}
        />
      )}

      {isSearchOpen && (
        <GlobalSearchOverlay
          artworks={artworks}
          currentLang={currentLang}
          onClose={() => setIsSearchOpen(false)}
          onSelectArtwork={(art) => {
            handleSelectArtwork(art);
            setIsSearchOpen(false);
          }}
          onShowAllResults={(q) => {
            setCollectionSearchQuery(q);
            navigateTo('collection');
            setIsSearchOpen(false);
          }}
          onSearchLiveMuseums={handleLoadMoreFromMuseum}
          isLoadingLive={isLoadingMoreMuseum}
          totalCatalogCount={totalCatalogCount}
        />
      )}

      {!isMobileApp && isWhatsAppOpen && (
        <WhatsAppModal
          currentUser={currentUser}
          currentLang={currentLang}
          onClose={() => setIsWhatsAppOpen(false)}
        />
      )}

      {!isMobileApp && isPdfToolOpen && (
        <PdfToTextModal
          currentLang={currentLang}
          onClose={() => setIsPdfToolOpen(false)}
        />
      )}

      {!isMobileApp && (
        <RimAIBot
          currentLang={currentLang}
          artworks={artworks}
          activePage={activePage}
          selectedArtwork={selectedArtwork}
          previousArtwork={previousArtwork}
          likedIds={likedIds}
          isMapOpen={isMapOpen}
          isSearchOpen={isSearchOpen}
          isUploadOpen={isUploadOpen}
          openSignal={rimAiOpenSignal}
          onSelectArtwork={handleSelectArtwork}
          onNavigate={navigateTo}
          onOpenMap={() => setIsMapOpen(true)}
          onOpenUpload={handleRequestUpload}
        />
      )}

      {isMapOpen && (
        <ExhibitionMapModal
          currentLang={currentLang}
          onClose={() => setIsMapOpen(false)}
          artworks={artworks}
          onLoadMoreFromMuseum={handleLoadMoreFromMuseum}
        />
      )}
    </div>
  );
}
