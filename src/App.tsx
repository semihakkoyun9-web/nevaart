import React, { useState, useEffect } from 'react';
import { initialArtworks, initialCategories, initialReviews } from './data/mockArtworks';
import { Artwork, CuratorReview, User, UserRole } from './types';
import { enrichArtworkBilingual } from './utils/artworkLocalization';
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

export default function App() {
  const [currentLang, setCurrentLang] = useState<'tr' | 'en'>('tr');
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [artworks, setArtworks] = useState<Artwork[]>(initialArtworks);
  const [categories] = useState(initialCategories);
  const [reviews, setReviews] = useState<CuratorReview[]>(initialReviews);

  // Yalnızca RAM içi hesap listesi (localStorage'a ASLA hesap/oturum/şifre yazılmaz!)
  const [accounts, setAccounts] = useState<RegisteredAccount[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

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
  const [isUploadOpen, setIsUploadOpen] = useState(false);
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

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const navigateTo = (page: ActivePage) => {
    if (page === 'admin' && currentUser?.role !== 'curator') {
      showToast('Küratör paneline yalnızca yetkili Küratör hesapları erişebilir.');
      return;
    }
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
      `Hoş geldiniz, ${fbRes.user.name}! (${
        fbRes.user.role === 'curator'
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
    } catch {}
  };

  const handleArtworkUploaded = (newArtwork: Artwork) => {
    if (currentUser?.role === 'curator') {
      // Baş Küratör doğrudan yayınlayabilir
      setArtworks((prev) => [{ ...newArtwork, views: 0, likes: 0, isCuratorPick: true }, ...prev]);
      setSelectedArtwork(newArtwork);
      showToast(`"${newArtwork.title}" Küratör yetkisiyle doğrudan müzede yayınlandı!`);
      return;
    }

    // Ziyaretçi ve Sanatçı gönderimleri KÜRATÖR ONAY KUYRUĞUNA düşer!
    const submission: PendingSubmission = {
      id: Date.now(),
      artwork: { ...newArtwork, views: 0, likes: 0, isCuratorPick: false },
      submittedByEmail: currentUser?.email || 'bilinmiyor',
      submittedByName: currentUser?.name || 'Üye',
      submittedAt: new Date().toLocaleDateString('tr-TR'),
    };
    savePending([submission, ...pendingSubmissions]);
    showToast(`"${newArtwork.title}" küratör onayına gönderildi! Yetkili onayladıktan sonra müzede yayınlanacaktır.`);
  };

  const handleApproveSubmission = (submissionId: number) => {
    if (currentUser?.role !== 'curator') return;
    const target = pendingSubmissions.find((s) => s.id === submissionId);
    if (!target) return;
    setArtworks((prev) => [target.artwork, ...prev]);
    savePending(pendingSubmissions.filter((s) => s.id !== submissionId));
    showToast(`✓ "${target.artwork.title}" onaylandı ve müzede yayınlandı!`);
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
    setSelectedArtwork({ ...art, views: art.views + 1 });
  };

  const handleLikeArtwork = (id: number) => {
    setLikedIds((prev) => {
      const isAlreadyLiked = prev.includes(id);
      const updated = isAlreadyLiked ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem('nevaart_liked_ids', JSON.stringify(updated));
      } catch {}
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
      } catch {}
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

  const handleLoadMoreFromMuseum = async (searchTerm?: string) => {
    if (isLoadingMoreMuseum) return;
    setIsLoadingMoreMuseum(true);
    try {
      const qParam = searchTerm && searchTerm.trim() ? `&q=${encodeURIComponent(searchTerm.trim())}` : '';
      const skipParam = searchTerm && searchTerm.trim() ? 0 : museumApiSkip;
      const url = `https://openaccess-api.clevelandart.org/api/artworks/?has_image=1&cc0=1&type=Painting&limit=20&skip=${skipParam}${qParam}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('API erişim hatası');
      const data = await res.json();
      const items = (data.data || []).filter((x: any) => x.images?.web?.url && x.title);

      const existingAcc = new Set(artworks.map((a) => a.accessionNumber));
      const cats: Artwork['category'][] = ['illustration', 'street', 'digital', 'architecture', 'concept'];
      let nextId = artworks.reduce((m, a) => Math.max(m, a.id), 0) + 1;

      const newWorks: Artwork[] = [];
      for (const item of items) {
        const acc = item.accession_number || `CMA.${item.id}`;
        if (existingAcc.has(acc)) continue;
        existingAcc.add(acc);
        const artist = item.creators?.[0]?.description?.replace(/\s*\(.*?\)\s*/g, '').trim() || 'Müze Ustası';
        const year = parseInt(item.creation_date_latest || item.creation_date_earliest || '1850', 10) || 1850;
        const cleanRawDesc = (item.wall_description || item.description || '').replace(/<[^>]+>/g, '').trim();
        newWorks.push(enrichArtworkBilingual({
          id: nextId++,
          slug: `cma-${item.id}`,
          accessionNumber: acc,
          title: item.title,
          artist,
          artistBioTr: item.creators?.[0]?.description || `${artist}, Cleveland Museum of Art Koleksiyonu`,
          artistBioEn: item.creators?.[0]?.description || artist,
          category: cats[nextId % cats.length],
          year,
          mediumTr: `${item.technique || 'Oil on canvas'} (Cleveland Museum of Art)`,
          mediumEn: `${item.technique || 'Oil on canvas'} (Cleveland Museum of Art)`,
          dimensions: item.measurements || 'Müze Arşiv Ebatı',
          resolution: 'Cleveland Museum of Art Open Access CC0',
          storyTr: cleanRawDesc || `${artist} tarafından ${item.creation_date || year} döneminde üretilen orijinal müze eseri.`,
          storyEn: cleanRawDesc || `Original CC0 museum artwork created by ${artist} around ${item.creation_date || year}.`,
          technicalDetailsTr: `${item.technique || 'Oil on canvas'} · Envanter: ${acc} · Bölüm: ${item.department || 'Paintings'} (CC0 Açık Erişim).`,
          technicalDetailsEn: `${item.technique || 'Oil on canvas'} · Accession: ${acc} · Department: ${item.department || 'Paintings'} (CC0 Open Access).`,
          imageUrl: item.images.web.url,
          colorPalette: [
            { hex: '#2C3A44', percentage: 35, name: 'Müze Derin Tonu', rgb: [44, 58, 68] },
            { hex: '#8C7A6B', percentage: 35, name: 'Klasik Toprak', rgb: [140, 122, 107] },
            { hex: '#E8E2D9', percentage: 30, name: 'Tuval Alabaster', rgb: [232, 226, 217] }
          ],
          harmonyMoodTr: 'Canlı müze API piksel analizine hazır klasik tonal denge.',
          harmonyMoodEn: 'Authentic tonal balance ready for live pixel extraction.',
          views: 0,
          likes: 0,
          isCuratorPick: false,
          exhibitionLocation: {
            city: 'Cleveland',
            venue: `The Cleveland Museum of Art · ${item.department || 'Paintings'}`,
            lat: 41.509,
            lng: -81.6117
          },
          tags: [artist.toLowerCase(), 'cleveland museum', 'open access cc0', String(year)]
        }));
      }

      if (newWorks.length > 0) {
        setArtworks((prev) => [...prev, ...newWorks]);
        if (!searchTerm) setMuseumApiSkip((s) => s + 20);
        showToast(`🏛️ Müze API'sinden ${newWorks.length} gerçek eser daha eklendi! (Toplam: ${artworks.length + newWorks.length})`);
      } else {
        showToast('Bu aramada yeni eser bulunamadı.');
      }
    } catch {
      showToast('Müze API bağlantısı geçici olarak yanıt vermedi.');
    } finally {
      setIsLoadingMoreMuseum(false);
    }
  };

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
      />

      <main className={`flex-1 ${activePage === 'home' ? '' : 'pt-20 sm:pt-24'}`}>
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
            onOpenAdminPanel={() => navigateTo('admin')}
            onOpenFavorites={() => navigateTo('favorites')}
          />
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
                    ? `Tüm ${artworks.length} Eseri & Renk Filtresini Aç →`
                    : `Explore All ${artworks.length} Works & Colors →`}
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
          onClose={() => setSelectedArtwork(null)}
          onSelectArtwork={handleSelectArtwork}
          onAddReview={handleAddReview}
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
        />
      )}

      {isWhatsAppOpen && (
        <WhatsAppModal
          currentUser={currentUser}
          currentLang={currentLang}
          onClose={() => setIsWhatsAppOpen(false)}
        />
      )}

      {isPdfToolOpen && (
        <PdfToTextModal
          currentLang={currentLang}
          onClose={() => setIsPdfToolOpen(false)}
        />
      )}

      <RimAIBot currentLang={currentLang} artworksCount={artworks.length} />

      {isMapOpen && (
        <ExhibitionMapModal
          currentLang={currentLang}
          onClose={() => setIsMapOpen(false)}
        />
      )}
    </div>
  );
}
