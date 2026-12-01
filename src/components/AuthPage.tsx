import React, { useState, useEffect, useRef } from 'react';
import { User } from '../types';
import { NevaArtLogo } from './NevaArtLogo';
import { STUDIO_AVATAR_PRESETS, processUploadedAvatarImage } from '../data/profileAvatars';
import {
  evaluatePasswordStrength,
  getLoginLockoutRemainingSeconds,
} from '../utils/authSecurity';
import {
  getCurrentFirebaseProvider,
} from '../lib/firebase';
import {
  ArrowLeft,
  ArrowRight,
  User as UserIcon,
  LogOut,
  ShieldCheck,
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  RotateCcw,
  Heart,
  Lock,
  KeyRound,
  Calendar,
  Mail,
  Copy,
  Settings2,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Camera,
  Palette,
  Upload,
} from 'lucide-react';

interface AuthPageProps {
  currentUser: User | null;
  isFounderAccount: boolean;
  currentLang: 'tr' | 'en';
  pendingCount?: number;
  favoritesCount?: number;
  avatarUrl?: string | null;
  onUpdateAvatar?: (url: string | null) => void;
  onBack: () => void;
  onLogin: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<{ ok: boolean; message: string }>;
  onRegister: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; message: string }>;
  onGoogleLogin: () => Promise<{ ok: boolean; message: string }>;
  onChangePassword?: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; message: string }>;
  onResetPassword?: (email: string) => Promise<{ ok: boolean; message: string }>;
  onLogout: () => void;
  onRestoreCuratorRole?: () => void;
  onOpenAdminPanel?: () => void;
  isAdminPanelOpen?: boolean;
  onOpenFavorites?: () => void;
}

const GoogleIcon = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
    <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
    <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
    <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
  </svg>
);

