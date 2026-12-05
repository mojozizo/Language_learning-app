import { useCallback, useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { Upload, BookOpen } from "lucide-react";
import type { ActiveSelection, HighlightRect, ReadingProgress } from "../types/reader.ts";
import { cleanSelection, computeRelativeRects, expandToFullWord } from "../utils/textSelection.ts";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PageMetric {
  pageNumber: number;
  width: number;
  height: number;
}

interface PdfPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  width: number;
  height: number;
  highlights: HighlightRect[];
  registerRef: (pageNumber: number, el: HTMLDivElement | null) => void;
  onPageVisible: (pageNumber: number, ratio: number) => void;
  onSelectInPage: (pageNumber: number, pageWrap: HTMLDivElement, clientX: number, clientY: number) => void;
}

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  scale,
  width,
  height,
  highlights,
  registerRef,
  onPageVisible,
  onSelectInPage,
}: PdfPageCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const [isNearViewport, setIsNearViewport] = useState(pageNumber <= 3);

  const setCombinedRef = useCallback(
    (node: HTMLDivElement | null) => {
      wrapRef.current = node;
      registerRef(pageNumber, node);
    },
    [pageNumber, registerRef]
  );

  // Lazy-render when page approaches viewport and track visible reading page
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          onPageVisible(pageNumber, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
      },
      { threshold: [0, 0.15, 0.35, 0.6, 0.9] }
    );

    const preloadObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsNearViewport(true);
          }
        }
      },
      { rootMargin: "500px 0px" }
    );

    visibilityObserver.observe(el);
    preloadObserver.observe(el);

    return () => {
      visibilityObserver.disconnect();
      preloadObserver.disconnect();
    };
  }, [pageNumber, onPageVisible]);

  // Render canvas & PDF.js text layer whenever scale or visibility requires it
  useEffect(() => {
    if (!isNearViewport) return;
    let cancelled = false;
    let textLayerInstance: pdfjsLib.TextLayer | null = null;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function render() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const textLayerEl = textLayerRef.current;
        if (!canvas || !textLayerEl) return;

        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
        if (cancelled) return;

        textLayerEl.innerHTML = "";
        textLayerEl.style.setProperty("--total-scale-factor", String(scale));
        textLayerEl.style.setProperty("--scale-factor", String(scale));

        const textContent = await page.getTextContent();
        if (cancelled) return;

        textLayerInstance = new pdfjsLib.TextLayer({
          textContentSource: textContent,
          container: textLayerEl,
          viewport,
        });
        await textLayerInstance.render();
      } catch (err) {
        if (!cancelled && err instanceof Error && err.name !== "RenderingCancelledException") {
          console.error(`Failed rendering page ${pageNumber}:`, err);
        }
      }
    }

    render();

    return () => {
      cancelled = true;
      renderTask?.cancel();
      textLayerInstance?.cancel();
    };
  }, [pdfDoc, pageNumber, scale, isNearViewport]);

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!wrapRef.current) return;
    onSelectInPage(pageNumber, wrapRef.current, e.clientX, e.clientY);
  };

  return (
    <div
      ref={setCombinedRef}
      data-page-number={pageNumber}
      onMouseUp={handleMouseUp}
      style={{ width: `${width}px`, height: `${height}px`, "--total-scale-factor": scale } as React.CSSProperties}
      className="relative mx-auto bg-white shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 rounded-sm overflow-hidden shrink-0"
    >
      <canvas ref={canvasRef} className="block relative z-[1]" />
      <div ref={textLayerRef} className="textLayer" />
      {highlights.map((rect, idx) => (
        <div
          key={idx}
          className="word-highlight"
          style={{
            left: `${rect.left}px`,
            top: `${rect.top}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
          }}
        />
      ))}
      <div className="pointer-events-none absolute bottom-2 right-3 z-[4] font-mono tabular-nums text-[11px] text-slate-400 bg-white/80 px-1.5 py-0.5 rounded">
        {pageNumber}
      </div>
    </div>
  );
}

interface PdfReaderStageProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  pdfName: string;
  scale: number;
  jumpTarget: { page: number; nonce: number } | null;
  activeSelection: ActiveSelection | null;
  recentBooks: ReadingProgress[];
  onFileSelected: (file: File) => void;
  onActivePageChange: (page: number) => void;
  onTextSelected: (selection: ActiveSelection | null) => void;
}

export function PdfReaderStage({
  pdfDoc,
  scale,
  jumpTarget,
  activeSelection,
  recentBooks,
  onFileSelected,
  onActivePageChange,
  onTextSelected,
}: PdfReaderStageProps) {
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const visibilityMap = useRef<Map<number, number>>(new Map());
  const [pageMetrics, setPageMetrics] = useState<PageMetric[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const registerRef = useCallback((pageNumber: number, el: HTMLDivElement | null) => {
    if (el) {
      pageRefs.current.set(pageNumber, el);
    } else {
      pageRefs.current.delete(pageNumber);
    }
  }, []);

  // Precompute viewport dimensions for every page so continuous scrolling is accurate immediately
  useEffect(() => {
    if (!pdfDoc) {
      setPageMetrics([]);
      visibilityMap.current.clear();
      return;
    }

    let cancelled = false;
    async function computeMetrics() {
      if (!pdfDoc) return;
      const metrics: PageMetric[] = [];
      for (let i = 1; i <= pdfDoc.numPages; i++) {
        const page = await pdfDoc.getPage(i);
        if (cancelled) return;
        const vp = page.getViewport({ scale });
        metrics.push({ pageNumber: i, width: vp.width, height: vp.height });
      }
      if (!cancelled) {
        setPageMetrics(metrics);
      }
    }

    computeMetrics();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, scale]);

  // Handle explicit page jumps (Previous, Next, Page-Jump Input, Resume Page)
  useEffect(() => {
    if (!jumpTarget) return;
    const targetEl = pageRefs.current.get(jumpTarget.page);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [jumpTarget, pageMetrics.length]);

  const handlePageVisible = useCallback(
    (pageNumber: number, ratio: number) => {
      visibilityMap.current.set(pageNumber, ratio);
      let bestPage = 1;
      let bestRatio = -1;
      for (const [p, r] of visibilityMap.current.entries()) {
        if (r > bestRatio) {
          bestRatio = r;
          bestPage = p;
        }
      }
      if (bestRatio > 0) {
        onActivePageChange(bestPage);
      }
    },
    [onActivePageChange]
  );

  const handleSelectInPage = useCallback(
    (pageNumber: number, pageWrap: HTMLDivElement, clientX: number, clientY: number) => {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;

      const raw = sel.toString().trim();
      if (!raw || raw.length > 300) {
        onTextSelected(null);
        return;
      }

      const range = sel.getRangeAt(0);
      const textLayer = pageWrap.querySelector(".textLayer");
      if (!(textLayer instanceof HTMLElement) || !textLayer.contains(range.commonAncestorContainer)) {
        return;
      }

      const { word, contextSentence } = expandToFullWord(sel, textLayer);
      const cleaned = cleanSelection(word);
      if (!cleaned) {
        onTextSelected(null);
        return;
      }

      const rects = computeRelativeRects(range, pageWrap);
      sel.removeAllRanges();

      onTextSelected({
        text: cleaned,
        contextSentence,
        pageNumber,
        x: clientX,
        y: clientY,
        rects,
      });
    },
    [onTextSelected]
  );

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
      onFileSelected(file);
    }
  };

  if (!pdfDoc) {
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className="flex-1 overflow-y-auto flex flex-col items-center justify-center p-6 md:p-10 bg-slate-100 dark:bg-slate-950 transition-colors"
      >
        <div className="w-full max-w-xl">
          <label
            htmlFor="pdf-input"
            className={`group flex flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed p-10 md:p-12 cursor-pointer transition-colors ${
              isDragging
                ? "border-rose-500 bg-rose-500/5"
                : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-rose-600 dark:hover:border-rose-400"
            }`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-rose-700 dark:text-rose-400">
              <Upload className="h-6 w-6" />
            </div>
            <div className="text-center space-y-1.5">
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 text-balance">
                Open a German PDF to start reading
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Drag and drop a textbook or novel here, or click to browse your device.
              </p>
            </div>
            <span className="mt-1 inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium bg-rose-700 text-white dark:bg-rose-600 group-hover:bg-rose-800 dark:group-hover:bg-rose-500 transition-colors whitespace-nowrap">
              Choose PDF File
            </span>
            <input
              id="pdf-input"
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFileSelected(file);
              }}
            />
          </label>

          {recentBooks.length > 0 && (
            <div className="mt-8">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 mb-3">
                Recent reading sessions
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                {recentBooks.slice(0, 4).map((book) => (
                  <div
                    key={book.pdfKey}
                    className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <BookOpen className="h-4 w-4 text-slate-400 shrink-0" />
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {book.pdfName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums shrink-0">
                      <span>
                        p.{book.lastPage} / {book.totalPages}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Re-open any file above to jump straight back to your saved page.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={viewerRef}
      id="viewer"
      className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 p-4 md:p-6 space-y-6"
    >
      {pageMetrics.map((metric) => (
        <PdfPageCanvas
          key={metric.pageNumber}
          pdfDoc={pdfDoc}
          pageNumber={metric.pageNumber}
          scale={scale}
          width={metric.width}
          height={metric.height}
          highlights={
            activeSelection && activeSelection.pageNumber === metric.pageNumber
              ? activeSelection.rects
              : []
          }
          registerRef={registerRef}
          onPageVisible={handlePageVisible}
          onSelectInPage={handleSelectInPage}
        />
      ))}
    </div>
  );
}
