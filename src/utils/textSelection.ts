import type { HighlightRect } from "../types/reader.ts";

/**
 * Reconstructs German umlauts and accented letters when PDF.js splits combining marks
 * into preceding or adjacent spans (e.g. "abh ̈" + "angig" -> "abhängig").
 */
export function normalizeCombiningUmlauts(text: string): string {
  return text.replace(/\s*([\p{M}]+)(\p{L})/gu, "$2$1");
}

/**
 * Strips leading and trailing punctuation while preserving internal hyphens and apostrophes.
 */
export function cleanSelection(text: string): string {
  return text.replace(/^[\s.,;:!?"""''„“”‚‘’()\[\]{}]+|[\s.,;:!?"""''„“”‚‘’()\[\]{}]+$/g, "");
}

export function isSentenceSelection(text: string): boolean {
  return /\s/.test(text.trim());
}

/**
 * Extracts a short surrounding context sentence from normalized page text around [start, end].
 */
export function extractSurroundingSentence(normalizedText: string, start: number, end: number): string {
  if (!normalizedText) return "";
  let s = start;
  let e = end;

  while (s > 0 && !/[.!?\n]/.test(normalizedText[s - 1])) {
    if (start - s > 180) break;
    s--;
  }
  while (e < normalizedText.length && !/[.!?\n]/.test(normalizedText[e])) {
    if (e - end > 180) break;
    e++;
  }
  if (e < normalizedText.length && /[.!?]/.test(normalizedText[e])) {
    e++;
  }

  return normalizedText.slice(s, e).replace(/\s+/g, " ").trim();
}

export interface ExpandedSelection {
  word: string;
  contextSentence: string;
  spans: HTMLElement[];
}

/**
 * Expands single-word selections to full word boundaries across PDF.js textLayer spans
 * so split umlauts and multi-span words are captured intact. Multi-word selections keep
 * the user's exact selection bounds with umlaut normalization applied.
 */
export function expandToFullWord(sel: Selection, textLayer: HTMLElement | null): ExpandedSelection {
  const raw = sel.toString();
  const fallback: ExpandedSelection = {
    word: normalizeCombiningUmlauts(raw).trim(),
    contextSentence: "",
    spans: [],
  };

  if (!sel.rangeCount || !textLayer) return fallback;
  if (!raw.trim()) return { word: "", contextSentence: "", spans: [] };

  const spans = Array.from(textLayer.querySelectorAll("span"));
  let fullText = "";
  const spanOffsets: Array<{ start: number; end: number; span: HTMLElement }> = [];
  for (const sp of spans) {
    const t = sp.textContent || "";
    spanOffsets.push({ start: fullText.length, end: fullText.length + t.length, span: sp });
    fullText += t;
  }

  if (!fullText) return fallback;

  const normalized = normalizeCombiningUmlauts(fullText);

  if (raw.trim().includes(" ")) {
    const normalizedPhrase = normalizeCombiningUmlauts(raw).trim();
    return {
      word: normalizedPhrase,
      contextSentence: "",
      spans: [],
    };
  }

  let anchorNode: Node | null = sel.anchorNode;
  while (anchorNode && anchorNode.parentElement !== textLayer) {
    anchorNode = anchorNode.parentElement;
  }

  let selStart = 0;
  if (anchorNode instanceof HTMLElement) {
    const entry = spanOffsets.find((e) => e.span === anchorNode);
    if (entry) {
      const rawPos = entry.start + (sel.anchorOffset || 0);
      const normPrefix = normalizeCombiningUmlauts(fullText.slice(0, rawPos));
      selStart = normPrefix.length;
    }
  } else {
    const normRaw = normalizeCombiningUmlauts(raw);
    const idx = normalized.indexOf(normRaw);
    if (idx >= 0) {
      selStart = idx;
    } else {
      return fallback;
    }
  }

  const isWordChar = (ch: string) => /[\p{L}\p{M}\p{N}'\u2019\-]/u.test(ch);
  let start = selStart;
  let end = selStart;
  while (start > 0 && isWordChar(normalized[start - 1])) start--;
  while (end < normalized.length && isWordChar(normalized[end])) end++;

  const expanded = normalized.slice(start, end).trim();
  const contextSentence = extractSurroundingSentence(normalized, start, end);

  const wordSpans: HTMLElement[] = [];
  let normPos = 0;
  for (const entry of spanOffsets) {
    const rawChunk = fullText.slice(entry.start, entry.end);
    const normChunk = normalizeCombiningUmlauts(rawChunk);
    const chunkStart = normPos;
    const chunkEnd = normPos + normChunk.length;
    if (chunkEnd > start && chunkStart < end) {
      wordSpans.push(entry.span);
    }
    normPos = chunkEnd;
  }

  return {
    word: expanded || raw.trim(),
    contextSentence,
    spans: wordSpans,
  };
}

export function computeRelativeRects(range: Range, container: HTMLElement): HighlightRect[] {
  const wrapRect = container.getBoundingClientRect();
  return Array.from(range.getClientRects())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({
      left: r.left - wrapRect.left,
      top: r.top - wrapRect.top,
      width: r.width,
      height: r.height,
    }));
}
