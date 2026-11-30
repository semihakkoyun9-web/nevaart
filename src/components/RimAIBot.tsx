import React, { useEffect, useRef, useState } from 'react';
import { X, Send, RotateCcw } from 'lucide-react';

interface RimAIBotProps {
  currentLang: 'tr' | 'en';
  artworksCount: number;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const RIMAI_API_URL = 'https://rimai-lime.vercel.app/api/chat';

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

export const RimAIBot: React.FC<RimAIBotProps> = ({ currentLang, artworksCount }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Merhaba! Ben RimAI — NevaArt Dijital Sanat Müzesi rehberiniz. Sanat akımları, başyapıtlar, renk teorisi veya koleksiyon hakkında dilediğinizi sorabilirsiniz.',
    },
  ]);

  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isOpen, isBusy]);

  const quickPrompts =
    currentLang === 'tr'
      ? [
          'Empresyonizm akımını kısaca özetle',
          'Van Gogh eserlerinde renk kullanımı nasıldır?',
          'Chiaroscuro tekniği nedir?',
        ]
      : [
          'Summarize Impressionism briefly',
          'How did Van Gogh use color theory?',
          'What is the Chiaroscuro technique?',
        ];

  const systemContext = `Sen RimAI'sin ve NevaArt Dijital Sanat Müzesi web sitesinde gömülü müze rehberi asistanısın. Müzede ${artworksCount} gerçek açık erişim sanat eseri, 30 sanatçı sözü ve 12 dünya müzesi haritası bulunuyor. Kısa, zarif, bilgilendirici ve doğrudan yanıtlar ver. Kullanıcının diline göre (${currentLang === 'tr' ? 'Türkçe' : 'İngilizce'}) yanıtla.`;

  const sendPrompt = async (rawText: string) => {
    const prompt = rawText.trim();
    if (!prompt || isBusy) return;

    const nextHistory: ChatMessage[] = [...messages, { role: 'user', content: prompt }];
    setMessages(nextHistory);
    setInput('');
    setIsBusy(true);

    try {
      const res = await fetch(RIMAI_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          system_prompt: systemContext,
          history: nextHistory.slice(-8),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Sunucu hatası (${res.status})`);
      }
      const reply = String(data.reply || '')
        .replace(/\[ACTION:[^\]]+\]/gi, '')
        .trim();

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: reply || (currentLang === 'tr' ? 'Yanıt alınamadı, lütfen tekrar deneyin.' : 'No response received.'),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            currentLang === 'tr'
              ? 'RimAI sunucusuna şu an geçici olarak ulaşılamadı. Birkaç saniye sonra tekrar deneyebilirsiniz.'
              : 'RimAI server is temporarily unreachable. Please try again shortly.',
        },
      ]);
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const handleReset = () => {
    setMessages([
      {
        role: 'assistant',
        content:
          currentLang === 'tr'
            ? 'Sohbet sıfırlandı. NevaArt koleksiyonu veya sanat tarihi hakkında nasıl yardımcı olabilirim?'
            : 'Chat cleared. How can I help you explore NevaArt?',
      },
    ]);
  };

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 flex flex-col items-end">
      {/* Chat Drawer */}
      {isOpen && (
        <div className="mb-3 w-[345px] sm:w-[375px] max-w-[calc(100vw-24px)] h-[490px] max-h-[68vh] rounded-3xl overflow-hidden flex flex-col bg-[#FAF8F5]/96 backdrop-blur-2xl border border-[#C59B5F]/45 shadow-[0_24px_64px_rgba(17,17,19,0.42)] animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Obsidian & Gold Museum Header */}
          <div className="bg-[#111113] text-white px-4 py-3.5 flex items-center justify-between gap-2 border-b border-[#C59B5F]/30 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 shrink-0">
                <RimAINevaLogo />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-serif text-base font-semibold tracking-wide text-white leading-none">
                    Rim<span className="text-[#E3C289]">AI</span>
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                </div>
                <span className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#E3C289]/80 block mt-0.5">
                  {currentLang === 'tr' ? 'NevaArt Müze Rehberi' : 'NevaArt Museum Guide'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title={currentLang === 'tr' ? 'Sohbeti Temizle' : 'Reset Chat'}
                className="w-7 h-7 rounded-full flex items-center justify-center text-stone-400 hover:text-[#E3C289] hover:bg-white/10 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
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

          {/* Messages */}
          <div ref={listRef} className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#FAF8F5]">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[86%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap shadow-2xs ${
                    m.role === 'user'
                      ? 'bg-[#111113] text-[#FAF8F5] rounded-br-sm border border-[#C59B5F]/35'
                      : 'bg-white text-stone-800 rounded-bl-sm border border-[#E8E2D9]'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {isBusy && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white border border-[#E8E2D9] text-xs text-stone-500 inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C59B5F] animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C59B5F] animate-bounce [animation-delay:120ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C59B5F] animate-bounce [animation-delay:240ms]" />
                </div>
              </div>
            )}

            {messages.length <= 1 && !isBusy && (
              <div className="pt-2 space-y-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 block px-1">
                  {currentLang === 'tr' ? 'Örnek Sorular' : 'Suggested Questions'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendPrompt(q)}
                      className="text-left px-3 py-1.5 bg-white hover:bg-[#111113] hover:text-[#E3C289] text-stone-700 border border-[#E8E2D9] hover:border-[#111113] rounded-xl text-[11px] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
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
              placeholder={currentLang === 'tr' ? "RimAI'ye sor..." : 'Ask RimAI...'}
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
        </div>
      )}

      {/* Floating RimAI FAB — Same Logo, NevaArt Obsidian & Gold Palette */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label={isOpen ? 'RimAI Sohbeti Kapat' : 'RimAI Asistanı Aç'}
        title="RimAI · NevaArt Asistanı"
        className={`w-[54px] h-[54px] rounded-[18px] p-0 flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95 ${
          isOpen
            ? 'bg-[#111113] text-[#E3C289] border border-[#C59B5F]/70 shadow-[0_12px_32px_rgba(0,0,0,0.45)]'
            : 'bg-transparent border-0 shadow-[0_12px_32px_rgba(17,17,19,0.45),0_0_20px_rgba(197,155,95,0.42)] hover:shadow-[0_14px_36px_rgba(17,17,19,0.55),0_0_26px_rgba(227,194,137,0.65)]'
        }`}
      >
        {isOpen ? <X className="w-5 h-5" /> : <RimAINevaLogo />}
      </button>
    </div>
  );
};
