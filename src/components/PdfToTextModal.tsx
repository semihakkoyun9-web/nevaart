import React, { useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  X,
  FileText,
  Upload,
  Copy,
  Check,
  Download,
  Trash2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfToTextModalProps {
  currentLang: 'tr' | 'en';
  onClose: () => void;
}

export const PdfToTextModal: React.FC<PdfToTextModalProps> = ({ currentLang, onClose }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>('');
  const [pageCount, setPageCount] = useState<number>(0);
  const [progress, setProgress] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [extractedText, setExtractedText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const processPdfFile = async (file: File) => {
    setErrorMsg(null);
    setExtractedText('');
    setPageCount(0);
    setProgress(0);

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg(
        currentLang === 'tr'
          ? 'Lütfen geçerli bir PDF dosyası (.pdf) seçin.'
          : 'Please select a valid PDF (.pdf) file.'
      );
      return;
    }

    setFileName(file.name);
    setIsProcessing(true);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      const total = pdf.numPages;
      setPageCount(total);

      const pageTexts: string[] = [];

      for (let pageNum = 1; pageNum <= total; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();

        let lastY: number | null = null;
        const lines: string[] = [];
        let currentLine = '';

        for (const item of content.items as any[]) {
          const str = typeof item.str === 'string' ? item.str : '';
          const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;

          if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
            if (currentLine.trim()) lines.push(currentLine.trim());
            currentLine = str;
          } else {
            currentLine += (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ') ? ' ' : '') + str;
          }
          if (y !== null) lastY = y;
        }
        if (currentLine.trim()) lines.push(currentLine.trim());

        const pageBody = lines.join('\n').trim();
        pageTexts.push(
          `--- ${currentLang === 'tr' ? 'Sayfa' : 'Page'} ${pageNum} / ${total} ---\n${pageBody || (currentLang === 'tr' ? '[Bu sayfada seçilebilir metin bulunamadı]' : '[No selectable text on this page]')}`
        );

        setProgress(Math.round((pageNum / total) * 100));
      }

      const fullOutput = pageTexts.join('\n\n').trim();
      setExtractedText(fullOutput);

      if (!fullOutput.replace(/---.*?---/g, '').replace(/\[.*?\]/g, '').trim()) {
        setErrorMsg(
          currentLang === 'tr'
            ? 'PDF okundu ancak içinde metin katmanı bulunamadı (yalnızca taranmış görsel içeren bir PDF olabilir).'
            : 'PDF was parsed, but no text layer was found (it may be a scanned image-only PDF).'
        );
      }
    } catch (err: any) {
      setErrorMsg(
        currentLang === 'tr'
          ? `PDF dönüştürülürken hata oluştu: ${err?.message || 'Dosya okunamadı.'}`
          : `Failed to parse PDF: ${err?.message || 'Unable to read file.'}`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processPdfFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processPdfFile(file);
  };

  const handleCopy = async () => {
    if (!extractedText) return;
    try {
      await navigator.clipboard.writeText(extractedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleDownloadTxt = () => {
    if (!extractedText) return;
    const blob = new Blob([extractedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(fileName || 'nevaart-pdf').replace(/\.pdf$/i, '')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wordCount = extractedText.trim() ? extractedText.trim().split(/\s+/).length : 0;
  const charCount = extractedText.length;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF8F5] border border-[#E8E2D9] w-full max-w-3xl rounded-3xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="bg-[#111113] text-white px-6 py-4 flex items-center justify-between gap-3 border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-[#C59B5F]/20 border border-[#C59B5F]/50 text-[#E3C289] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-serif text-xl font-semibold text-white leading-tight">
                {currentLang === 'tr' ? "PDF'den Metne Dönüştürücü" : 'PDF to Text Converter'}
              </h3>
              <p className="text-[11px] font-mono text-stone-400">
                {currentLang === 'tr'
                  ? 'Tarayıcınızda güvenli, anlık PDF metin çıkarma aracı (PDF.js)'
                  : 'Instant client-side PDF text extraction (PDF.js)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={currentLang === 'tr' ? 'Kapat' : 'Close'}
            className="p-2 text-stone-400 hover:text-white hover:bg-white/10 rounded-full cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-[#C59B5F] bg-amber-50/70 scale-[1.01]'
                : 'border-stone-300 bg-white hover:border-[#111113] hover:bg-stone-50/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-[#111113] text-[#E3C289] flex items-center justify-center mx-auto mb-3 shadow-md">
              {isProcessing ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
            </div>
            <p className="font-serif text-lg font-semibold text-stone-900">
              {isProcessing
                ? currentLang === 'tr'
                  ? `PDF Dönüştürülüyor... (%${progress})`
                  : `Extracting PDF Text... (${progress}%)`
                : currentLang === 'tr'
                  ? 'PDF Dosyanızı Buraya Sürükleyin veya Seçin'
                  : 'Drag & Drop Your PDF Here or Click to Browse'}
            </p>
            <p className="text-xs text-stone-500 mt-1">
              {fileName
                ? `${currentLang === 'tr' ? 'Seçilen dosya:' : 'Selected file:'} ${fileName}`
                : currentLang === 'tr'
                  ? 'Dosyanız sunucuya yüklenmez, doğrudan tarayıcınızda metne çevrilir.'
                  : 'Processed 100% locally in your browser without uploading to a server.'}
            </p>

            {isProcessing && (
              <div className="w-full max-w-xs mx-auto h-1.5 bg-stone-200 rounded-full overflow-hidden mt-4">
                <div
                  className="h-full bg-[#C59B5F] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 rounded-2xl text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {extractedText && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-stone-600">
                  <span className="px-2.5 py-1 bg-white border border-[#E8E2D9] rounded-full">
                    {pageCount} {currentLang === 'tr' ? 'Sayfa' : 'Pages'}
                  </span>
                  <span className="px-2.5 py-1 bg-white border border-[#E8E2D9] rounded-full">
                    {wordCount.toLocaleString('tr-TR')} {currentLang === 'tr' ? 'Kelime' : 'Words'}
                  </span>
                  <span className="px-2.5 py-1 bg-white border border-[#E8E2D9] rounded-full">
                    {charCount.toLocaleString('tr-TR')} {currentLang === 'tr' ? 'Karakter' : 'Chars'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3.5 py-1.5 bg-white hover:bg-stone-100 border border-stone-300 text-stone-800 text-xs font-semibold rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? (currentLang === 'tr' ? 'Kopyalandı' : 'Copied') : (currentLang === 'tr' ? 'Kopyala' : 'Copy')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="px-3.5 py-1.5 bg-[#111113] hover:bg-stone-800 text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#E3C289]" />
                    <span>{currentLang === 'tr' ? '.TXT İndir' : 'Download .TXT'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExtractedText('');
                      setFileName('');
                      setPageCount(0);
                      setErrorMsg(null);
                    }}
                    title={currentLang === 'tr' ? 'Temizle' : 'Clear'}
                    className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-full cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <textarea
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                rows={12}
                className="w-full p-4 bg-white border border-[#E8E2D9] focus:border-[#111113] rounded-2xl text-xs font-mono text-stone-800 leading-relaxed outline-none resize-y"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
