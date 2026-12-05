import { useEffect, useRef, useState } from "react";
import { BookOpen, BookmarkCheck, BookmarkPlus, ExternalLink, Loader2, X } from "lucide-react";
import type { ActiveSelection } from "../types/reader.ts";

interface LookupPopoverProps {
  selection: ActiveSelection;
  loading: boolean;
  bodyText: string;
  sourceUrl?: string;
  providerLabel?: string;
  isSentence: boolean;
  errorMessage?: string;
  onOpenGrammar: () => void;
  onSave: () => Promise<void>;
  onClose: () => void;
}

export function LookupPopover({
  selection,
  loading,
  bodyText,
  sourceUrl,
  providerLabel,
  isSentence,
  errorMessage,
  onOpenGrammar,
  onSave,
  onClose,
}: LookupPopoverProps) {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number }>({
    left: selection.x,
    top: selection.y + 12,
  });
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setSavedFeedback(false);
  }, [selection.text]);

  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    const width = el.offsetWidth || 340;
    const height = el.offsetHeight || 220;
    const left = Math.max(12, Math.min(selection.x, window.innerWidth - width - 16));
    let top = selection.y + 12;
    if (top + height > window.innerHeight - 12) {
      top = Math.max(12, selection.y - height - 12);
    }
    setCoords({ left, top });
  }, [selection.x, selection.y, bodyText, loading, errorMessage]);

  const handleSave = async () => {
    await onSave();
    setSavedFeedback(true);
  };

  return (
    <div
      ref={popoverRef}
      id="tooltip"
      role="dialog"
      aria-label={`Lookup for ${selection.text}`}
      style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
      className="fixed z-50 w-[min(360px,calc(100vw-24px))] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-4 text-sm"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <div id="tt-word" className="font-display text-lg font-semibold text-rose-700 dark:text-rose-400 break-words">
            {selection.text}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{isSentence ? "Phrase translation" : "Dictionary lookup"}</span>
            {providerLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{providerLabel}</span>
              </>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close lookup"
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        id="tt-def"
        className="max-h-44 overflow-y-auto text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line mb-3 pr-1"
      >
        {loading ? (
          <span className="inline-flex items-center gap-2 text-slate-500 dark:text-slate-400 italic py-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600 dark:text-rose-400" />
            {isSentence ? "Translating phrase..." : "Looking up Wiktionary..."}
          </span>
        ) : errorMessage ? (
          <span className="text-rose-700 dark:text-rose-400">{errorMessage}</span>
        ) : (
          bodyText
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <button
            id="tt-more"
            type="button"
            onClick={onOpenGrammar}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Grammar &amp; Examples
          </button>
          <button
            id="tt-save"
            type="button"
            onClick={handleSave}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-rose-700 dark:bg-rose-600 text-white hover:bg-rose-800 dark:hover:bg-rose-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {savedFeedback ? (
              <>
                <BookmarkCheck className="h-3.5 w-3.5" />
                Saved
              </>
            ) : (
              <>
                <BookmarkPlus className="h-3.5 w-3.5" />
                Save
              </>
            )}
          </button>
        </div>
        {sourceUrl && !isSentence && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open on Wiktionary"
            className="p-1.5 rounded-md text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}
