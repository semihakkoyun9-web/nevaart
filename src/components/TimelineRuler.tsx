import React, { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { Calendar, RotateCcw, GripVertical } from 'lucide-react';

interface TimelineRulerProps {
  minYear?: number;
  maxYear?: number;
  selectedRange: [number, number];
  onChange: (range: [number, number]) => void;
  currentLang: 'tr' | 'en';
  artworkYears?: number[];
  totalArtworksCount?: number;
  filteredCount?: number;
}

interface PeriodPreset {
  id: string;
  labelTr: string;
  labelEn: string;
  range: [number, number];
}

const PRESET_PERIODS: PeriodPreset[] = [
  { id: 'all', labelTr: 'Tümü (1400–2026)', labelEn: 'All (1400–2026)', range: [1400, 2026] },
  { id: 'early', labelTr: 'Osmanlı Klasik & Rönesans (1400–1650)', labelEn: 'Ottoman & Renaissance (1400–1650)', range: [1400, 1650] },
  { id: 'baroque', labelTr: 'Barok & Lale Devri (1651–1799)', labelEn: 'Baroque & Tulip Era (1651–1799)', range: [1651, 1799] },
  { id: '19th', labelTr: '19. Yüzyıl & Empresyonizm (1800–1899)', labelEn: '19th Century (1800–1899)', range: [1800, 1899] },
  { id: 'early20th', labelTr: 'Erken Cumhuriyet & Modernizm (1900–1950)', labelEn: 'Early Republic & Modernism (1900–1950)', range: [1900, 1950] },
  { id: 'modern', labelTr: 'Çağdaş Dönem (1951–2026)', labelEn: 'Contemporary (1951–2026)', range: [1951, 2026] },
];

type DragMode = 'start' | 'end' | 'window' | null;

export const TimelineRuler: React.FC<TimelineRulerProps> = ({
  minYear = 1400,
  maxYear = 2026,
  selectedRange,
  onChange,
  currentLang,
  artworkYears = [],
  filteredCount,
}) => {
  const [start, end] = selectedRange;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragMode, setDragMode] = useState<DragMode>(null);
  const windowDragRef = useRef<{ anchorClientX: number; initialStart: number; initialEnd: number } | null>(null);

  // Manual numeric text inputs (synced cleanly with selectedRange)
  const [startText, setStartText] = useState<string>(String(start));
  const [endText, setEndText] = useState<string>(String(end));

  useEffect(() => {
    setStartText(String(start));
  }, [start]);

  useEffect(() => {
    setEndText(String(end));
  }, [end]);

  const totalSpan = Math.max(1, maxYear - minYear);
  const leftPercent = Math.max(0, Math.min(100, ((start - minYear) / totalSpan) * 100));
  const rightPercent = Math.max(0, Math.min(100, ((end - minYear) / totalSpan) * 100));
  const widthPercent = Math.max(0, rightPercent - leftPercent);

  const centuryMilestones = [1400, 1500, 1600, 1700, 1800, 1900, 2026];

  const densityBins = useMemo(() => {
    const bins = new Array(52).fill(0);
    for (const yr of artworkYears) {
      if (yr >= minYear && yr <= maxYear) {
        const idx = Math.min(51, Math.floor(((yr - minYear) / totalSpan) * 52));
        bins[idx] += 1;
      }
    }
    const maxVal = Math.max(1, ...bins);
    return bins.map((count) => Math.min(100, Math.round((count / maxVal) * 100)));
  }, [artworkYears, minYear, maxYear, totalSpan]);

  const clientXToYear = useCallback(
    (clientX: number): number => {
      const el = trackRef.current;
      if (!el) return start;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      return Math.round(minYear + ratio * totalSpan);
    },
    [minYear, totalSpan, start]
  );

  // Dragging ONLY starts when grabbing a caliper handle or the active selected window (never on empty track click)
  const handleStartPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragMode('start');
  };

  const handleEndPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragMode('end');
  };

  const handleWindowPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    windowDragRef.current = {
      anchorClientX: e.clientX,
      initialStart: start,
      initialEnd: end,
    };
    setDragMode('window');
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragMode) return;
    e.preventDefault();

    if (dragMode === 'start') {
      const yr = clientXToYear(e.clientX);
      const clamped = Math.max(minYear, Math.min(yr, end - 1));
      if (clamped !== start) onChange([clamped, end]);
    } else if (dragMode === 'end') {
      const yr = clientXToYear(e.clientX);
      const clamped = Math.min(maxYear, Math.max(yr, start + 1));
      if (clamped !== end) onChange([start, clamped]);
    } else if (dragMode === 'window' && windowDragRef.current && trackRef.current) {
      const rect = trackRef.current.getBoundingClientRect();
      const deltaRatio = (e.clientX - windowDragRef.current.anchorClientX) / Math.max(1, rect.width);
      const deltaYears = Math.round(deltaRatio * totalSpan);
      const span = windowDragRef.current.initialEnd - windowDragRef.current.initialStart;
      let nextStart = windowDragRef.current.initialStart + deltaYears;
      let nextEnd = nextStart + span;
      if (nextStart < minYear) {
        nextStart = minYear;
        nextEnd = minYear + span;
      }
      if (nextEnd > maxYear) {
        nextEnd = maxYear;
        nextStart = maxYear - span;
      }
      if (nextStart !== start || nextEnd !== end) {
        onChange([nextStart, nextEnd]);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragMode) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    setDragMode(null);
    windowDragRef.current = null;
  };

  const commitStartInput = () => {
    const parsed = parseInt(startText, 10);
    if (Number.isNaN(parsed)) {
      setStartText(String(start));
      return;
    }
    const clamped = Math.max(minYear, Math.min(parsed, end - 1));
    onChange([clamped, end]);
    setStartText(String(clamped));
  };

  const commitEndInput = () => {
    const parsed = parseInt(endText, 10);
    if (Number.isNaN(parsed)) {
      setEndText(String(end));
      return;
    }
    const clamped = Math.min(maxYear, Math.max(parsed, start + 1));
    onChange([start, clamped]);
    setEndText(String(clamped));
  };

  const handleKeyAdjust = (which: 'start' | 'end', e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (which === 'start') onChange([Math.max(minYear, start - step), end]);
      else onChange([start, Math.max(start + 1, end - step)]);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (which === 'start') onChange([Math.min(end - 1, start + step), end]);
      else onChange([start, Math.min(maxYear, end + step)]);
    }
  };

  const isResetDisabled = start === minYear && end === maxYear;

  return (
    <div className="bg-[#FAF8F5] border border-stone-200/90 rounded-2xl p-4 sm:p-5 shadow-xs transition-all duration-300">
      {/* Header Info & Manual Year Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 mb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#111113] text-[#E3C289] flex items-center justify-center shrink-0 shadow-xs">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-stone-900">
                {currentLang === 'tr' ? 'Tarihsel Zaman Cetveli' : 'Historical Timeline Ruler'}
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#C59B5F]/20 text-[#78350F] font-bold">
                {minYear} — {maxYear}
              </span>
            </div>
            <p className="text-[11px] text-stone-600 mt-0.5">
              {currentLang === 'tr'
                ? 'Sol veya sağ sürgüyü tutup kaydırın ya da aşağıdaki kutulara doğrudan yıl yazın.'
                : 'Drag either caliper handle left/right, slide the golden band, or type exact years.'}
            </p>
          </div>
        </div>

        {/* Manual Start & End Year Number Inputs + Live Count + Reset */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#C59B5F]/65 shadow-2xs">
            <label className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-stone-500">
              <span>{currentLang === 'tr' ? 'Başlangıç' : 'From'}</span>
              <input
                type="number"
                min={minYear}
                max={end - 1}
                value={startText}
                onChange={(e) => {
                  setStartText(e.target.value);
                  const val = parseInt(e.target.value, 10);
                  if (!Number.isNaN(val) && val >= minYear && val < end) {
                    onChange([val, end]);
                  }
                }}
                onBlur={commitStartInput}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitStartInput();
                }}
                aria-label={currentLang === 'tr' ? 'Başlangıç Yılı' : 'Start Year'}
                className="w-[62px] px-1.5 py-0.5 rounded-lg bg-[#FAF8F5] border border-stone-200 focus:border-[#111113] focus:bg-white text-xs font-mono font-bold text-[#111113] text-center outline-none tabular-nums"
              />
            </label>

            <span className="text-stone-400 font-mono text-xs">—</span>

            <label className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-stone-500">
              <span>{currentLang === 'tr' ? 'Bitiş' : 'To'}</span>
              <input
                type="number"
                min={start + 1}
                max={maxYear}
                value={endText}
                onChange={(e) => {
                  setEndText(e.target.value);
                  const val = parseInt(e.target.value, 10);
                  if (!Number.isNaN(val) && val <= maxYear && val > start) {
                    onChange([start, val]);
                  }
                }}
                onBlur={commitEndInput}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEndInput();
                }}
                aria-label={currentLang === 'tr' ? 'Bitiş Yılı' : 'End Year'}
                className="w-[62px] px-1.5 py-0.5 rounded-lg bg-[#FAF8F5] border border-stone-200 focus:border-[#111113] focus:bg-white text-xs font-mono font-bold text-[#111113] text-center outline-none tabular-nums"
              />
            </label>

            <span className="hidden sm:inline text-[10px] font-mono text-stone-400 pl-1">
              ({end - start} {currentLang === 'tr' ? 'Yıl' : 'Yrs'})
            </span>

            {filteredCount !== undefined && (
              <span className="px-2 py-0.5 rounded-full bg-[#111113] text-[#E3C289] text-[10px] font-mono font-bold ml-1 tabular-nums">
                {filteredCount} {currentLang === 'tr' ? 'Eser' : 'Works'}
              </span>
            )}
          </div>

          {!isResetDisabled && (
            <button
              type="button"
              onClick={() => onChange([minYear, maxYear])}
              title={currentLang === 'tr' ? 'Cetveli Sıfırla' : 'Reset Ruler'}
              className="px-2.5 py-2 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-600 hover:text-black transition-colors cursor-pointer text-xs flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[11px]">{currentLang === 'tr' ? 'Sıfırla' : 'Reset'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Dual-Handle Drag-Only Ruler */}
      <div className="relative pt-8 pb-2 px-3 select-none">
        {/* Background Mini Density Histogram */}
        <div className="h-7 w-full flex items-end gap-0.5 mb-1.5 px-0.5 pointer-events-none">
          {densityBins.map((height, i) => {
            const binYear = minYear + (i / 52) * totalSpan;
            const inRange = binYear >= start && binYear <= end;
            return (
              <div
                key={i}
                style={{ height: `${Math.max(10, height)}%` }}
                className={`flex-1 rounded-t-xs transition-colors duration-200 ${
                  inRange ? 'bg-[#C59B5F]/75' : 'bg-stone-300/60'
                }`}
              />
            );
          })}
        </div>

        {/* The Architectural Ruler Track (Clicking empty space does NOT jump) */}
        <div
          ref={trackRef}
          className="relative h-12 w-full rounded-xl bg-white border-2 border-stone-300 shadow-inner"
        >
          {/* Active Highlight Golden Band — Grabbable to slide the whole range */}
          <div
            onPointerDown={handleWindowPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              left: `${leftPercent}%`,
              width: `${widthPercent}%`,
            }}
            title={
              currentLang === 'tr'
                ? 'Aralığı birlikte kaydırmak için basılı tutup sürükleyin'
                : 'Drag band to pan the entire year window'
            }
            className={`absolute top-0 bottom-0 bg-[#C59B5F]/22 border-x-2 border-[#111113] z-10 touch-none ${
              dragMode === 'window' ? 'cursor-grabbing bg-[#C59B5F]/32' : 'cursor-grab hover:bg-[#C59B5F]/28'
            }`}
          />

          {/* Metric Ruler Ticks & Century Labels */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-[10px] z-0">
            {centuryMilestones.map((yr, idx) => {
              const posPercent = ((yr - minYear) / totalSpan) * 100;
              const isFirst = idx === 0;
              const isLast = idx === centuryMilestones.length - 1;
              return (
                <div
                  key={yr}
                  style={{ left: `${posPercent}%` }}
                  className={`absolute top-0 bottom-0 flex flex-col justify-between items-center ${
                    isFirst
                      ? 'translate-x-1.5 items-start'
                      : isLast
                        ? '-translate-x-full pr-1.5 items-end'
                        : '-translate-x-1/2'
                  }`}
                >
                  <span className="w-0.5 h-3.5 bg-stone-400" />
                  <span className="text-[9px] font-mono font-bold text-stone-500">
                    {yr}
                  </span>
                  <span className="w-0.5 h-2 bg-stone-300" />
                </div>
              );
            })}

            {Array.from({ length: 36 }).map((_, i) => (
              <span
                key={i}
                style={{ left: `${(i / 35) * 100}%` }}
                className="absolute top-0 w-px h-2 bg-stone-200"
              />
            ))}
          </div>

          {/* LEFT DRAG HANDLE (Start Year) */}
          <button
            type="button"
            role="slider"
            aria-label={currentLang === 'tr' ? 'Başlangıç yılı sürgüsü' : 'Start year handle'}
            aria-valuemin={minYear}
            aria-valuemax={end - 1}
            aria-valuenow={start}
            onPointerDown={handleStartPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={(e) => handleKeyAdjust('start', e)}
            style={{ left: `${leftPercent}%` }}
            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-30 touch-none outline-none group flex flex-col items-center ${
              dragMode === 'start' ? 'cursor-grabbing z-40 scale-105' : 'cursor-grab hover:scale-105'
            } transition-transform`}
          >
            {/* Floating Year Pill Above Left Handle */}
            <span
              className={`absolute -top-8 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold shadow-md whitespace-nowrap tabular-nums transition-colors ${
                dragMode === 'start'
                  ? 'bg-[#78350F] text-white'
                  : 'bg-[#111113] text-[#E3C289]'
              }`}
            >
              {start}
            </span>
            {/* Tactile Brass/Obsidian Grip */}
            <span
              className={`w-6 h-11 rounded-full bg-[#111113] border-2 flex items-center justify-center shadow-lg transition-colors ${
                dragMode === 'start'
                  ? 'border-amber-300 ring-4 ring-[#C59B5F]/35'
                  : 'border-[#E3C289] group-hover:border-amber-200'
              }`}
            >
              <GripVertical className="w-3.5 h-3.5 text-[#E3C289]" />
            </span>
          </button>

          {/* RIGHT DRAG HANDLE (End Year) */}
          <button
            type="button"
            role="slider"
            aria-label={currentLang === 'tr' ? 'Bitiş yılı sürgüsü' : 'End year handle'}
            aria-valuemin={start + 1}
            aria-valuemax={maxYear}
            aria-valuenow={end}
            onPointerDown={handleEndPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={(e) => handleKeyAdjust('end', e)}
            style={{ left: `${rightPercent}%` }}
            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-30 touch-none outline-none group flex flex-col items-center ${
              dragMode === 'end' ? 'cursor-grabbing z-40 scale-105' : 'cursor-grab hover:scale-105'
            } transition-transform`}
          >
            {/* Floating Year Pill Above Right Handle */}
            <span
              className={`absolute -top-8 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold shadow-md whitespace-nowrap tabular-nums transition-colors ${
                dragMode === 'end'
                  ? 'bg-[#78350F] text-white'
                  : 'bg-[#111113] text-[#E3C289]'
              }`}
            >
              {end}
            </span>
            {/* Tactile Brass/Obsidian Grip */}
            <span
              className={`w-6 h-11 rounded-full bg-[#111113] border-2 flex items-center justify-center shadow-lg transition-colors ${
                dragMode === 'end'
                  ? 'border-amber-300 ring-4 ring-[#C59B5F]/35'
                  : 'border-[#E3C289] group-hover:border-amber-200'
              }`}
            >
              <GripVertical className="w-3.5 h-3.5 text-[#E3C289]" />
            </span>
          </button>
        </div>
      </div>

      {/* Quick Era Presets Row */}
      <div className="mt-4 pt-3 border-t border-stone-200/60">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-stone-500 shrink-0 mr-1">
            {currentLang === 'tr' ? 'Dönem Seç:' : 'Quick Era:'}
          </span>
          {PRESET_PERIODS.map((p) => {
            const isMatch = start === p.range[0] && end === p.range[1];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange(p.range)}
                className={`text-[11px] px-2.5 py-1 rounded-full whitespace-nowrap transition-all duration-200 cursor-pointer font-medium border ${
                  isMatch
                    ? 'bg-[#111113] text-white border-[#111113] shadow-xs'
                    : 'bg-white hover:bg-stone-100 text-stone-700 border-stone-200 hover:border-stone-400'
                }`}
              >
                {currentLang === 'tr' ? p.labelTr : p.labelEn}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
