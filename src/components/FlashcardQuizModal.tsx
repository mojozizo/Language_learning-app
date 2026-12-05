import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RotateCcw, X } from "lucide-react";
import type { QuizRating, VocabEntry } from "../types/reader.ts";
import { MarkdownBlocks } from "./MarkdownBlocks.tsx";

interface FlashcardQuizModalProps {
  deck: VocabEntry[];
  onRateCard: (id: string, rating: QuizRating) => Promise<void>;
  onClose: () => void;
}

export function FlashcardQuizModal({ deck, onRateCard, onClose }: FlashcardQuizModalProps) {
  const [cards, setCards] = useState<VocabEntry[]>(() => deck);
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const currentCard = cards[index];

  const handleRate = useCallback(
    async (rating: QuizRating) => {
      if (!currentCard) return;
      await onRateCard(currentCard.id, rating);

      setReviewedCount((c) => c + 1);
      if (rating === "good" || rating === "easy") {
        setCorrectCount((c) => c + 1);
      }

      if (index + 1 >= cards.length) {
        setFinished(true);
      } else {
        setIsFlipped(false);
        setIndex((i) => i + 1);
      }
    },
    [currentCard, index, cards.length, onRateCard]
  );

  const handleRestart = () => {
    setCards(deck);
    setIndex(0);
    setIsFlipped(false);
    setReviewedCount(0);
    setCorrectCount(0);
    setFinished(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === " " && !finished && currentCard) {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (isFlipped && !finished) {
        if (e.key === "1") handleRate("again");
        if (e.key === "2") handleRate("good");
        if (e.key === "3") handleRate("easy");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finished, currentCard, isFlipped, handleRate, onClose]);

  return (
    <div
      id="flashcard-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Flashcard Study Session"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Flashcard Review
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {cards.length > 0 && !finished ? (
                <>
                  <span>
                    Card {index + 1} / {cards.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Recall {correctCount} / {reviewedCount}
                  </span>
                </>
              ) : (
                <span>{cards.length} cards in deck</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close flashcard session"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {cards.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Your vocabulary deck is empty. Highlight words while reading and click Save to build your study deck.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-rose-700 dark:bg-rose-600 text-white text-sm font-medium hover:bg-rose-800 dark:hover:bg-rose-500 transition-colors"
              >
                Back to Reader
              </button>
            </div>
          ) : finished ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="h-10 w-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <div className="space-y-1">
                <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
                  Session Complete
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  Reviewed {reviewedCount} {reviewedCount === 1 ? "card" : "cards"} · Recalled {correctCount}
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <RotateCcw className="h-4 w-4" />
                  Practice Again
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-rose-700 dark:bg-rose-600 text-white text-sm font-medium hover:bg-rose-800 dark:hover:bg-rose-500 transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div
                className="flashcard-perspective cursor-pointer"
                onClick={() => setIsFlipped((f) => !f)}
              >
                <div
                  className={`flashcard-inner relative w-full min-h-[260px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ${
                    isFlipped ? "is-flipped" : ""
                  }`}
                >
                  <div className="flashcard-face absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                      German prompt
                    </span>
                    <div className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-100 break-words max-w-full">
                      {currentCard.word}
                    </div>
                    {currentCard.contextSentence && (
                      <p className="mt-4 text-xs italic text-slate-600 dark:text-slate-400 max-w-md line-clamp-3">
                        “{currentCard.contextSentence}”
                      </p>
                    )}
                    <span className="mt-6 text-xs text-slate-400 dark:text-slate-500">
                      Click card or press Space to reveal answer
                    </span>
                  </div>

                  <div className="flashcard-face flashcard-back absolute inset-0 overflow-y-auto p-6 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                        <span className="font-display text-xl font-semibold text-rose-700 dark:text-rose-400">
                          {currentCard.word}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          Mastery {currentCard.masteryCount}
                        </span>
                      </div>

                      {currentCard.definition && (
                        <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line">
                          {currentCard.definition}
                        </p>
                      )}

                      {currentCard.grammarAnalysis && (
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                          <MarkdownBlocks content={currentCard.grammarAnalysis} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                {!isFlipped ? (
                  <button
                    type="button"
                    onClick={() => setIsFlipped(true)}
                    className="w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold hover:opacity-90 transition-opacity"
                  >
                    Reveal Answer
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRate("again")}
                      className="flex-1 py-2.5 px-3 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                    >
                      Again (1)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRate("good")}
                      className="flex-1 py-2.5 px-3 rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 text-xs font-semibold hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors"
                    >
                      Good (2)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRate("easy")}
                      className="flex-1 py-2.5 px-3 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                    >
                      Easy (3)
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
