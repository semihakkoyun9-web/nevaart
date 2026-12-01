import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Send,
  Eye,
  EyeOff,
  History,
  MessageSquarePlus,
  Trash2,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Shuffle,
  Sparkles,
  Palette,
  Scale,
  Heart,
  MapPin,
  ArrowUpRight,
  Search,
  ChevronLeft,
} from 'lucide-react';
import { Artwork } from '../types';
import { ActivePage } from './Header';
import { getLocalizedArtwork } from '../utils/artworkLocalization';
import { isNevaArtExclusiveArtwork } from '../utils/artworkOrigin';
import {
  RimAIScreenSnapshot,
  buildRimAISystemPrompt,
  buildLocalCuratorFallback,
  detectRecommendedArtworksForReply,
  getActiveScreenLabel,
} from '../utils/rimAiEngine';

export interface RimAIBotProps {
  currentLang: 'tr' | 'en';
  artworks: Artwork[];
  activePage: ActivePage;
  selectedArtwork: Artwork | null;
  previousArtwork: Artwork | null;
  likedIds: number[];
  isMapOpen: boolean;
  isSearchOpen: boolean;
  isUploadOpen: boolean;
  openSignal?: number;
  onSelectArtwork: (artwork: Artwork) => void;
  onNavigate: (page: ActivePage) => void;
  onOpenMap: () => void;
  onOpenUpload: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  artworkContextId?: number;
  artworkContextTitle?: string;
  recommendedIds?: number[];
}

interface RimChatSession {
  id: string;
  title: string;
  updatedAt: string;
  artworkContextTitle?: string;
  messages: ChatMessage[];
}

const RIMAI_API_URL = 'https://rimai-lime.vercel.app/api/chat';
const RIMAI_HISTORY_KEY = 'nevaart_rimai_sessions_v1';
const MAX_STORED_SESSIONS = 30;

/**
 * RimAI orijinal SVG logosu — şekil birebir korunmuş, renkler NevaArt müze temasına
 * (Oniks #111113 + Antik Müze Altını #E3C289 / #C59B5F / #9A7137 + Fildişi #FAF8F5) uyarlanmıştır.
 */
const RimAINevaLogo: React.FC<{ className?: string }> = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="neva-rw-ring" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F3DEB3" />
        <stop offset="50%" stopColor="#C59B5F" />
        <stop offset="100%" stopColor="#8C622B" />
      </linearGradient>
      <linearGradient id="neva-rw-core" x1="20" y1="16" x2="46" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FAF8F5" />
        <stop offset="55%" stopColor="#E3C289" />
        <stop offset="100%" stopColor="#C59B5F" />
      </linearGradient>
      <radialGradient id="neva-rw-glow" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stopColor="#9A7137" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#111113" stopOpacity="1" />
      </radialGradient>
    </defs>
    <rect x="4" y="4" width="56" height="56" rx="18" fill="url(#neva-rw-glow)" />
    <rect x="5.5" y="5.5" width="53" height="53" rx="16.5" stroke="url(#neva-rw-ring)" strokeWidth="2.5" />
    <path
      d="M15 21C19 14.5 26 11 34 11.5C43 12 50 18.5 51.5 27.5"
      stroke="#E3C289"
      strokeOpacity="0.6"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M21 46V19H34.5C39.8 19 43.5 22.2 43.5 27.2C43.5 31.1 41.1 33.9 37.3 34.9L44.5 46H38.1L31.7 35.6H26.4V46H21ZM26.4 31H33.9C36.6 31 38.2 29.6 38.2 27.3C38.2 25 36.6 23.6 33.9 23.6H26.4V31Z"
      fill="url(#neva-rw-core)"
    />
    <circle cx="48" cy="17" r="3" fill="#E3C289" />
  </svg>
);