export const AuthPage: React.FC<AuthPageProps> = ({
  currentUser,
  isFounderAccount,
  currentLang,
  pendingCount = 0,
  favoritesCount = 0,
  avatarUrl = null,
  onUpdateAvatar,
  onBack,
  onLogin,
  onRegister,
  onGoogleLogin,
  onChangePassword,
  onResetPassword,
  onLogout,
  onRestoreCuratorRole,
  onOpenAdminPanel,
  isAdminPanelOpen = false,
  onOpenFavorites,
}) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register' | 'reset'>('login');

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Register state
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerConfirm, setRegisterConfirm] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Reset password state
  const [resetEmail, setResetEmail] = useState('');

  // Profile password change state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [showAvatarStudio, setShowAvatarStudio] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUpdateAvatar) return;
    setIsUploadingAvatar(true);
    setErrorMsg(null);
    try {
      const processed = await processUploadedAvatarImage(file);
      onUpdateAvatar(processed);
      setSuccessMsg(
        currentLang === 'tr'
          ? 'Özel profil fotoğrafınız kaydedildi.'
          : 'Custom profile photo saved.'
      );
    } catch {
      setErrorMsg(
        currentLang === 'tr'
          ? 'Fotoğraf işlenemedi. Lütfen JPG, PNG veya WEBP seçin.'
          : 'Could not process image. Please select JPG, PNG, or WEBP.'
      );
    } finally {
      setIsUploadingAvatar(false);
      e.target.value = '';
    }
  };

  // General feedback state
  const [lockoutSec, setLockoutSec] = useState<number>(getLoginLockoutRemainingSeconds());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeProvider = getCurrentFirebaseProvider();

  // Brute-force lockout countdown
  useEffect(() => {
    if (lockoutSec <= 0) return;
    const t = window.setInterval(() => {
      setLockoutSec(getLoginLockoutRemainingSeconds());
    }, 1000);
    return () => window.clearInterval(t);
  }, [lockoutSec]);

  const strength = evaluatePasswordStrength(registerPassword);

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsGoogleSubmitting(true);
    const res = await onGoogleLogin();
    setIsGoogleSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setSuccessMsg(res.message);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    const res = await onLogin(email.trim(), password, rememberMe);
    setIsSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      setLockoutSec(getLoginLockoutRemainingSeconds());
      return;
    }
    setSuccessMsg(res.message);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (registerName.trim().length < 2) {
      setErrorMsg(
        currentLang === 'tr'
          ? 'Lütfen geçerli bir ad soyad girin.'
          : 'Please enter your full name.'
      );
      return;
    }

    if (registerPassword !== registerConfirm) {
      setErrorMsg(
        currentLang === 'tr'
          ? 'Girilen şifreler birbiriyle eşleşmiyor.'
          : 'Passwords do not match.'
      );
      return;
    }

    setIsSubmitting(true);
    const res = await onRegister(registerName.trim(), registerEmail.trim(), registerPassword);
    setIsSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setSuccessMsg(res.message);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onResetPassword) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    const res = await onResetPassword(resetEmail.trim());
    setIsSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setSuccessMsg(res.message);
    setTimeout(() => {
      setActiveTab('login');
    }, 2500);
  };

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onChangePassword) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await onChangePassword(curPass, newPass);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setSuccessMsg(res.message);
    setCurPass('');
    setNewPass('');
    setShowPasswordForm(false);
  };

  // =========================================================================
  // LOGGED-IN FULL-PAGE MUSEUM PROFILE HUB
  // =========================================================================
  if (currentUser) {
    const isCurator = currentUser.role === 'curator';
    const isMember = currentUser.role === 'member';

    const roleLabel = isCurator
      ? currentLang === 'tr'
        ? 'Baş Küratör'
        : 'Chief Curator'
      : isMember
        ? currentLang === 'tr'
          ? 'Kayıtlı Sanatçı'
          : 'Registered Artist'
        : currentLang === 'tr'
          ? 'Ziyaretçi'
          : 'Visitor';

    const initials = currentUser.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase())
      .join('');

    const outerBezelClass = isCurator
      ? 'bg-gradient-to-tr from-red-700 via-rose-500 to-amber-400 shadow-[0_0_28px_rgba(220,38,38,0.45)]'
      : isMember
        ? 'bg-gradient-to-tr from-amber-600 via-[#C59B5F] to-yellow-300 shadow-[0_0_24px_rgba(197,155,95,0.4)]'
        : 'bg-gradient-to-tr from-emerald-600 via-emerald-400 to-teal-300 shadow-[0_0_24px_rgba(16,185,129,0.4)]';

    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-28 pt-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-600 hover:text-black mb-6 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{currentLang === 'tr' ? 'Galeriye Dön' : 'Back to Gallery'}</span>
        </button>

        <div className="bg-[#FAF8F5] border border-[#E8E2D9] rounded-3xl overflow-hidden shadow-xl">
          {/* Luxury Obsidian Profile Banner */}
          <div className="relative bg-gradient-to-br from-[#111113] via-[#1C1B1E] to-[#111113] px-6 sm:px-10 pt-8 pb-16 text-white overflow-hidden">
            <img
              src="/artworks/museum-1.jpg"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity pointer-events-none"
            />
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.22em] text-[#E3C289]">
                <Lock className="w-3 h-3" />
                {currentLang === 'tr' ? 'Doğrulanmış Müze Hesabı' : 'Verified Museum Account'}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider px-3 py-1 rounded-full bg-white/10 border border-white/15 text-stone-200">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                {activeProvider === 'google'
                  ? 'Google OAuth (Firebase)'
                  : 'Firebase E-Posta Oturumu'}
              </span>
            </div>
          </div>

          <div className="px-6 sm:px-10 pb-10 -mt-12 relative z-10 space-y-6">
            {/* Avatar + Identity */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex items-end gap-4">
                <div className="relative shrink-0 group">
                  <button
                    type="button"
                    onClick={() => setShowAvatarStudio((v) => !v)}
                    title={currentLang === 'tr' ? 'Profil Fotoğrafını Değiştir' : 'Change Profile Avatar'}
                    className={`block p-[3.5px] rounded-full ${outerBezelClass} cursor-pointer transition-transform hover:scale-[1.03]`}
                  >
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#141416] border-2 border-[#FAF8F5] text-white flex items-center justify-center font-serif text-3xl font-semibold tracking-wider overflow-hidden relative">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt={currentUser.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        initials || <UserIcon className="w-8 h-8" />
                      )}
                      <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Camera className="w-5 h-5 text-[#E3C289]" />
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAvatarStudio((v) => !v)}
                    aria-label={currentLang === 'tr' ? 'Avatar Seç' : 'Choose Avatar'}
                    className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#161412] hover:bg-black text-[#E3C289] border-2 border-[#FAF8F5] shadow-md flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
                  >
                    <Palette className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="pb-1">
                  <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-stone-900 leading-tight">
                    {currentUser.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-stone-500 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-stone-400" />
                      {currentUser.email}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-stone-400" />
                      {currentUser.joinedDate}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-end flex-wrap">
                <span
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider shadow-xs ${
                    isCurator
                      ? 'bg-red-600 text-white'
                      : isMember
                        ? 'bg-amber-500 text-black'
                        : 'bg-emerald-600 text-white'
                  }`}
                >
                  {roleLabel}
                </span>
              </div>
            </div>

            {/* Artistic Profile Photo & Studio Avatar Gallery */}
            {onUpdateAvatar && (
              <div className={`bg-white border border-[#E8E2D9] rounded-2xl overflow-hidden transition-all ${showAvatarStudio ? 'p-5 shadow-sm' : 'px-5 py-3.5'}`}>
                <button type="button" onClick={() => setShowAvatarStudio((v) => !v)} aria-expanded={showAvatarStudio} className="w-full text-left flex flex-wrap items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-full bg-[#161412] text-[#E3C289] flex items-center justify-center shrink-0">
                      <Palette className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="font-serif text-base font-semibold text-stone-900 leading-tight">
                        {currentLang === 'tr' ? 'NevaArt Sanatsal Profil Avatarı & Fotoğraf' : 'NevaArt Artistic Avatar & Photo'}
                      </h2>
                      <p className="text-[11px] text-stone-500">
                        {currentLang === 'tr'
                          ? 'Sulu boya, Picasso/Kübist, Yıldızlı Fırça, Ukiyo-e veya kendi fotoğrafınızı seçin.'
                          : 'Choose watercolor, Cubist/Picasso, Impressionist, Ukiyo-e, or upload your own photo.'}
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-full border border-stone-200 text-[11px] font-semibold text-stone-600">{showAvatarStudio ? '−' : '+'}</span>
                </button>

                {showAvatarStudio && <div className="mt-4 pt-4 border-t border-stone-100">
                  <div className="flex flex-wrap items-center gap-2 mb-4">
                    <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarFileSelect} className="hidden" />
                    <button type="button" disabled={isUploadingAvatar} onClick={() => avatarInputRef.current?.click()} className="px-3.5 py-2 rounded-full bg-[#111113] hover:bg-stone-800 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#E3C289]" />
                      {isUploadingAvatar ? (currentLang === 'tr' ? 'İşleniyor…' : 'Processing…') : (currentLang === 'tr' ? 'Fotoğraf yükle' : 'Upload photo')}
                    </button>
                    {avatarUrl && <button type="button" onClick={() => onUpdateAvatar(null)} className="px-3 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-medium cursor-pointer">{currentLang === 'tr' ? 'Avatarı sıfırla' : 'Reset avatar'}</button>}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                  {STUDIO_AVATAR_PRESETS.map((preset) => {
                    const isSelected = avatarUrl === preset.url;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onUpdateAvatar(preset.url)}
                        title={`${currentLang === 'tr' ? preset.nameTr : preset.nameEn} · ${currentLang === 'tr' ? preset.styleTr : preset.styleEn}`}
                        className={`group flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#161412] border-[#C59B5F] ring-2 ring-[#C59B5F]/35 text-[#E3C289] shadow-sm'
                            : 'bg-[#FAF8F5] hover:bg-white border-stone-200/80 hover:border-stone-400 text-stone-700'
                        }`}
                      >
                        <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-white shadow-xs group-hover:scale-105 transition-transform">
                          <img
                            src={preset.url}
                            alt={preset.nameTr}
                            className="w-full h-full object-cover"
                          />
                          {isSelected && (
                            <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-[#C59B5F] text-[#111113] flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-medium text-center leading-tight line-clamp-1">
                          {currentLang === 'tr' ? preset.nameTr.split(' ')[0] : preset.nameEn.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                  </div>
                </div>}
              </div>
            )}

            {errorMsg && (
              <div className="p-3.5 bg-red-50 text-red-800 border border-red-200 rounded-2xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="p-3.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl text-xs flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Stats Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => onOpenFavorites && onOpenFavorites()}
                className="bg-white border border-[#E8E2D9] hover:border-stone-400 rounded-2xl p-4 text-left transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between text-stone-400 mb-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider">
                    {currentLang === 'tr' ? 'Favori Koleksiyonum' : 'My Favorites'}
                  </span>
                  <Heart className="w-4 h-4 text-red-500 group-hover:scale-110 transition-transform" />
                </div>
                <div className="font-serif text-3xl font-semibold text-stone-900">
                  {favoritesCount}
                </div>
              </button>

              <div className="bg-white border border-[#E8E2D9] rounded-2xl p-4">
                <div className="flex items-center justify-between text-stone-400 mb-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider">
                    {currentLang === 'tr' ? 'Hesap Güvenliği' : 'Account Security'}
                  </span>
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-sm font-semibold text-stone-900 mt-1">
                  {activeProvider === 'google'
                    ? 'Google OAuth (Firebase Auth)'
                    : 'Firebase Auth (Yerel Depolama Yok)'}
                </div>
              </div>

              <div className="bg-white border border-[#E8E2D9] rounded-2xl p-4">
                <div className="flex items-center justify-between text-stone-400 mb-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider">
                    {currentLang === 'tr' ? 'Yetki Düzeyi' : 'Access Level'}
                  </span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full p-[2px] ${
                      isCurator
                        ? 'bg-gradient-to-tr from-red-700 via-rose-500 to-amber-400'
                        : isMember
                          ? 'bg-gradient-to-tr from-amber-600 via-[#C59B5F] to-yellow-300'
                          : 'bg-gradient-to-tr from-emerald-600 via-emerald-400 to-teal-300'
                    }`}
                  >
                    <span className="block w-full h-full rounded-full bg-white" />
                  </span>
                </div>
                <div className="text-sm font-semibold text-stone-900 mt-1">{roleLabel}</div>
              </div>
            </div>

            {/* Küratör Paneli Card */}
            {isCurator && onOpenAdminPanel && (
              <div className="bg-[#111113] text-white rounded-2xl p-5 sm:p-6 border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-[#C59B5F]" />
                    <h2 className="text-sm font-semibold uppercase tracking-[0.14em]">
                      {currentLang === 'tr' ? 'Küratör Yönetim Paneli' : 'Curator Management Panel'}
                    </h2>
                    {pendingCount > 0 && (
                      <span className="bg-red-600 text-white text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full">
                        {pendingCount} {currentLang === 'tr' ? 'Onay Bekliyor' : 'Pending'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-400 max-w-xl leading-relaxed">
                    {currentLang === 'tr'
                      ? 'Sanatçıların gönderdiği eserleri inceleyin, kullanıcı rollerini atayın ve müze vitrinini yönetin.'
                      : 'Review submitted artworks, assign user roles, and manage museum highlights.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenAdminPanel}
                  className="shrink-0 py-3 px-5 bg-white hover:bg-stone-100 text-[#111113] text-xs font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <span>{isAdminPanelOpen ? (currentLang === 'tr' ? 'Paneli Kapat' : 'Close Panel') : (currentLang === 'tr' ? 'Profilde Aç' : 'Open in Profile')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Founder Curator Instant Role Restore */}
            {isFounderAccount && !isCurator && onRestoreCuratorRole && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-amber-950 leading-relaxed">
                  Şu an <strong>{roleLabel}</strong> rolünü test ediyorsunuz.
                </p>
                <button
                  type="button"
                  onClick={onRestoreCuratorRole}
                  className="shrink-0 py-2.5 px-4 bg-[#111113] hover:bg-stone-800 text-amber-300 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Baş Küratör Yetkisine Geri Dön</span>
                </button>
              </div>
            )}

            {/* Password Change + Curator Google OAuth Config */}
            <div className="grid grid-cols-1 gap-4">
              {onChangePassword && (
                <div className="bg-white border border-[#E8E2D9] rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPasswordForm((v) => !v);
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="w-full px-5 py-4 text-xs font-semibold text-stone-900 hover:bg-stone-50 flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#9A7137]" />
                      <span>{currentLang === 'tr' ? 'Şifremi Güncelle' : 'Change Password'}</span>
                    </span>
                    <span className="text-sm font-mono text-stone-400">
                      {showPasswordForm ? '−' : '+'}
                    </span>
                  </button>
                  {showPasswordForm && (
                    <form
                      onSubmit={handlePasswordChangeSubmit}
                      className="px-5 pb-5 pt-2 space-y-3 border-t border-stone-100"
                    >
                      <input
                        type="password"
                        required
                        value={curPass}
                        onChange={(e) => setCurPass(e.target.value)}
                        placeholder={currentLang === 'tr' ? 'Mevcut şifreniz' : 'Current password'}
                        className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8F5] border border-stone-200 rounded-xl outline-none focus:border-black"
                      />
                      <input
                        type="password"
                        required
                        value={newPass}
                        onChange={(e) => setNewPass(e.target.value)}
                        placeholder={
                          currentLang === 'tr'
                            ? 'Yeni şifre (8+ karakter, B/k harf + rakam)'
                            : 'New password (8+ chars, upper/lower/num)'
                        }
                        className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8F5] border border-stone-200 rounded-xl outline-none focus:border-black"
                      />
                      <button
                        type="submit"
                        className="w-full py-2.5 bg-[#111113] hover:bg-stone-800 text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
                      >
                        {currentLang === 'tr' ? 'Şifreyi Güncelle' : 'Update Password'}
                      </button>
                    </form>
                  )}
                </div>
              )}

            </div>

            {/* Sign Out */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E8E2D9]">
              <button
                type="button"
                onClick={onBack}
                className="w-full sm:w-auto px-5 py-2.5 bg-white hover:bg-stone-100 text-stone-800 border border-stone-200 text-xs font-semibold rounded-xl cursor-pointer transition-colors"
              >
                {currentLang === 'tr' ? 'Sergiyi Keşfetmeye Devam Et' : 'Continue Exploring'}
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="w-full sm:w-auto px-6 py-2.5 bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>{currentLang === 'tr' ? 'Güvenli Çıkış Yap' : 'Sign Out Securely'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // FULL-PAGE LUXURY MUSEUM SIGN-IN / REGISTER / RESET PASSWORD PAGE
  // =========================================================================
  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-28 pt-2 sm:pt-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-600 hover:text-black mb-5 cursor-pointer transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{currentLang === 'tr' ? 'Galeriye Dön' : 'Back to Gallery'}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-[#E8E2D9] shadow-2xl bg-white">
        {/* LEFT EDITORIAL SHOWCASE COLUMN */}
        <div className="lg:col-span-5 relative bg-[#111113] text-white p-7 sm:p-9 flex flex-col justify-between overflow-hidden min-h-[220px] lg:min-h-[600px]">
          <img
            src="/artworks/museum-1.jpg"
            alt="NevaArt Digital Museum"
            className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105 pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111113] via-[#111113]/75 to-[#111113]/45 pointer-events-none" />

          {/* Top Brand */}
          <div className="relative z-10 flex items-center gap-3">
            <NevaArtLogo theme="dark" size="sm" />
            <div>
              <span className="font-serif text-xl font-semibold tracking-[0.14em] uppercase block leading-none">
                NevaArt
              </span>
              <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-[#E3C289] block mt-1">
                {currentLang === 'tr' ? 'Dijital Sanat Müzesi' : 'Digital Art Museum'}
              </span>
            </div>
          </div>

          {/* Center Editorial Manifesto */}
          <div className="relative z-10 my-6 lg:my-0 space-y-4">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#E3C289] bg-white/10 border border-white/15 px-3 py-1 rounded-full">
              <Lock className="w-3 h-3" />
              {currentLang === 'tr' ? 'Güvenli Üye Portalı' : 'Secure Member Portal'}
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight text-white">
              {currentLang === 'tr'
                ? 'Kişisel Sanat Arşivinize Güvenle Erişin'
                : 'Access Your Personal Art Archive'}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              {currentLang === 'tr'
                ? 'Favori başyapıtlarınızı kaydedin, kendi eserlerinizi küratör onayına sunun ve dünya müzelerinin açık erişim koleksiyonunu keşfedin.'
                : 'Save favorite masterpieces, submit your works for curatorial review, and explore open-access world collections.'}
            </p>
          </div>

          {/* Bottom Security Features */}
          <div className="relative z-10 hidden lg:grid grid-cols-1 gap-2.5 pt-6 border-t border-white/15 text-xs text-stone-300">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#E3C289] shrink-0" />
              <span>
                {currentLang === 'tr'
                  ? 'SHA-256 tuzlu parola şifreleme & kaba kuvvet koruması'
                  : 'SHA-256 salted hashing & brute-force lockout'}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {currentLang === 'tr'
                  ? 'Gerçek Google OAuth 2.0 JWT kimlik doğrulama desteği'
                  : 'Genuine Google OAuth 2.0 JWT verification support'}
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT FORM COLUMN */}
        <div className="lg:col-span-7 p-6 sm:p-10 bg-white flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            {/* Form Heading */}
            <div className="mb-6">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111113]">
                {activeTab === 'login'
                  ? currentLang === 'tr'
                    ? 'Oturum Aç'
                    : 'Sign In'
                  : activeTab === 'register'
                    ? currentLang === 'tr'
                      ? 'Müze Hesabı Oluştur'
                      : 'Create Museum Account'
                    : currentLang === 'tr'
                      ? 'Şifre Sıfırlama'
                      : 'Reset Password'}
              </h2>
              <p className="text-xs text-stone-500 mt-1">
                {activeTab === 'login'
                  ? currentLang === 'tr'
                    ? 'E-posta adresiniz ve şifrenizle veya Google hesabınızla giriş yapın.'
                    : 'Sign in with your email and password or your verified Google account.'
                  : activeTab === 'register'
                    ? currentLang === 'tr'
                      ? 'Güçlü bir parola belirleyerek hemen üye olun.'
                      : 'Choose a strong password to create your membership.'
                    : currentLang === 'tr'
                      ? 'Kayıtlı e-posta adresiniz için yeni bir güvenli şifre belirleyin.'
                      : 'Set a new secure password for your registered email.'}
              </p>
            </div>

            {/* Segmented Login / Register Tabs */}
            {activeTab !== 'reset' && (
              <div className="grid grid-cols-2 p-1 bg-stone-100 rounded-xl mb-5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('login');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`py-2.5 rounded-lg font-semibold transition-all cursor-pointer ${
                    activeTab === 'login'
                      ? 'bg-white text-[#111113] shadow-xs'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  {currentLang === 'tr' ? 'Giriş Yap' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('register');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`py-2.5 rounded-lg font-semibold transition-all cursor-pointer ${
                    activeTab === 'register'
                      ? 'bg-white text-[#111113] shadow-xs'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  {currentLang === 'tr' ? 'Kayıt Ol' : 'Register'}
                </button>
              </div>
            )}

            {/* Alerts */}
            {errorMsg && (
              <div className="mb-4 p-3.5 bg-red-50 text-red-800 border border-red-200 rounded-xl text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {lockoutSec > 0 && (
              <div className="mb-4 p-3.5 bg-amber-50 text-amber-950 border border-amber-200 rounded-xl text-xs flex items-center gap-2 font-mono">
                <Lock className="w-4 h-4 shrink-0 text-amber-700" />
                <span>
                  {currentLang === 'tr'
                    ? `Güvenlik kilidi aktif: ${lockoutSec} sn`
                    : `Security lockout active: ${lockoutSec}s`}
                </span>
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs flex items-start gap-2">
                <Check className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* FIREBASE GOOGLE AUTH BUTTON */}
            {activeTab !== 'reset' && (
              <div className="mb-5">
                <button
                  type="button"
                  onClick={handleGoogleClick}
                  disabled={isSubmitting || isGoogleSubmitting}
                  className="w-full py-3 px-4 bg-white hover:bg-stone-50 border border-stone-300 hover:border-stone-400 text-stone-800 text-xs font-semibold rounded-full transition-all cursor-pointer flex items-center justify-center gap-2.5 shadow-2xs hover:shadow-xs active:scale-[0.99] disabled:opacity-50"
                >
                  <GoogleIcon />
                  <span>
                    {isGoogleSubmitting
                      ? currentLang === 'tr'
                        ? 'Google Hesabı Doğrulanıyor...'
                        : 'Authenticating with Google...'
                      : activeTab === 'register'
                        ? currentLang === 'tr'
                          ? 'Google ile Hızlı Kayıt Ol'
                          : 'Sign up with Google'
                        : currentLang === 'tr'
                          ? 'Google ile Giriş Yap'
                          : 'Continue with Google'}
                  </span>
                </button>
                <div className="flex items-center justify-center gap-1.5 mt-2 text-[10px] font-mono text-stone-600">
                  <ShieldCheck className="w-3 h-3 text-emerald-700" />
                  <span>Firebase Authentication ile korunur</span>
                </div>

                {/* Divider */}
                <div className="relative my-5">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-stone-200" />
                  </div>
                  <div className="relative flex justify-center text-[10px]">
                    <span className="px-3 bg-white text-stone-500 font-mono uppercase tracking-wider">
                      {currentLang === 'tr' ? 'veya e-posta ile devam et' : 'or continue with email'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* LOGIN FORM */}
            {activeTab === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    {currentLang === 'tr' ? 'E-Posta Adresi' : 'Email Address'}
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="eposta@adresiniz.com"
                    className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] focus:bg-white border border-stone-300 rounded-xl outline-none focus:border-black transition-colors"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-stone-700">
                      {currentLang === 'tr' ? 'Şifre' : 'Password'}
                    </label>
                    {onResetPassword && (
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(email);
                          setActiveTab('reset');
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        className="text-[11px] font-medium text-amber-800 hover:underline cursor-pointer"
                      >
                        {currentLang === 'tr' ? 'Şifremi Unuttum' : 'Forgot password?'}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={currentLang === 'tr' ? 'Şifrenizi girin' : 'Enter your password'}
                      className="w-full pl-4 pr-11 py-2.5 text-sm bg-[#FAF8F5] focus:bg-white border border-stone-300 rounded-xl outline-none focus:border-black transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-stone-300 accent-black"
                  />
                  <span>
                    {currentLang === 'tr' ? '7 gün boyunca oturumumu açık tut' : 'Keep me signed in for 7 days'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={isSubmitting || lockoutSec > 0}
                  className="w-full py-3 bg-[#111113] hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-colors cursor-pointer shadow-md"
                >
                  {lockoutSec > 0
                    ? `${lockoutSec} sn bekleyin...`
                    : isSubmitting
                      ? currentLang === 'tr'
                        ? 'Doğrulanıyor...'
                        : 'Verifying...'
                      : currentLang === 'tr'
                        ? 'Güvenli Giriş Yap'
                        : 'Sign In Securely'}
                </button>
              </form>
            )}

            {/* REGISTER FORM */}
            {activeTab === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {currentLang === 'tr' ? 'Ad Soyad' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={registerName}
                    onChange={(e) => setRegisterName(e.target.value)}
                    placeholder={currentLang === 'tr' ? 'Adınız Soyadınız' : 'Your full name'}
                    className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] focus:bg-white border border-stone-300 rounded-xl outline-none focus:border-black transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {currentLang === 'tr' ? 'E-Posta Adresi' : 'Email Address'}
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={registerEmail}
                    onChange={(e) => setRegisterEmail(e.target.value)}
                    placeholder="eposta@adresiniz.com"
                    className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] focus:bg-white border border-stone-300 rounded-xl outline-none focus:border-black transition-colors"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-stone-700">
                      {currentLang === 'tr' ? 'Şifre' : 'Password'}
                    </label>
                    {registerPassword && (
                      <span
                        className={`text-[10px] font-mono font-bold ${
                          strength.score >= 4
                            ? 'text-emerald-700'
                            : strength.score >= 2
                              ? 'text-amber-700'
                              : 'text-red-600'
                        }`}
                      >
                        {currentLang === 'tr' ? strength.labelTr : strength.labelEn}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value)}
                      placeholder={
                        currentLang === 'tr'
                          ? 'En az 8 karakter, B/k harf ve rakam'
                          : '8+ chars, upper, lower, number'
                      }
                      className="w-full pl-4 pr-11 py-2.5 text-sm bg-[#FAF8F5] focus:bg-white border border-stone-300 rounded-xl outline-none focus:border-black transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    >
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {registerPassword && (
                    <div className="mt-2 space-y-1.5">
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-1 rounded-full transition-colors ${
                              strength.score >= step
                                ? strength.score >= 4
                                  ? 'bg-emerald-500'
                                  : strength.score >= 2
                                    ? 'bg-amber-500'
                                    : 'bg-red-500'
                                : 'bg-stone-200'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] font-mono text-stone-500">
                        <span className={strength.requirements.length ? 'text-emerald-700' : ''}>
                          {strength.requirements.length ? '✓' : '·'} 8+ karakter
                        </span>
                        <span className={strength.requirements.upper ? 'text-emerald-700' : ''}>
                          {strength.requirements.upper ? '✓' : '·'} Büyük harf
                        </span>
                        <span className={strength.requirements.lower ? 'text-emerald-700' : ''}>
                          {strength.requirements.lower ? '✓' : '·'} Küçük harf
                        </span>
                        <span className={strength.requirements.number ? 'text-emerald-700' : ''}>
                          {strength.requirements.number ? '✓' : '·'} Rakam
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {currentLang === 'tr' ? 'Şifre Tekrar' : 'Confirm Password'}
                  </label>
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={registerConfirm}
                    onChange={(e) => setRegisterConfirm(e.target.value)}
                    placeholder={currentLang === 'tr' ? 'Şifrenizi tekrar girin' : 'Re-enter your password'}
                    className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] focus:bg-white border border-stone-300 rounded-xl outline-none focus:border-black transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !strength.isValid}
                  className="w-full py-3 bg-[#111113] hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-colors cursor-pointer shadow-md"
                >
                  {isSubmitting
                    ? currentLang === 'tr'
                      ? 'Hesap Oluşturuluyor...'
                      : 'Creating Account...'
                    : currentLang === 'tr'
                      ? 'Güvenli Hesap Oluştur'
                      : 'Create Secure Account'}
                </button>
              </form>
            )}

            {/* RESET PASSWORD FORM (Firebase Reset Link) */}
            {activeTab === 'reset' && (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    {currentLang === 'tr' ? 'Kayıtlı E-Posta Adresiniz' : 'Registered Email Address'}
                  </label>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="eposta@adresiniz.com"
                    className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] focus:bg-white border border-stone-300 rounded-xl outline-none focus:border-black"
                  />
                  <p className="text-[11px] text-stone-500 mt-2 leading-relaxed">
                    {currentLang === 'tr'
                      ? 'Firebase Authentication tarafından e-posta adresinize güvenli şifre sıfırlama bağlantısı gönderilecektir.'
                      : 'Firebase Authentication will send a secure password reset link to your inbox.'}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('login');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="px-4 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl cursor-pointer transition-colors"
                  >
                    {currentLang === 'tr' ? 'Vazgeç' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !resetEmail.trim()}
                    className="flex-1 py-3 bg-[#111113] hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-semibold uppercase tracking-wider rounded-xl cursor-pointer transition-colors"
                  >
                    {isSubmitting
                      ? currentLang === 'tr'
                        ? 'Gönderiliyor...'
                        : 'Sending...'
                      : currentLang === 'tr'
                        ? 'Sıfırlama Bağlantısı Gönder'
                        : 'Send Reset Link'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
