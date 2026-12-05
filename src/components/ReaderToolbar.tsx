import { useEffect, useState } from "react";
import { BookMarked, ChevronLeft, ChevronRight, FileUp, Layers, Moon, Sun } from "lucide-react";
import type { ThemeMode } from "../types/reader.ts";

interface ReaderToolbarProps {
  pdfName: string;
  currentPage: number;
  totalPages: number;
  scale: number;
  theme: ThemeMode;
  vocabCount: number;
  onPrevPage: () => void;
  onNextPage: () => void;
  onJumpToPage: (page: number) => void;
  onScaleChange: (scale: number) => void;
  onToggleTheme: () => void;
  onOpenVocab: () => void;
  onOpenQuiz: () => void;
  onUploadFile: (file: File) => void;
}

const ZOOM_OPTIONS = [0.75, 1.0, 1.25, 1.5, 2.0];

export function ReaderToolbar({
  pdfName,
  currentPage,
  totalPages,
  scale,
  theme,
  vocabCount,
  onPrevPage,
  onNextPage,
  onJumpToPage,
  onScaleChange,
  onToggleTheme,
  onOpenVocab,
  onOpenQuiz,
  onUploadFile,
}: ReaderToolbarProps) {
  const [pageInput, setPageInput] = useState(String(currentPage));

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  const commitPageJump = () => {
    if (totalPages <= 0) return;
    const parsed = parseInt(pageInput, 10);
    if (Number.isNaN(parsed)) {
      setPageInput(String(currentPage));
      return;
    }
    const clamped = Math.max(1, Math.min(totalPages, parsed));
    setPageInput(String(clamped));
    if (clamped !== currentPage) {
      onJumpToPage(clamped);
    }
  };

  return (
    <header className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 overflow-x-auto">
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-display text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          German Reader
        </span>

        {pdfName && (
          <>
            <span className="text-slate-300 dark:text-slate-700 select-none" aria-hidden="true">
              /
            </span>
            <span
              id="pdf-name"
              title={pdfName}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate max-w-[180px]"
            >
              {pdfName}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-1">
          <button
            id="btn-prev"
            type="button"
            onClick={onPrevPage}
            disabled={totalPages === 0 || currentPage <= 1}
            title="Previous page"
            aria-label="Previous page"
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitPageJump();
            }}
            className="flex items-center gap-1.5 px-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums"
          >
            <label htmlFor="page-jump-input" className="sr-only">
              Jump to page
            </label>
            <input
              id="page-jump-input"
              type="text"
              inputMode="numeric"
              aria-label="Page number"
              disabled={totalPages === 0}
              value={totalPages > 0 ? pageInput : "0"}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={commitPageJump}
              className="w-11 text-center py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:opacity-50"
            />
            <span id="page-num" className="whitespace-nowrap">
              {totalPages > 0 ? `${currentPage} / ${totalPages}` : "0 / 0"}
            </span>
          </form>

          <button
            id="btn-next"
            type="button"
            onClick={onNextPage}
            disabled={totalPages === 0 || currentPage >= totalPages}
            title="Next page"
            aria-label="Next page"
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <select
          id="scale"
          aria-label="Zoom level"
          value={String(scale)}
          onChange={(e) => onScaleChange(parseFloat(e.target.value))}
          className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
        >
          {ZOOM_OPTIONS.map((z) => (
            <option key={z} value={z.toFixed(2).replace(/\.00$/, ".0")}>
              {Math.round(z * 100)}%
            </option>
          ))}
        </select>

        {totalPages > 0 && (
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors whitespace-nowrap shrink-0">
            <FileUp className="h-3.5 w-3.5" />
            <span>Open PDF</span>
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadFile(f);
              }}
            />
          </label>
        )}

        <button
          id="btn-theme"
          type="button"
          onClick={onToggleTheme}
          title={theme === "dark" ? "Switch to light reader mode" : "Switch to dark reader mode"}
          aria-label={theme === "dark" ? "Switch to light reader mode" : "Switch to dark reader mode"}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
        >
          {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          <span className="hidden lg:inline">{theme === "dark" ? "Light" : "Dark"}</span>
        </button>

        <button
          id="btn-flashcards"
          type="button"
          onClick={onOpenQuiz}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Layers className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
          <span>Flashcards</span>
        </button>

        <button
          id="btn-vocab"
          type="button"
          onClick={onOpenVocab}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-700 dark:bg-rose-600 text-xs font-medium text-white hover:bg-rose-800 dark:hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0 font-sans"
        >
          <BookMarked className="h-3.5 w-3.5" />
          <span>{vocabCount > 0 ? `My Vocabulary (${vocabCount})` : "My Vocabulary"}</span>
        </button>
      </div>
    </header>
  );
}