function createWelcomeMessage(lang: 'tr' | 'en'): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    role: 'assistant',
    timestamp: new Date().toISOString(),
    content:
      lang === 'tr'
        ? 'Merhaba! Ben RimAI — ekranınızı canlı görebilen NevaArt baş küratörünüz. Herhangi bir eseri açıp ayrıntı vermeden "Bunun hakkında ne düşünüyorsun?" demeniz yeterli; anında özetleyip yorumlayabilir, renk analizi yapabilir veya benzer başyapıtlar önerebilirim.'
        : 'Hello! I am RimAI — your screen-aware NevaArt Chief Curator. Open any artwork and simply ask "What do you think about this?" for an instant summary, critique, palette analysis, or tailored recommendations.',
  };
}

function loadSavedSessions(): RimChatSession[] {
  try {
    const raw = localStorage.getItem(RIMAI_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistSessions(sessions: RimChatSession[]) {
  try {
    localStorage.setItem(RIMAI_HISTORY_KEY, JSON.stringify(sessions.slice(0, MAX_STORED_SESSIONS)));
  } catch {}
}

function formatShortTime(iso: string, lang: 'tr' | 'en'): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const RimAIBot: React.FC<RimAIBotProps> = ({
  currentLang,
  artworks,
  activePage,
  selectedArtwork,
  previousArtwork,
  likedIds,
  isMapOpen,
  isSearchOpen,
  isUploadOpen,
  openSignal = 0,
  onSelectArtwork,
  onNavigate,
  onOpenMap,
  onOpenUpload,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'chat' | 'history'>('chat');
  const [screenVisionEnabled, setScreenVisionEnabled] = useState(true);
  const [input, setInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const [sessions, setSessions] = useState<RimChatSession[]>(() => loadSavedSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>(() => `sess-${Date.now()}`);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage(currentLang)]);

  const listRef = useRef<HTMLDivElement>(null);
  const artworkById = useMemo(() => new Map(artworks.map((a) => [a.id, a])), [artworks]);

  // External open trigger (e.g. from ArtworkDetailModal "RimAI'ye Sor" button)
  useEffect(() => {
    if (openSignal > 0) {
      setIsOpen(true);
      setViewMode('chat');
    }
  }, [openSignal]);

  // Stop speech when closing or unmounting
  useEffect(() => {
    if (!isOpen && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (listRef.current && viewMode === 'chat') {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isOpen, isBusy, viewMode]);

  const screenSnapshot: RimAIScreenSnapshot = useMemo(
    () => ({
      currentLang,
      activePage,
      selectedArtwork,
      previousArtwork,
      artworks,
      likedIds,
      isMapOpen,
      isSearchOpen,
      isUploadOpen,
      screenVisionEnabled,
    }),
    [
      currentLang,
      activePage,
      selectedArtwork,
      previousArtwork,
      artworks,
      likedIds,
      isMapOpen,
      isSearchOpen,
      isUploadOpen,
      screenVisionEnabled,
    ]
  );

  // Save active conversation into persistent history whenever there is at least 1 user message
  const syncSessionToHistory = (
    nextMessages: ChatMessage[],
    sessionId: string,
    artworkTitle?: string
  ) => {
    const firstUser = nextMessages.find((m) => m.role === 'user');
    if (!firstUser) return;

    const cleanTitle = artworkTitle
      ? `${artworkTitle.slice(0, 32)} — ${firstUser.content.slice(0, 24)}`
      : firstUser.content.slice(0, 52);

    setSessions((prev) => {
      const existing = prev.find((s) => s.id === sessionId);
      const updated: RimChatSession = {
        id: sessionId,
        title: existing?.title || cleanTitle,
        updatedAt: new Date().toISOString(),
        artworkContextTitle: artworkTitle || existing?.artworkContextTitle,
        messages: nextMessages.slice(-40),
      };
      const merged = [updated, ...prev.filter((s) => s.id !== sessionId)].slice(0, MAX_STORED_SESSIONS);
      persistSessions(merged);
      return merged;
    });
  };

  const sendPrompt = async (
    rawText: string,
    overrideSnapshot?: RimAIScreenSnapshot
  ) => {
    const prompt = rawText.trim();
    if (!prompt || isBusy) return;

    const snap = overrideSnapshot || screenSnapshot;
    const activeLocTitle = snap.selectedArtwork
      ? getLocalizedArtwork(snap.selectedArtwork, currentLang).title
      : undefined;

    // Handle direct site navigation intents naturally alongside AI reply
    const lower = prompt.toLowerCase();
    if (/(haritayı aç|müze haritası.*aç|open.*map)/i.test(lower)) {
      onOpenMap();
    } else if (/(eser yayınla.*aç|yeni eser yükle|open.*upload)/i.test(lower)) {
      onOpenUpload();
    } else if (/(sözler sayfası.*git|sanat sözleri.*aç|open.*quotes)/i.test(lower)) {
      onNavigate('quotes');
    } else if (/(koleksiyon.*aç|koleksiyona git|open.*collection)/i.test(lower)) {
      onNavigate('collection');
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: new Date().toISOString(),
      artworkContextId: snap.screenVisionEnabled ? snap.selectedArtwork?.id : undefined,
      artworkContextTitle: snap.screenVisionEnabled ? activeLocTitle : undefined,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setViewMode('chat');
    setInput('');
    setIsBusy(true);

    syncSessionToHistory(nextHistory, activeSessionId, activeLocTitle);

    const systemContext = buildRimAISystemPrompt(snap);
    const recommendedArtworks = detectRecommendedArtworksForReply(prompt, snap);

    let replyText = '';
    try {
      const res = await fetch(RIMAI_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          system_prompt: systemContext,
          history: nextHistory.slice(-10).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      replyText = String(data.reply || '')
        .replace(/\[ACTION:[^\]]+\]/gi, '')
        .trim();
      if (!replyText) {
        replyText = buildLocalCuratorFallback(prompt, snap);
      }
    } catch {
      replyText = buildLocalCuratorFallback(prompt, snap);
    } finally {
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: replyText,
        timestamp: new Date().toISOString(),
        artworkContextId: snap.screenVisionEnabled ? snap.selectedArtwork?.id : undefined,
        artworkContextTitle: snap.screenVisionEnabled ? activeLocTitle : undefined,
        recommendedIds: recommendedArtworks.length ? recommendedArtworks.map((a) => a.id) : undefined,
      };
      const finalMessages = [...nextHistory, assistantMsg];
      setMessages(finalMessages);
      syncSessionToHistory(finalMessages, activeSessionId, activeLocTitle);
      setIsBusy(false);
    }
  };

  // Expanded Tool: Pick a random masterpiece, open it on screen, and immediately summarize & critique it!
  const handleRandomArtworkReview = () => {
    if (!artworks.length || isBusy) return;
    const pool = artworks.filter((a) => a.id !== selectedArtwork?.id);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || artworks[0];
    onSelectArtwork(chosen);

    const updatedSnapshot: RimAIScreenSnapshot = {
      ...screenSnapshot,
      selectedArtwork: chosen,
      previousArtwork: selectedArtwork || previousArtwork,
      screenVisionEnabled: true,
    };
    setScreenVisionEnabled(true);
    const loc = getLocalizedArtwork(chosen, currentLang);
    sendPrompt(
      currentLang === 'tr'
        ? `Rastgele "${loc.title}" eserini açtım. Bunun hakkında ne düşünüyorsun? Kısaca özet geç.`
        : `I just opened "${loc.title}" at random. What do you think about it? Give me a concise summary.`,
      updatedSnapshot
    );
  };

  const handleNewChat = () => {
    setActiveSessionId(`sess-${Date.now()}`);
    setMessages([createWelcomeMessage(currentLang)]);
    setViewMode('chat');
  };

  const handleLoadSession = (session: RimChatSession) => {
    setActiveSessionId(session.id);
    setMessages(session.messages);
    setViewMode('chat');
  };

  const handleDeleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== sessionId);
      persistSessions(next);
      return next;
    });
    if (sessionId === activeSessionId) {
      handleNewChat();
    }
  };

  const handleClearAllHistory = () => {
    setSessions([]);
    persistSessions([]);
    handleNewChat();
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((curr) => (curr === msg.id ? null : curr)), 1800);
    } catch {}
  };

  const handleSpeakMessage = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = msg.content.replace(/[*#•✦🎨✨⚖️🏛️]/g, '');
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = currentLang === 'tr' ? 'tr-TR' : 'en-US';
    utter.rate = 1.02;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const filteredSessions = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.artworkContextTitle || '').toLowerCase().includes(q) ||
        s.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [sessions, historySearch]);

  const activeArtworkLoc = selectedArtwork
    ? getLocalizedArtwork(selectedArtwork, currentLang)
    : null;

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-[75] flex flex-col items-end">
      {/* Chat Drawer */}
      {isOpen && (
        <div className="mb-3 w-[360px] sm:w-[410px] max-w-[calc(100vw-24px)] h-[560px] max-h-[76vh] rounded-3xl overflow-hidden flex flex-col bg-[#FAF8F5]/98 backdrop-blur-2xl border border-[#C59B5F]/50 shadow-[0_24px_64px_rgba(17,17,19,0.48)] animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Obsidian & Gold Museum Header */}
          <div className="bg-[#111113] text-white px-4 py-3 flex items-center justify-between gap-2 border-b border-[#C59B5F]/35 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 shrink-0">
                <RimAINevaLogo />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-serif text-base font-semibold tracking-wide text-white leading-none">
                    Rim<span className="text-[#E3C289]">AI</span>
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${screenVisionEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-stone-500'}`}
                  />
                </div>
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#E3C289]/85 block mt-0.5 truncate">
                  {screenVisionEnabled
                    ? (currentLang === 'tr' ? 'Ekran Gören Baş Küratör' : 'Screen-Aware Curator')
                    : (currentLang === 'tr' ? 'NevaArt Müze Rehberi' : 'NevaArt Museum Guide')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {/* Toggle Screen Vision */}
              <button
                type="button"
                onClick={() => setScreenVisionEnabled((v) => !v)}
                title={
                  screenVisionEnabled
                    ? (currentLang === 'tr' ? 'Ekran Görüşü Açık (Kapatmak için tıkla)' : 'Screen Vision ON')
                    : (currentLang === 'tr' ? 'Ekran Görüşü Kapalı (Açmak için tıkla)' : 'Screen Vision OFF')
                }
                className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  screenVisionEnabled
                    ? 'text-emerald-400 bg-emerald-500/15 hover:bg-emerald-500/25'
                    : 'text-stone-400 hover:text-white hover:bg-white/10'
                }`}
              >
                {screenVisionEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>

              {/* Chat History Toggle */}
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === 'history' ? 'chat' : 'history'))}
                title={currentLang === 'tr' ? 'Sohbet Geçmişi' : 'Chat History'}
                className={`relative h-7 px-2 rounded-full flex items-center gap-1 cursor-pointer transition-colors text-[10px] font-mono ${
                  viewMode === 'history'
                    ? 'bg-[#C59B5F] text-[#111113] font-bold'
                    : 'text-stone-300 hover:text-[#E3C289] hover:bg-white/10'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                {sessions.length > 0 && <span>{sessions.length}</span>}
              </button>

              {/* New Chat */}
              <button
                type="button"
                onClick={handleNewChat}
                title={currentLang === 'tr' ? 'Yeni Sohbet' : 'New Chat'}
                className="w-7 h-7 rounded-full flex items-center justify-center text-stone-400 hover:text-[#E3C289] hover:bg-white/10 cursor-pointer transition-colors"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
              </button>

              {/* Close */}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={currentLang === 'tr' ? 'Kapat' : 'Close'}
                className="w-7 h-7 rounded-full flex items-center justify-center text-stone-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* LIVE SCREEN-AWARENESS STRIP */}
          {viewMode === 'chat' && (
            <div className="px-3.5 py-2 bg-[#1A1714] text-[#FAF6EE] border-b border-[#C59B5F]/25 shrink-0">
              {screenVisionEnabled && selectedArtwork && activeArtworkLoc ? (
                <div className="flex items-center gap-2.5">
                  <img
                    src={selectedArtwork.imageUrl}
                    alt={activeArtworkLoc.title}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-lg object-cover border border-[#C59B5F]/50 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-mono uppercase tracking-wider text-emerald-400">
                        ● {currentLang === 'tr' ? 'Ekranda Görülüyor' : 'On Screen Now'}
                      </span>
                      {isNevaArtExclusiveArtwork(selectedArtwork) && (
                        <span className="text-[9px] font-mono text-[#E3C289]">✦ NevaArt</span>
                      )}
                    </div>
                    <p className="text-xs font-serif font-semibold text-white truncate">
                      {activeArtworkLoc.title}
                    </p>
                    <div className="flex items-center gap-1.5 text-[10px] text-stone-400">
                      <span className="truncate">
                        {selectedArtwork.artist} · {selectedArtwork.year}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {selectedArtwork.colorPalette.slice(0, 4).map((c, idx) => (
                          <span
                            key={idx}
                            className="w-2 h-2 rounded-full border border-white/25"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-stone-300 truncate">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${screenVisionEnabled ? 'bg-emerald-400' : 'bg-stone-500'}`} />
                    <span className="truncate">
                      {screenVisionEnabled
                        ? `${currentLang === 'tr' ? 'Ekran:' : 'Screen:'} ${getActiveScreenLabel(screenSnapshot)}`
                        : (currentLang === 'tr' ? 'Ekran algılama duraklatıldı' : 'Screen vision paused')}
                    </span>
                  </span>
                  <span className="text-[#E3C289] shrink-0">
                    {artworks.length} {currentLang === 'tr' ? 'Eser' : 'Works'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* BODY: HISTORY VIEW vs CHAT VIEW */}
          {viewMode === 'history' ? (
            <div className="flex-1 flex flex-col overflow-hidden bg-[#FAF8F5]">
              <div className="p-3 bg-white border-b border-[#E8E2D9] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('chat')}
                  className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
                  aria-label="Geri"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder={currentLang === 'tr' ? 'Geçmiş sohbetlerde ara...' : 'Search chat history...'}
                    className="w-full pl-8 pr-3 py-1.5 bg-[#FAF8F5] border border-[#E8E2D9] rounded-full text-xs outline-none focus:border-[#111113]"
                  />
                </div>
                {sessions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllHistory}
                    className="text-[10px] font-mono text-red-600 hover:underline px-1.5 cursor-pointer shrink-0"
                  >
                    {currentLang === 'tr' ? 'Tümünü Sil' : 'Clear All'}
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {filteredSessions.length === 0 ? (
                  <div className="py-14 text-center px-4">
                    <History className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                    <p className="font-serif text-base text-stone-700">
                      {currentLang === 'tr' ? 'Henüz kayıtlı sohbet geçmişi yok' : 'No saved conversations yet'}
                    </p>
                    <p className="text-[11px] text-stone-500 mt-1">
                      {currentLang === 'tr'
                        ? 'RimAI ile yaptığınız tüm eser yorumları ve sohbetler burada otomatik saklanır.'
                        : 'All your artwork reviews and conversations are automatically saved here.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setViewMode('chat')}
                      className="mt-4 px-4 py-2 bg-[#111113] text-[#E3C289] rounded-full text-xs font-semibold cursor-pointer"
                    >
                      {currentLang === 'tr' ? 'Sohbete Dön' : 'Back to Chat'}
                    </button>
                  </div>
                ) : (
                  filteredSessions.map((sess) => {
                    const lastMsg = sess.messages[sess.messages.length - 1];
                    const isCurrent = sess.id === activeSessionId;
                    return (
                      <div
                        key={sess.id}
                        onClick={() => handleLoadSession(sess)}
                        className={`group p-3 rounded-2xl border cursor-pointer transition-all ${
                          isCurrent
                            ? 'bg-[#161412] border-[#C59B5F] text-white shadow-sm'
                            : 'bg-white border-[#E8E2D9] hover:border-stone-400 text-stone-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className={`text-xs font-semibold truncate ${isCurrent ? 'text-[#E3C289]' : 'text-stone-900'}`}>
                              {sess.title}
                            </p>
                            <p className={`text-[10px] font-mono mt-0.5 ${isCurrent ? 'text-stone-400' : 'text-stone-400'}`}>
                              {formatShortTime(sess.updatedAt, currentLang)} · {sess.messages.length}{' '}
                              {currentLang === 'tr' ? 'mesaj' : 'msgs'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSession(sess.id, e)}
                            title={currentLang === 'tr' ? 'Sil' : 'Delete'}
                            className={`p-1 rounded-full opacity-70 hover:opacity-100 cursor-pointer ${
                              isCurrent ? 'text-stone-400 hover:text-red-400' : 'text-stone-400 hover:text-red-600'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {lastMsg && (
                          <p className={`text-[11px] mt-1.5 line-clamp-2 ${isCurrent ? 'text-stone-300' : 'text-stone-500'}`}>
                            {lastMsg.content}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Messages List */}
              <div ref={listRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FAF8F5]">
                {messages.map((m) => {
                  const recArts = (m.recommendedIds || [])
                    .map((id) => artworkById.get(id))
                    .filter((a): a is Artwork => Boolean(a));

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      {/* Artwork context tag on user question */}
                      {m.role === 'user' && m.artworkContextTitle && (
                        <span className="text-[9px] font-mono text-stone-400 mb-0.5 px-1.5 flex items-center gap-1">
                          <Eye className="w-2.5 h-2.5 text-[#9A7137]" />
                          <span className="truncate max-w-[240px]">{m.artworkContextTitle}</span>
                        </span>
                      )}

                      <div
                        className={`max-w-[90%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap shadow-2xs ${
                          m.role === 'user'
                            ? 'bg-[#111113] text-[#FAF8F5] rounded-br-sm border border-[#C59B5F]/35'
                            : 'bg-white text-stone-800 rounded-bl-sm border border-[#E8E2D9]'
                        }`}
                      >
                        {m.content}

                        {/* Copy & Read Aloud Controls for Assistant Replies */}
                        {m.role === 'assistant' && !m.id.startsWith('welcome') && (
                          <div className="mt-2 pt-1.5 border-t border-stone-100 flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleSpeakMessage(m)}
                              className="inline-flex items-center gap-1 text-[10px] font-mono text-stone-400 hover:text-stone-900 cursor-pointer"
                            >
                              {speakingId === m.id ? (
                                <>
                                  <VolumeX className="w-3 h-3 text-amber-700" />
                                  <span>{currentLang === 'tr' ? 'Durdur' : 'Stop'}</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3 h-3" />
                                  <span>{currentLang === 'tr' ? 'Dinle' : 'Listen'}</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(m)}
                              className="inline-flex items-center gap-1 text-[10px] font-mono text-stone-400 hover:text-stone-900 cursor-pointer"
                            >
                              {copiedId === m.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span className="text-emerald-700">{currentLang === 'tr' ? 'Kopyalandı' : 'Copied'}</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>{currentLang === 'tr' ? 'Kopyala' : 'Copy'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Clickable Recommended Artwork Cards inside RimAI */}
                      {recArts.length > 0 && (
                        <div className="mt-2 w-full max-w-[92%] space-y-1.5">
                          <span className="text-[9px] font-mono uppercase tracking-wider text-stone-400 px-1 block">
                            {currentLang === 'tr' ? 'Tıklayıp İnceleyebileceğiniz Eserler:' : 'Click to Inspect:'}
                          </span>
                          {recArts.map((rec) => {
                            const rLoc = getLocalizedArtwork(rec, currentLang);
                            return (
                              <button
                                key={rec.id}
                                type="button"
                                onClick={() => onSelectArtwork(rec)}
                                className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-white hover:bg-[#161412] hover:text-white border border-[#E8E2D9] hover:border-[#C59B5F] transition-all text-left cursor-pointer group shadow-2xs"
                              >
                                <img
                                  src={rec.imageUrl}
                                  alt={rLoc.title}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-lg object-cover shrink-0 border border-stone-200"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-serif font-semibold truncate group-hover:text-[#E3C289]">
                                    {rLoc.title}
                                  </p>
                                  <p className="text-[10px] text-stone-500 group-hover:text-stone-300 truncate">
                                    {rec.artist} · {rec.year}
                                  </p>
                                </div>
                                <ArrowUpRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#E3C289] shrink-0" />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {isBusy && (
                  <div className="flex justify-start">
                    <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white border border-[#E8E2D9] text-xs text-stone-500 inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C59B5F] animate-bounce" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C59B5F] animate-bounce [animation-delay:120ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C59B5F] animate-bounce [animation-delay:240ms]" />
                    </div>
                  </div>
                )}
              </div>

              {/* CONTEXT-AWARE QUICK CURATOR ACTIONS BAR */}
              <div className="px-3 py-2 bg-[#F5F0E8] border-t border-[#E8E2D9] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {selectedArtwork && screenVisionEnabled ? (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        sendPrompt(
                          currentLang === 'tr'
                            ? 'Bunun hakkında ne düşünüyorsun? Kısaca özet geç.'
                            : 'What do you think about this artwork? Give me a brief summary.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-full bg-[#161412] hover:bg-black text-[#E3C289] border border-[#C59B5F]/60 text-[11px] font-semibold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{currentLang === 'tr' ? 'Yorumla & Özetle' : 'Review & Summarize'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        sendPrompt(
                          currentLang === 'tr'
                            ? 'Bu eserin renk paletini, ışık kullanımını ve tekniğini analiz et.'
                            : 'Analyze the color palette, lighting, and technique of this artwork.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-full bg-white hover:bg-stone-900 hover:text-white text-stone-700 border border-stone-200 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Palette className="w-3 h-3 text-[#9A7137]" />
                      <span>{currentLang === 'tr' ? 'Renk & Teknik' : 'Color & Technique'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        sendPrompt(
                          currentLang === 'tr'
                            ? 'Bu esere benzeyen 3 başyapıt öner ve neden benzediklerini açıkla.'
                            : 'Recommend 3 similar artworks and explain why they relate.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-full bg-white hover:bg-stone-900 hover:text-white text-stone-700 border border-stone-200 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Search className="w-3 h-3 text-[#9A7137]" />
                      <span>{currentLang === 'tr' ? 'Benzer Eserler' : 'Similar Works'}</span>
                    </button>

                    {previousArtwork && previousArtwork.id !== selectedArtwork.id && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          sendPrompt(
                            currentLang === 'tr'
                              ? 'Şu an baktığım eseri az önce incelediğim önceki eserle karşılaştır.'
                              : 'Compare this artwork with the previous one I viewed.'
                          )
                        }
                        className="px-2.5 py-1.5 rounded-full bg-white hover:bg-stone-900 hover:text-white text-stone-700 border border-stone-200 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Scale className="w-3 h-3 text-[#9A7137]" />
                        <span>{currentLang === 'tr' ? 'Öncekiyle Kıyasla' : 'Compare Prev'}</span>
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleRandomArtworkReview}
                      className="px-2.5 py-1.5 rounded-full bg-[#161412] hover:bg-black text-[#E3C289] border border-[#C59B5F]/60 text-[11px] font-semibold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Shuffle className="w-3 h-3" />
                      <span>{currentLang === 'tr' ? 'Rastgele Eser Aç & Yorumla' : 'Random Work & Review'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        sendPrompt(
                          currentLang === 'tr'
                            ? 'Favorilerime ve zevkime göre koleksiyondan 3 eser öner.'
                            : 'Recommend 3 artworks based on my favorites and taste.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-full bg-white hover:bg-stone-900 hover:text-white text-stone-700 border border-stone-200 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Heart className="w-3 h-3 text-red-500" />
                      <span>{currentLang === 'tr' ? 'Zevkime Göre Öner' : 'For Me'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        sendPrompt(
                          currentLang === 'tr'
                            ? 'Şu an ekranda ne var ve NevaArt koleksiyonunu kısaca özetler misin?'
                            : 'What is on my screen right now and can you summarize NevaArt?'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-full bg-white hover:bg-stone-900 hover:text-white text-stone-700 border border-stone-200 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Sparkles className="w-3 h-3 text-[#9A7137]" />
                      <span>{currentLang === 'tr' ? 'Ekranı Özetle' : 'Summarize Screen'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onOpenMap}
                      className="px-2.5 py-1.5 rounded-full bg-white hover:bg-stone-900 hover:text-white text-stone-700 border border-stone-200 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <MapPin className="w-3 h-3 text-[#9A7137]" />
                      <span>{currentLang === 'tr' ? 'Müze Haritası' : 'Map'}</span>
                    </button>
                  </>
                )}
              </div>

              {/* Input Bar */}
              <form
                onSubmit={handleSubmit}
                className="p-2.5 bg-white border-t border-[#E8E2D9] flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    selectedArtwork && screenVisionEnabled
                      ? (currentLang === 'tr'
                        ? '"Bunun hakkında ne düşünüyorsun?" yaz...'
                        : 'Ask "What do you think about this?"...')
                      : (currentLang === 'tr' ? "RimAI'ye sor..." : 'Ask RimAI...')
                  }
                  className="flex-1 px-3.5 py-2 bg-[#FAF8F5] border border-[#E8E2D9] focus:border-[#111113] rounded-full text-xs text-stone-900 placeholder:text-stone-400 outline-none transition-colors"
                />
                <button
                  type="submit"
                  disabled={isBusy || !input.trim()}
                  aria-label={currentLang === 'tr' ? 'Gönder' : 'Send'}
                  className="w-9 h-9 rounded-full bg-[#111113] hover:bg-stone-800 disabled:opacity-45 text-[#E3C289] flex items-center justify-center shrink-0 cursor-pointer transition-colors shadow-xs"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Floating RimAI FAB + Live Artwork Context Cue */}
      <div className="flex items-center gap-2">
        {!isOpen && selectedArtwork && screenVisionEnabled && (
          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
              setViewMode('chat');
            }}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#161412]/95 border border-[#C59B5F]/75 text-[#E3C289] text-[11px] font-semibold shadow-xl hover:bg-black transition-all cursor-pointer animate-in fade-in slide-in-from-right-2"
          >
            <Eye className="w-3.5 h-3.5 text-emerald-400" />
            <span>{currentLang === 'tr' ? 'Bu Eseri RimAI ile Yorumla' : 'Ask RimAI About This Work'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-label={isOpen ? 'RimAI Sohbeti Kapat' : 'RimAI Asistanı Aç'}
          title="RimAI · Ekran Gören NevaArt Küratörü"
          className={`relative w-[54px] h-[54px] rounded-[18px] p-0 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95 ${
            isOpen
              ? 'bg-[#111113] text-[#E3C289] border border-[#C59B5F]/70 shadow-[0_12px_32px_rgba(0,0,0,0.45)]'
              : 'bg-transparent border-0 shadow-[0_12px_32px_rgba(17,17,19,0.45),0_0_20px_rgba(197,155,95,0.42)] hover:shadow-[0_14px_36px_rgba(17,17,19,0.55),0_0_26px_rgba(227,194,137,0.65)]'
          }`}
        >
          {isOpen ? <X className="w-5 h-5" /> : <RimAINevaLogo />}
          {!isOpen && screenVisionEnabled && (
            <span
              className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#111113] shadow-xs"
              title={currentLang === 'tr' ? 'Ekran Görüşü Aktif' : 'Screen Vision Active'}
            />
          )}
        </button>
      </div>
    </div>
  );
};
