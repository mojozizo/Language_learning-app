import { useCallback, useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import type {
  ActiveSelection,
  DrawerTab,
  GrammarResponse,
  LookupResponse,
  QuizRating,
  ReadingProgress,
  ThemeMode,
  VocabEntry,
  VocabScope,
} from "./types/reader.ts";
import { isSentenceSelection } from "./utils/textSelection.ts";
import { fetchGrammarAnalysis, fetchTranslation, lookupWord } from "./services/api.ts";
import {
  buildPdfKey,
  deleteVocabulary,
  getReadingProgress,
  getThemePreference,
  importVocabulary,
  listRecentBooks,
  listVocabulary,
  saveReadingProgress,
  saveVocabulary,
  setThemePreference,
  updateVocabMastery,
  validateAndNormalizeImportedEntries,
} from "./services/storage.ts";
import { ReaderToolbar } from "./components/ReaderToolbar.tsx";
import { PdfReaderStage } from "./components/PdfReaderStage.tsx";
import { LookupPopover } from "./components/LookupPopover.tsx";
import { StudyDrawer } from "./components/StudyDrawer.tsx";
import { FlashcardQuizModal } from "./components/FlashcardQuizModal.tsx";

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getThemePreference());
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfName, setPdfName] = useState("");
  const [pdfKey, setPdfKey] = useState("");
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.5);
  const [jumpTarget, setJumpTarget] = useState<{ page: number; nonce: number } | null>(null);
  const jumpCounterRef = useRef(1);

  const [activeSelection, setActiveSelection] = useState<ActiveSelection | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupData, setLookupData] = useState<LookupResponse | null>(null);
  const [lookupText, setLookupText] = useState("");
  const [lookupProvider, setLookupProvider] = useState("");
  const [lookupError, setLookupError] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("vocab");
  const [vocabScope, setVocabScope] = useState<VocabScope>("current");
  const [grammarLoading, setGrammarLoading] = useState(false);
  const [grammarData, setGrammarData] = useState<GrammarResponse | null>(null);
  const [grammarContext, setGrammarContext] = useState("");
  const [grammarError, setGrammarError] = useState("");

  const [vocabList, setVocabList] = useState<VocabEntry[]>([]);
  const [recentBooks, setRecentBooks] = useState<ReadingProgress[]>([]);
  const [quizDeck, setQuizDeck] = useState<VocabEntry[] | null>(null);
  const [bannerError, setBannerError] = useState("");

  const refreshLocalData = useCallback(async () => {
    try {
      const [vocab, books] = await Promise.all([listVocabulary(), listRecentBooks()]);
      setVocabList(vocab);
      setRecentBooks(books);
    } catch (err) {
      console.error("Failed reading local storage:", err);
    }
  }, []);

  useEffect(() => {
    setThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    refreshLocalData();
  }, [refreshLocalData]);

  // Close lookup popover on Escape or outside click
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveSelection(null);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("#tooltip") || target.closest("#side-panel") || target.closest(".textLayer")) {
        return;
      }
      setActiveSelection(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onMouseDown);
    };
  }, []);

  // Persist reading progress whenever page or scale changes for an open PDF
  useEffect(() => {
    if (!pdfDoc || !pdfKey || totalPages <= 0) return;
    const timer = setTimeout(() => {
      saveReadingProgress({
        pdfKey,
        pdfName,
        lastPage: currentPage,
        totalPages,
        zoomScale: scale,
        updatedAt: new Date().toISOString(),
      })
        .then(() => listRecentBooks().then(setRecentBooks))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [pdfDoc, pdfKey, pdfName, currentPage, totalPages, scale]);

  const handleFileSelected = useCallback(async (file: File) => {
    try {
      setBannerError("");
      setActiveSelection(null);
      const buffer = await file.arrayBuffer();
      const loadedDoc = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
      const key = buildPdfKey(file.name, file.size);
      const saved = await getReadingProgress(key);

      setPdfDoc(loadedDoc);
      setPdfName(file.name);
      setPdfKey(key);
      setTotalPages(loadedDoc.numPages);

      const resumePage = saved ? Math.min(saved.lastPage, loadedDoc.numPages) : 1;
      if (saved?.zoomScale) {
        setScale(saved.zoomScale);
      }
      setCurrentPage(resumePage);
      if (resumePage > 1) {
        setJumpTarget({ page: resumePage, nonce: jumpCounterRef.current++ });
      }
    } catch (err) {
      setBannerError(err instanceof Error ? `Could not open PDF: ${err.message}` : "Could not open PDF.");
    }
  }, []);

  const handleJumpToPage = useCallback(
    (page: number) => {
      if (totalPages <= 0) return;
      const clamped = Math.max(1, Math.min(totalPages, page));
      setCurrentPage(clamped);
      setJumpTarget({ page: clamped, nonce: jumpCounterRef.current++ });
    },
    [totalPages]
  );

  const handleTextSelected = useCallback(async (selection: ActiveSelection | null) => {
    setActiveSelection(selection);
    if (!selection) return;

    setLookupLoading(true);
    setLookupData(null);
    setLookupText("");
    setLookupProvider("");
    setLookupError("");

    const sentence = isSentenceSelection(selection.text);
    try {
      if (sentence) {
        const res = await fetchTranslation(selection.text, "german");
        setLookupText(res.translation || "No translation available.");
        setLookupProvider(res.provider !== "none" ? res.provider : "");
        setLookupData({
          word: selection.text,
          definitions: res.translation,
          language: "german",
          source_url: "",
          found: true,
        });
      } else {
        const res = await lookupWord(selection.text);
        setLookupData(res);
        setLookupProvider("Wiktionary");
        setLookupText(
          res.found
            ? res.definitions.slice(0, 600)
            : 'Not found in Wiktionary. Click "Grammar & Examples" for AI analysis.'
        );
      }
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Lookup request failed.");
    } finally {
      setLookupLoading(false);
    }
  }, []);

  const handleOpenGrammar = useCallback(async () => {
    if (!activeSelection) return;
    const { text, contextSentence } = activeSelection;
    setActiveSelection(null);
    setDrawerOpen(true);
    setDrawerTab("grammar");
    setGrammarLoading(true);
    setGrammarError("");
    setGrammarContext(contextSentence);

    try {
      const res = await fetchGrammarAnalysis(text, contextSentence, "german");
      setGrammarData(res);
    } catch (err) {
      setGrammarData(null);
      setGrammarError(err instanceof Error ? err.message : "Failed to load grammar analysis.");
    } finally {
      setGrammarLoading(false);
    }
  }, [activeSelection]);

  const handleSaveFromPopover = useCallback(async () => {
    if (!activeSelection) return;
    await saveVocabulary({
      word: activeSelection.text,
      definition: lookupData?.definitions || lookupText || "",
      contextSentence: activeSelection.contextSentence,
      pageNumber: activeSelection.pageNumber,
      pdfName,
      language: "german",
    });
    await refreshLocalData();
  }, [activeSelection, lookupData, lookupText, pdfName, refreshLocalData]);

  const handleSaveFromGrammar = useCallback(async () => {
    if (!grammarData) return;
    await saveVocabulary({
      word: grammarData.text,
      definition: lookupData?.word === grammarData.text ? lookupData.definitions : "",
      grammarAnalysis: grammarData.analysis,
      contextSentence: grammarContext,
      pageNumber: currentPage,
      pdfName,
      language: "german",
    });
    await refreshLocalData();
  }, [grammarData, lookupData, grammarContext, currentPage, pdfName, refreshLocalData]);

  const handleDeleteVocab = useCallback(
    async (id: string) => {
      await deleteVocabulary(id);
      await refreshLocalData();
    },
    [refreshLocalData]
  );

  const handleExportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(vocabList, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `german-vocabulary-${new Date().toISOString().split("T")[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }, [vocabList]);

  const handleImportJson = useCallback(
    async (file: File) => {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const normalized = validateAndNormalizeImportedEntries(parsed);
      const count = await importVocabulary(normalized);
      await refreshLocalData();
      return count;
    },
    [refreshLocalData]
  );

  const handleRateFlashcard = useCallback(
    async (id: string, rating: QuizRating) => {
      await updateVocabMastery(id, rating);
      await refreshLocalData();
    },
    [refreshLocalData]
  );

  const scopedCount = pdfName ? vocabList.filter((v) => v.pdfName === pdfName).length : vocabList.length;

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <ReaderToolbar
        pdfName={pdfName}
        currentPage={currentPage}
        totalPages={totalPages}
        scale={scale}
        theme={theme}
        vocabCount={scopedCount}
        onPrevPage={() => handleJumpToPage(currentPage - 1)}
        onNextPage={() => handleJumpToPage(currentPage + 1)}
        onJumpToPage={handleJumpToPage}
        onScaleChange={setScale}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onOpenVocab={() => {
          setDrawerOpen(true);
          setDrawerTab("vocab");
        }}
        onOpenQuiz={() => {
          const deck =
            vocabScope === "current" && pdfName
              ? vocabList.filter((v) => v.pdfName === pdfName)
              : vocabList;
          setQuizDeck(deck.length > 0 ? deck : vocabList);
        }}
        onUploadFile={handleFileSelected}
      />

      {bannerError && (
        <div className="flex items-center justify-between px-4 py-2 bg-rose-50 dark:bg-rose-950/60 border-b border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
          <span>{bannerError}</span>
          <button type="button" onClick={() => setBannerError("")} className="underline ml-4">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <PdfReaderStage
          pdfDoc={pdfDoc}
          pdfName={pdfName}
          scale={scale}
          jumpTarget={jumpTarget}
          activeSelection={activeSelection}
          recentBooks={recentBooks}
          onFileSelected={handleFileSelected}
          onActivePageChange={setCurrentPage}
          onTextSelected={handleTextSelected}
        />

        <StudyDrawer
          isOpen={drawerOpen}
          activeTab={drawerTab}
          pdfName={pdfName}
          grammarLoading={grammarLoading}
          grammarData={grammarData}
          grammarContext={grammarContext}
          grammarError={grammarError}
          vocabList={vocabList}
          vocabScope={vocabScope}
          onClose={() => setDrawerOpen(false)}
          onTabChange={setDrawerTab}
          onScopeChange={setVocabScope}
          onSaveFromGrammar={handleSaveFromGrammar}
          onDeleteVocab={handleDeleteVocab}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onStartQuiz={(deck) => setQuizDeck(deck)}
          onJumpToPage={handleJumpToPage}
        />
      </div>

      {activeSelection && (
        <LookupPopover
          selection={activeSelection}
          loading={lookupLoading}
          bodyText={lookupText}
          sourceUrl={lookupData?.source_url}
          providerLabel={lookupProvider}
          isSentence={isSentenceSelection(activeSelection.text)}
          errorMessage={lookupError}
          onOpenGrammar={handleOpenGrammar}
          onSave={handleSaveFromPopover}
          onClose={() => setActiveSelection(null)}
        />
      )}

      {quizDeck !== null && (
        <FlashcardQuizModal
          deck={quizDeck}
          onRateCard={handleRateFlashcard}
          onClose={() => setQuizDeck(null)}
        />
      )}
    </div>
  );
}

export default App;
