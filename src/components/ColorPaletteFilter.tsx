import React, { useState, useEffect } from 'react';
import { COLOR_FAMILIES } from '../utils/colorSearch';
import { ClipboardPaste, Check, AlertCircle, RotateCcw } from 'lucide-react';

interface ColorPaletteFilterProps {
  selectedColor: string;
  onSelectColor: (colorId: string) => void;
  customHex: string;
  onChangeCustomHex: (hex: string) => void;
  colorCounts?: Record<string, number>;
  currentLang: 'tr' | 'en';
  compact?: boolean;
}

/**
 * Parses pasted color strings: #204E8A, 204e8a, #abc, rgb(32, 78, 138)
 */
function parseColorCode(raw: string): string | null {
  const clean = raw.trim();
  if (!clean) return null;

  // Match 6-digit or 3-digit hex with or without leading #
  const hexMatch = clean.match(/^#?([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/);
  if (hexMatch) {
    let h = hexMatch[1];
    if (h.length === 3) {
      h = h
        .split('')
        .map((c) => c + c)
        .join('');
    }
    return `#${h.toUpperCase()}`;
  }

  // Match rgb(r, g, b)
  const rgbMatch = clean.match(/rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)/i);
  if (rgbMatch) {
    const r = Math.min(255, parseInt(rgbMatch[1], 10));
    const g = Math.min(255, parseInt(rgbMatch[2], 10));
    const b = Math.min(255, parseInt(rgbMatch[3], 10));
    const toHex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  // Extract first #RRGGBB inside a longer copied snippet
  const embedded = clean.match(/#([0-9a-fA-F]{6})\b/);
  if (embedded) {
    return `#${embedded[1].toUpperCase()}`;
  }

  return null;
}

export const ColorPaletteFilter: React.FC<ColorPaletteFilterProps> = ({
  selectedColor,
  onSelectColor,
  customHex,
  onChangeCustomHex,
  colorCounts,
  currentLang,
  compact = false,
}) => {
  const [hexDraft, setHexDraft] = useState<string>(customHex.toUpperCase());
  const [pasteStatus, setPasteStatus] = useState<'idle' | 'pasted' | 'invalid'>('idle');

  useEffect(() => {
    setHexDraft(customHex.toUpperCase());
  }, [customHex]);

  const applyHexValue = (raw: string): boolean => {
    const parsed = parseColorCode(raw);
    if (!parsed) return false;
    onChangeCustomHex(parsed);
    onSelectColor('custom');
    setHexDraft(parsed);
    return true;
  };

  const handlePasteButton = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (applyHexValue(clipText)) {
        setPasteStatus('pasted');
        setTimeout(() => setPasteStatus('idle'), 1800);
      } else {
        setPasteStatus('invalid');
        setTimeout(() => setPasteStatus('idle'), 2000);
      }
    } catch {
      setPasteStatus('invalid');
      setTimeout(() => setPasteStatus('idle'), 2000);
    }
  };

  const handleManualInput = (val: string) => {
    setHexDraft(val.toUpperCase());
    const parsed = parseColorCode(val);
    if (parsed) {
      onChangeCustomHex(parsed);
      onSelectColor('custom');
    }
  };

  const handleInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (applyHexValue(pasted)) {
      e.preventDefault();
      setPasteStatus('pasted');
      setTimeout(() => setPasteStatus('idle'), 1600);
    }
  };

  const isCustomActive = selectedColor === 'custom';
  const activeFamily = COLOR_FAMILIES.find((c) => c.id === selectedColor);

  return (
    <div
      className={`relative rounded-[24px] bg-gradient-to-br from-[#FBF8F3] via-[#F6F0E6] to-[#EFE7DA] border border-[#E5DAC8] shadow-2xs transition-all ${
        compact ? 'px-3.5 py-2.5' : 'px-4 sm:px-5 py-3.5'
      }`}
    >
      {/* Subtle top-row caption in full studio mode */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            {/* Subtle refined palette thumb-hole motif */}
            <span
              aria-hidden="true"
              className="w-4 h-4 rounded-full bg-white border-2 border-[#D5C5AE] shadow-inner shrink-0"
            />
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] font-bold text-stone-700">
              {currentLang === 'tr' ? 'Renk Paleti' : 'Color Palette'}
            </span>
            <span className="text-[11px] text-stone-500 hidden sm:inline">
              ·{' '}
              {isCustomActive
                ? `${currentLang === 'tr' ? 'Özel Ton' : 'Custom Tone'} (${customHex.toUpperCase()})`
                : activeFamily
                  ? currentLang === 'tr'
                    ? activeFamily.nameTr
                    : activeFamily.nameEn
                  : ''}
            </span>
          </div>

          {selectedColor !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectColor('all')}
              className="inline-flex items-center gap-1 text-[11px] font-mono text-stone-500 hover:text-stone-900 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{currentLang === 'tr' ? 'Paleti Sıfırla' : 'Reset'}</span>
            </button>
          )}
        </div>
      )}

      {/* Palette Wells + Custom Color Mixing Well */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Pigment Wells resting naturally on the warm palette tray */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {compact && (
            <span
              aria-hidden="true"
              className="w-3.5 h-3.5 rounded-full bg-white border-2 border-[#D5C5AE] shadow-inner shrink-0 mr-0.5 hidden sm:inline-block"
              title={currentLang === 'tr' ? 'Renk Paleti' : 'Color Palette'}
            />
          )}

          {COLOR_FAMILIES.map((cf) => {
            const isSel = selectedColor === cf.id;
            const label = currentLang === 'tr' ? cf.nameTr : cf.nameEn;
            const count = colorCounts?.[cf.id];

            return (
              <button
                key={cf.id}
                type="button"
                onClick={() => onSelectColor(cf.id)}
                title={count !== undefined ? `${label} (${count})` : label}
                className={`group inline-flex items-center gap-2 rounded-full transition-all duration-200 cursor-pointer border ${
                  compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
                } ${
                  isSel
                    ? 'bg-[#111113] text-white border-[#111113] shadow-sm scale-[1.02]'
                    : 'bg-white/80 hover:bg-white text-stone-800 border-[#E5DAC8] hover:border-stone-400 shadow-2xs'
                }`}
              >
                {/* Realistic pigment dab well */}
                <span
                  className={`rounded-full shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                    compact ? 'w-3.5 h-3.5' : 'w-4 h-4'
                  } ${
                    isSel
                      ? 'ring-2 ring-white/80 shadow-xs'
                      : 'ring-1 ring-black/15 shadow-inner'
                  }`}
                  style={{
                    background:
                      cf.id === 'all'
                        ? 'conic-gradient(from 45deg, #204E8A, #AF3026, #D4A53A, #3A7044, #7A4E30, #204E8A)'
                        : `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.42) 0%, transparent 52%), ${cf.dot}`,
                  }}
                />
                <span className="font-medium whitespace-nowrap">{label}</span>
                {!compact && count !== undefined && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                      isSel ? 'bg-white/15 text-stone-200' : 'bg-[#F3ECE1] text-stone-600'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Custom HEX Mixing Well + Editable Input + One-Click Paste */}
        <div
          className={`flex items-center gap-1.5 rounded-full bg-white border transition-all px-2 py-1 shadow-2xs ${
            isCustomActive
              ? 'border-[#111113] ring-2 ring-[#C59B5F]/35'
              : 'border-[#DFD3BF] hover:border-stone-400'
          }`}
        >
          {/* Native color picker styled as a paint well */}
          <label
            className="relative flex items-center justify-center cursor-pointer shrink-0"
            title={currentLang === 'tr' ? 'Renk seçiciyi aç' : 'Open color picker'}
          >
            <span
              className="w-6 h-6 rounded-full border border-black/20 shadow-inner block"
              style={{
                background: `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.38) 0%, transparent 52%), ${customHex}`,
              }}
            />
            <input
              type="color"
              value={customHex}
              onChange={(e) => {
                const v = e.target.value.toUpperCase();
                onChangeCustomHex(v);
                onSelectColor('custom');
                setHexDraft(v);
              }}
              aria-label={currentLang === 'tr' ? 'Özel renk seç' : 'Pick custom color'}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
          </label>

          {/* Editable HEX code input (supports typing & Ctrl+V pasting) */}
          <input
            type="text"
            value={hexDraft}
            onChange={(e) => handleManualInput(e.target.value)}
            onPaste={handleInputPaste}
            onBlur={() => setHexDraft(customHex.toUpperCase())}
            placeholder="#204E8A"
            maxLength={18}
            aria-label={currentLang === 'tr' ? 'HEX renk kodu gir veya yapıştır' : 'Enter or paste HEX color'}
            className="w-[74px] bg-transparent text-[11px] font-mono font-bold text-stone-900 placeholder:text-stone-400 outline-none uppercase"
          />

          {/* Paste from Clipboard button */}
          <button
            type="button"
            onClick={handlePasteButton}
            title={
              currentLang === 'tr'
                ? 'Kopyalanan renk kodunu yapıştır (#HEX veya RGB)'
                : 'Paste copied color code (#HEX or RGB)'
            }
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold transition-all cursor-pointer shrink-0 ${
              pasteStatus === 'pasted'
                ? 'bg-emerald-600 text-white'
                : pasteStatus === 'invalid'
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-[#111113] hover:bg-stone-800 text-white'
            }`}
          >
            {pasteStatus === 'pasted' ? (
              <>
                <Check className="w-3 h-3" />
                <span>{currentLang === 'tr' ? 'Uygulandı' : 'Applied'}</span>
              </>
            ) : pasteStatus === 'invalid' ? (
              <>
                <AlertCircle className="w-3 h-3" />
                <span>{currentLang === 'tr' ? 'Geçersiz' : 'Invalid'}</span>
              </>
            ) : (
              <>
                <ClipboardPaste className="w-3 h-3 text-[#E3C289]" />
                <span>{currentLang === 'tr' ? 'Yapıştır' : 'Paste'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
