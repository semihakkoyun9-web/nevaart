import React, { useMemo } from 'react';
import { Calendar, RotateCcw, Sparkles } from 'lucide-react';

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
  { id: 'early20th', labelTr: 'Çallı Kuşağı & Erken Cumhuriyet (1900–1950)', labelEn: 'Early Republic & Çallı (1900–1950)', range: [1900, 1950] },
  { id: 'modern', labelTr: 'Çağdaş Dönem (1951–2026)', labelEn: 'Contemporary (1951–2026)', range: [1951, 2026] },
];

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

  const totalSpan = maxYear - minYear;
  const leftPercent = Math.max(0, Math.min(100, ((start - minYear) / totalSpan) * 100));
  const rightPercent = Math.max(0, Math.min(100, ((maxYear - end) / totalSpan) * 100));
  const widthPercent = Math.max(0, 100 - leftPercent - rightPercent);

  // Milestone centuries
  const centuryMilestones = [1400, 1500, 1600, 1700, 1800, 1900, 2000, 2026];

  // Distribution dots along the ruler
  const densityBins = useMemo(() => {
    const bins = new Array(50).fill(0);
    for (const yr of artworkYears) {
      if (yr >= minYear && yr <= maxYear) {
        const idx = Math.min(49, Math.floor(((yr - minYear) / totalSpan) * 50));
        bins[idx] += 1;
      }
    }
    const maxVal = Math.max(1, ...bins);
    return bins.map((count) => Math.min(100, Math.round((count / maxVal) * 100)));
  }, [artworkYears, minYear, maxYear, totalSpan]);

  const handleStartChange = (val: number) => {
    const newStart = Math.min(val, end - 5);
    onChange([Math.max(minYear, newStart), end]);
  };

  const handleEndChange = (val: number) => {
    const newEnd = Math.max(val, start + 5);
    onChange([start, Math.min(maxYear, newEnd)]);
  };

  const isResetDisabled = start === minYear && end === maxYear;

  return (
    <div className="bg-[#FAF8F5] border border-stone-200/90 rounded-2xl p-4 sm:p-5 shadow-xs transition-all duration-300">
      {/* Header Info Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#111113] text-[#E3C289] flex items-center justify-center shrink-0 shadow-xs">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-stone-900">
                {currentLang === 'tr' ? 'Tarihsel Zaman Cetveli' : 'Historical Timeline Ruler'}
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#C59B5F]/20 text-[#78350F] font-bold">
                {minYear} — {maxYear}
              </span>
            </div>
            <p className="text-[11px] text-stone-600">
              {currentLang === 'tr'
                ? 'Cetveli iki yana kaydırarak dilediğiniz yıl aralığındaki eserleri canlı olarak süzün.'
                : 'Slide the calipers to dynamically filter artworks by specific year spans.'}
            </p>
          </div>
        </div>

        {/* Selected Period Badge & Reset */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="px-3.5 py-1.5 rounded-xl bg-white border border-[#C59B5F]/60 text-stone-900 shadow-2xs flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#C59B5F]" />
            <span className="text-xs font-mono font-bold text-[#111113]">
              {start} — {end}
            </span>
            <span className="text-[11px] font-mono text-stone-500">
              ({end - start} {currentLang === 'tr' ? 'Yıl' : 'Yrs'})
            </span>
            {filteredCount !== undefined && (
              <span className="px-2 py-0.5 rounded-full bg-[#111113] text-[#E3C289] text-[10px] font-mono font-bold ml-1">
                {filteredCount} {currentLang === 'tr' ? 'Eser' : 'Works'}
              </span>
            )}
          </div>

          {!isResetDisabled && (
            <button
              type="button"
              onClick={() => onChange([minYear, maxYear])}
              title={currentLang === 'tr' ? 'Cetveli Sıfırla' : 'Reset Ruler'}
              className="p-2 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-600 hover:text-black transition-colors cursor-pointer text-xs flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[11px]">{currentLang === 'tr' ? 'Sıfırla' : 'Reset'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Ruler Display & Sliders Track */}
      <div className="relative pt-6 pb-2 px-2 select-none">
        {/* Background Mini Density Dots */}
        <div className="h-6 w-full flex items-end gap-0.5 opacity-60 mb-1 px-1">
          {densityBins.map((height, i) => (
            <div
              key={i}
              style={{ height: `${Math.max(12, height)}%` }}
              className="flex-1 bg-stone-300 rounded-t-xs transition-all duration-200 hover:bg-[#C59B5F]"
            />
          ))}
        </div>

        {/* The Metric Ruler Body */}
        <div className="relative h-12 w-full rounded-xl bg-white border-2 border-stone-300 overflow-hidden shadow-inner flex items-stretch">
          {/* Active Highlight Golden Track */}
          <div
            style={{
              left: `${leftPercent}%`,
              width: `${widthPercent}%`,
            }}
            className="absolute top-0 bottom-0 bg-[#C59B5F]/20 border-x-2 border-[#111113] pointer-events-none transition-none shadow-sm z-10"
          >
            <div className="absolute top-0 bottom-0 left-0 right-0 bg-[linear-gradient(90deg,transparent_0%,rgba(197,155,95,0.15)_50%,transparent_100%)]" />
          </div>

          {/* Metric ruler ticks: Centurial & Decade graduation marks */}
          <div className="absolute inset-0 flex justify-between pointer-events-none px-2 z-0">
            {centuryMilestones.map((yr, idx) => {
              const posPercent = ((yr - minYear) / totalSpan) * 100;
              const isFirst = idx === 0;
              const isLast = idx === centuryMilestones.length - 1;
              return (
                <div
                  key={yr}
                  style={{ left: `${posPercent}%` }}
                  className={`absolute top-0 bottom-0 flex flex-col justify-between items-center -translate-x-1/2 ${
                    isFirst ? 'translate-x-0 items-start' : isLast ? '-translate-x-full items-end' : ''
                  }`}
                >
                  {/* Tall tick line */}
                  <span className="w-0.5 h-4 bg-stone-400" />
                  {/* Century label on the ruler */}
                  <span className="text-[9px] font-mono font-bold text-stone-500 pb-1">
                    {yr}
                  </span>
                  {/* Bottom tick line */}
                  <span className="w-0.5 h-2 bg-stone-300" />
                </div>
              );
            })}

            {/* Sub-decade small tick marks */}
            {Array.from({ length: 30 }).map((_, i) => (
              <span
                key={i}
                style={{ left: `${(i / 29) * 100}%` }}
                className="absolute top-0 w-px h-2 bg-stone-200 pointer-events-none"
              />
            ))}
          </div>

          {/* Dual Range Inputs overlaid directly on top */}
          <input
            type="range"
            min={minYear}
            max={maxYear}
            step={1}
            value={start}
            onChange={(e) => handleStartChange(Number(e.target.value))}
            aria-label={currentLang === 'tr' ? 'Başlangıç Yılı' : 'Start Year'}
            className="timeline-slider-thumb absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20"
          />
          <input
            type="range"
            min={minYear}
            max={maxYear}
            step={1}
            value={end}
            onChange={(e) => handleEndChange(Number(e.target.value))}
            aria-label={currentLang === 'tr' ? 'Bitiş Yılı' : 'End Year'}
            className="timeline-slider-thumb absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20"
          />
        </div>

        {/* Visual Caliper Thumbs (Brass markers) showing exact selected years */}
        <div
          style={{ left: `${leftPercent}%` }}
          className="absolute top-7 -translate-x-1/2 pointer-events-none flex flex-col items-center z-30 transition-none"
        >
          <div className="px-2 py-0.5 rounded-md bg-[#111113] text-[#E3C289] text-[10px] font-mono font-bold shadow-md whitespace-nowrap -translate-y-6">
            ▲ {start}
          </div>
          <div className="w-4 h-9 rounded-full bg-[#111113] border-2 border-[#E3C289] shadow-md flex items-center justify-center">
            <span className="w-1 h-3 bg-[#E3C289] rounded-full" />
          </div>
        </div>

        <div
          style={{ left: `${100 - rightPercent}%` }}
          className="absolute top-7 -translate-x-1/2 pointer-events-none flex flex-col items-center z-30 transition-none"
        >
          <div className="px-2 py-0.5 rounded-md bg-[#111113] text-[#E3C289] text-[10px] font-mono font-bold shadow-md whitespace-nowrap -translate-y-6">
            ▲ {end}
          </div>
          <div className="w-4 h-9 rounded-full bg-[#111113] border-2 border-[#E3C289] shadow-md flex items-center justify-center">
            <span className="w-1 h-3 bg-[#E3C289] rounded-full" />
          </div>
        </div>
      </div>

      {/* Quick Era Presets row */}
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
                    ? 'bg-[#111113] text-white border-[#111113] shadow-xs scale-102'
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
