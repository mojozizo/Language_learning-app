import { useMemo, useRef, useState } from "react";
import { Download, Layers, Loader2, Search, Trash2, Upload, X } from "lucide-react";
import type { DrawerTab, GrammarResponse, VocabEntry, VocabScope } from "../types/reader.ts";
import { MarkdownBlocks } from "./MarkdownBlocks.tsx";

interface StudyDrawerProps {
  isOpen: boolean;
  activeTab: DrawerTab;
  pdfName: string;
  grammarLoading: boolean;
  grammarData: GrammarResponse | null;
  grammarContext: string;
  grammarError: string;
  vocabList: VocabEntry[];
  vocabScope: VocabScope;
  onClose: () => void;
  onTabChange: (tab: DrawerTab) => void;
  onScopeChange: (scope: VocabScope) => void;
  onSaveFromGrammar: () => Promise<void>;
  onDeleteVocab: (id: string) => Promise<void>;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<number>;
  onStartQuiz: (deck: VocabEntry[]) => void;
  onJumpToPage?: (page: number) => void;
}

export function StudyDrawer({
  isOpen,
  activeTab,
  pdfName,
  grammarLoading,
  grammarData,
  grammarContext,
  grammarError,
  vocabList,
  vocabScope,
  onClose,
  onTabChange,
  onScopeChange,
  onSaveFromGrammar,
  onDeleteVocab,
  onExportJson,
  onImportJson,
  onStartQuiz,
  onJumpToPage,
}: StudyDrawerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const [importNotice, setImportNotice] = useState<string>("");
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const filteredVocab = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vocabList.filter((item) => {
      if (vocabScope === "current" && pdfName && item.pdfName !== pdfName) {
        return false;
      }
      if (!q) return true;
      return (
        item.word.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q) ||
        item.grammarAnalysis.toLowerCase().includes(q) ||
        item.contextSentence.toLowerCase().includes(q)
      );
    });
  }, [vocabList, vocabScope, pdfName, searchQuery]);

  if (!isOpen) return null;

  const handleSaveGrammar = async () => {
    await onSaveFromGrammar();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const count = await onImportJson(file);
      setImportNotice(`Imported ${count} new ${count === 1 ? "word" : "words"}.`);
      setTimeout(() => setImportNotice(""), 3000);
    } catch (err) {
      setImportNotice(err instanceof Error ? err.message : "Import failed.");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <aside
      id="side-panel"
      aria-label="Study Side Panel"
      className="open w-full sm:w-[420px] border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shrink-0 h-full overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <h3 id="panel-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          {activeTab === "grammar" ? "Grammar & Examples" : "My Vocabulary"}
        </h3>
        <button
          id="panel-close"
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div id="panel-tabs" className="flex border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          id="tab-grammar"
          type="button"
          onClick={() => onTabChange("grammar")}
          className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === "grammar"
              ? "active border-rose-600 text-rose-700 dark:text-rose-400"
              : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          Grammar
        </button>
        <button
          id="tab-vocab"
          type="button"
          onClick={() => onTabChange("vocab")}
          className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === "vocab"
              ? "active border-rose-600 text-rose-700 dark:text-rose-400"
              : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          Vocabulary ({filteredVocab.length})
        </button>
      </div>

      <div id="panel-body" className="flex-1 overflow-y-auto p-4">
        {activeTab === "grammar" ? (
          <div id="grammar-view" className="space-y-4">
            {grammarLoading ? (
              <div className="flex items-center gap-2.5 py-6 text-sm text-slate-500 dark:text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-rose-600 dark:text-rose-400" />
                <span>Analyzing grammar &amp; usage...</span>
              </div>
            ) : grammarError ? (
              <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-800 dark:text-rose-300">
                {grammarError}
              </div>
            ) : grammarData ? (
              <>
                <div className="space-y-1">
                  <div className="font-display text-2xl font-semibold text-rose-700 dark:text-rose-400 break-words">
                    {grammarData.text}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    AI breakdown via {grammarData.provider}
                  </div>
                </div>

                {grammarContext && (
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 p-3 text-xs text-slate-600 dark:text-slate-300 italic">
                    “{grammarContext}”
                  </div>
                )}

                <div className="pt-1">
                  <MarkdownBlocks content={grammarData.analysis} />
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleSaveGrammar}
                    className="w-full py-2.5 px-4 rounded-lg bg-rose-700 dark:bg-rose-600 text-white text-sm font-medium hover:bg-rose-800 dark:hover:bg-rose-500 transition-colors"
                  >
                    {savedNotice ? "Saved to Vocabulary!" : "Save to Vocabulary"}
                  </button>
                </div>
              </>
            ) : (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Select any German word or phrase in the PDF and click{" "}
                <span className="font-medium text-slate-700 dark:text-slate-200">Grammar &amp; Examples</span>{" "}
                to view conjugation, gender, case notes, and examples.
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="vocab-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search words, definitions, context..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => onScopeChange("current")}
                  disabled={!pdfName}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    vocabScope === "current" && pdfName
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 disabled:opacity-40"
                  }`}
                >
                  This PDF
                </button>
                <button
                  type="button"
                  onClick={() => onScopeChange("all")}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    vocabScope === "all" || !pdfName
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  All PDFs
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  id="btn-export-vocab"
                  type="button"
                  onClick={onExportJson}
                  disabled={vocabList.length === 0}
                  title="Export vocabulary as JSON"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export
                </button>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  title="Import vocabulary from JSON"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleImportChange}
                />
              </div>
            </div>

            {importNotice && (
              <div className="text-xs text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-md px-3 py-2">
                {importNotice}
              </div>
            )}

            {filteredVocab.length > 0 && (
              <button
                type="button"
                onClick={() => onStartQuiz(filteredVocab)}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white text-xs font-semibold transition-colors"
              >
                <Layers className="h-3.5 w-3.5" />
                Practice {filteredVocab.length} {filteredVocab.length === 1 ? "Card" : "Cards"} in Flashcards
              </button>
            )}

            {filteredVocab.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                {searchQuery
                  ? "No saved words match your search."
                  : "No saved words yet. Select a word in the PDF and click Save."}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredVocab.map((item) => (
                  <article
                    key={item.id}
                    className="vocab-card rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="vc-word font-display text-base font-semibold text-rose-700 dark:text-rose-400 break-words">
                        {item.word}
                      </h4>
                      <button
                        type="button"
                        onClick={() => onDeleteVocab(item.id)}
                        aria-label={`Delete ${item.word}`}
                        className="vc-del p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {(item.definition || item.grammarAnalysis) && (
                      <p className="vc-def text-xs text-slate-700 dark:text-slate-300 line-clamp-3 whitespace-pre-line">
                        {item.definition || item.grammarAnalysis}
                      </p>
                    )}

                    {item.contextSentence && (
                      <p className="text-[11px] italic text-slate-500 dark:text-slate-400 line-clamp-2">
                        “{item.contextSentence}”
                      </p>
                    )}

                    <div className="vc-meta flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {item.pageNumber ? (
                        <button
                          type="button"
                          onClick={() => onJumpToPage?.(item.pageNumber!)}
                          className="hover:underline text-sky-700 dark:text-sky-400"
                        >
                          p.{item.pageNumber}
                        </button>
                      ) : (
                        <span>p.?</span>
                      )}
                      {item.pdfName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans truncate max-w-[140px]">{item.pdfName}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>Mastery {item.masteryCount}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.createdAt.split("T")[0]}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
