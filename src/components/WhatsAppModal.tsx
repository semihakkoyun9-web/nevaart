import React, { useState } from 'react';
import { Artwork, User } from '../types';
import {
  X,
  MessageCircle,
  Send,
  CheckCircle2,
  Copy,
  Check,
  Phone,
  ExternalLink,
} from 'lucide-react';

interface WhatsAppModalProps {
  artwork?: Artwork | null;
  currentUser?: User | null;
  currentLang: 'tr' | 'en';
  onClose: () => void;
}

const DEFAULT_MUSEUM_PHONE = '902122849026';
const DISPLAY_MUSEUM_PHONE = '+90 (212) 284 90 26';

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({
  artwork = null,
  currentUser = null,
  currentLang,
  onClose,
}) => {
  const [topic, setTopic] = useState<string>(artwork ? 'acquisition' : 'general');
  const [senderName, setSenderName] = useState<string>(currentUser?.name || '');
  const [senderPhone, setSenderPhone] = useState<string>('');
  const [targetPhone, setTargetPhone] = useState<string>(DEFAULT_MUSEUM_PHONE);
  const [message, setMessage] = useState<string>(
    artwork
      ? currentLang === 'tr'
        ? `Merhaba NevaArt Küratörlüğü, "${artwork.title}" (${artwork.artist}, ${artwork.year}) eseri hakkında detaylı bilgi ve sergileme/edinim şartlarını öğrenmek istiyorum.`
        : `Hello NevaArt Curators, I would like to inquire about "${artwork.title}" by ${artwork.artist} (${artwork.year}).`
      : ''
  );
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);

  const topicLabels: Record<string, { tr: string; en: string }> = {
    acquisition: {
      tr: 'Orijinal Eser Edinme / Satın Alma Teklifi',
      en: 'Original Artwork Acquisition Offer',
    },
    exhibition: {
      tr: 'Sergi & Galeri İş Birliği',
      en: 'Exhibition & Gallery Collaboration',
    },
    print: {
      tr: 'İmzalı Arşiv Baskısı Talebi',
      en: 'Signed Archival Print Request',
    },
    general: {
      tr: 'Genel Müze & Küratör İletişimi',
      en: 'General Museum & Curator Inquiry',
    },
  };

  const quickTemplates = artwork
    ? [
        currentLang === 'tr'
          ? `Merhaba, "${artwork.title}" eserinin orijinal sergileme şartları hakkında bilgi alabilir miyim?`
          : `Hi, could you share exhibition details for "${artwork.title}"?`,
        currentLang === 'tr'
          ? `"${artwork.title}" için yüksek çözünürlüklü arşiv baskısı ve çerçeve seçeneklerini öğrenmek istiyorum.`
          : `I'd like to ask about archival print and framing options for "${artwork.title}".`,
      ]
    : [
        currentLang === 'tr'
          ? 'Merhaba NevaArt ekibi, kendi sanat eserlerimi müze seçkisine göndermek istiyorum.'
          : 'Hello NevaArt team, I would like to submit my artworks to the museum collection.',
        currentLang === 'tr'
          ? 'Merhaba, güncel sergiler ve ziyaret/etkinlik takvimi hakkında bilgi alabilir miyim?'
          : 'Hello, could I get information about current exhibitions and events?',
      ];

  const cleanPhone = targetPhone.replace(/[^\d]/g, '') || DEFAULT_MUSEUM_PHONE;

  const buildFullText = () => {
    const lines = [
      `🏛️ *NevaArt Dijital Sanat Müzesi*`,
      `📌 *Konu:* ${topicLabels[topic]?.[currentLang] || topic}`,
    ];
    if (artwork) {
      lines.push(`🖼️ *Eser:* ${artwork.title} — ${artwork.artist} (${artwork.year})`);
      lines.push(`🔖 *Envanter No:* ${artwork.accessionNumber}`);
    }
    if (senderName.trim()) {
      lines.push(`👤 *Gönderen:* ${senderName.trim()}`);
    }
    if (senderPhone.trim()) {
      lines.push(`📞 *İletişim:* ${senderPhone.trim()}`);
    }
    lines.push('', message.trim());
    return lines.join('\n');
  };

  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(buildFullText())}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    try {
      const saved = localStorage.getItem('nevaart_whatsapp_messages_v1');
      const list = saved ? JSON.parse(saved) : [];
      list.unshift({
        id: Date.now(),
        targetPhone: cleanPhone,
        topic,
        artworkTitle: artwork?.title || null,
        senderName: senderName.trim(),
        senderPhone: senderPhone.trim(),
        message: message.trim(),
        createdAt: new Date().toLocaleString('tr-TR'),
      });
      localStorage.setItem('nevaart_whatsapp_messages_v1', JSON.stringify(list.slice(0, 50)));
    } catch {}

    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    setSent(true);
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(buildFullText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF8F5] border border-[#E8E2D9] w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl relative my-auto">
        {/* Top Bar */}
        <div className="bg-[#111113] text-white px-6 py-4 flex items-center justify-between gap-3 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-md shrink-0">
              <MessageCircle className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-serif text-lg font-semibold leading-tight text-white">
                {currentLang === 'tr' ? 'WhatsApp Mesaj Paneli' : 'WhatsApp Message Panel'}
              </h3>
              <p className="text-[11px] font-mono text-emerald-400">
                {DISPLAY_MUSEUM_PHONE} · {currentLang === 'tr' ? 'Doğrudan Küratör Hattı' : 'Direct Curator Line'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={currentLang === 'tr' ? 'Kapat' : 'Close'}
            className="p-1.5 text-stone-400 hover:text-white hover:bg-white/10 rounded-full cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {sent ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="font-serif text-2xl font-semibold text-stone-900">
                  {currentLang === 'tr' ? 'WhatsApp Mesajınız Hazırlandı!' : 'WhatsApp Message Ready!'}
                </h4>
                <p className="text-xs text-stone-600 max-w-sm mx-auto mt-1.5 leading-relaxed">
                  {currentLang === 'tr'
                    ? 'WhatsApp sohbet penceresi yeni sekmede açıldı. Açılmadıysa aşağıdaki butonla doğrudan başlatabilir veya metni kopyalayabilirsiniz.'
                    : 'WhatsApp chat opened in a new tab. If it did not open, launch it below or copy the message.'}
                </p>
              </div>

              <div className="p-3 bg-white border border-[#E8E2D9] rounded-xl text-left text-[11px] font-mono text-stone-700 whitespace-pre-wrap max-h-36 overflow-y-auto">
                {buildFullText()}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{currentLang === 'tr' ? "WhatsApp'ta Tekrar Aç" : 'Open in WhatsApp'}</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="px-4 py-2.5 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 text-xs font-semibold rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? (currentLang === 'tr' ? 'Kopyalandı' : 'Copied') : (currentLang === 'tr' ? 'Metni Kopyala' : 'Copy Text')}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 bg-[#111113] hover:bg-stone-800 text-white text-xs font-semibold rounded-full cursor-pointer transition-colors"
                >
                  {currentLang === 'tr' ? 'Kapat' : 'Close'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {artwork && (
                <div className="p-3 bg-white border border-[#E8E2D9] rounded-2xl flex items-center gap-3">
                  <img
                    src={artwork.imageUrl}
                    alt={artwork.title}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover border border-stone-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-sm font-semibold text-stone-900 truncate">{artwork.title}</p>
                    <p className="text-[11px] text-stone-500 truncate">
                      {artwork.artist} · {artwork.year} · {artwork.accessionNumber}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  {currentLang === 'tr' ? 'Mesaj Konusu' : 'Message Topic'}
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-stone-300 focus:border-black rounded-xl outline-none text-xs"
                >
                  {Object.entries(topicLabels).map(([key, labels]) => (
                    <option key={key} value={key}>
                      {labels[currentLang]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">
                    {currentLang === 'tr' ? 'Adınız Soyadınız' : 'Your Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder={currentLang === 'tr' ? 'Ad Soyad' : 'Full name'}
                    className="w-full px-3.5 py-2 bg-white border border-stone-300 focus:border-black rounded-xl outline-none"
                  />
                </div>
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">
                    {currentLang === 'tr' ? 'Alıcı WhatsApp Hattı' : 'Recipient WhatsApp'}
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={targetPhone}
                      onChange={(e) => setTargetPhone(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 bg-white border border-stone-300 focus:border-black rounded-xl font-mono text-[11px] outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  {currentLang === 'tr' ? 'Kendi Telefonunuz (İsteğe bağlı)' : 'Your Phone (Optional)'}
                </label>
                <input
                  type="tel"
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  placeholder="+90 5XX XXX XX XX"
                  className="w-full px-3.5 py-2 bg-white border border-stone-300 focus:border-black rounded-xl outline-none"
                />
              </div>

              <div>
                <span className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-1.5">
                  {currentLang === 'tr' ? 'Hazır Mesaj Şablonları' : 'Quick Message Templates'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickTemplates.map((tpl, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setMessage(tpl)}
                      className="text-left px-3 py-1.5 bg-white hover:bg-emerald-50 border border-stone-200 hover:border-emerald-300 rounded-xl text-[11px] text-stone-700 cursor-pointer transition-colors"
                    >
                      {tpl.length > 64 ? tpl.slice(0, 64) + '…' : tpl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  {currentLang === 'tr' ? 'WhatsApp Mesajınız' : 'Your WhatsApp Message'}
                </label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    currentLang === 'tr'
                      ? 'Göndermek istediğiniz mesajı yazın...'
                      : 'Write your WhatsApp message...'
                  }
                  className="w-full p-3 bg-white border border-stone-300 focus:border-black rounded-xl outline-none text-xs leading-relaxed"
                />
              </div>

              {message.trim() && (
                <div className="p-3 bg-[#E7F8EE] border border-emerald-200 rounded-2xl text-[11px] text-emerald-950 space-y-1">
                  <span className="text-[9px] font-mono uppercase tracking-widest text-emerald-700 font-bold block">
                    {currentLang === 'tr' ? 'Canlı Mesaj Önizlemesi' : 'Live Message Preview'}
                  </span>
                  <p className="whitespace-pre-wrap leading-relaxed line-clamp-4">{buildFullText()}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-stone-600 hover:text-black cursor-pointer font-medium"
                >
                  {currentLang === 'tr' ? 'İptal' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-full inline-flex items-center gap-2 shadow-md cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{currentLang === 'tr' ? "WhatsApp'ta Gönder" : 'Send on WhatsApp'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
