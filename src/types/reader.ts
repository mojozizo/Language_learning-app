export type ThemeMode = "light" | "dark";
export type DrawerTab = "grammar" | "vocab";
export type VocabScope = "current" | "all";
export type QuizRating = "again" | "good" | "easy";

export interface VocabEntry {
  id: string;
  word: string;
  definition: string;
  grammarAnalysis: string;
  contextSentence: string;
  pageNumber: number | null;
  pdfName: string;
  language: string;
  createdAt: string;
  masteryCount: number;
  lastReviewedAt?: string;
}

export interface NewVocabInput {
  word: string;
  definition?: string;
  grammarAnalysis?: string;
  contextSentence?: string;
  pageNumber?: number | null;
  pdfName?: string;
  language?: string;
}

export interface ReadingProgress {
  pdfKey: string;
  pdfName: string;
  lastPage: number;
  totalPages: number;
  zoomScale: number;
  updatedAt: string;
}

export interface LookupResponse {
  word: string;
  definitions: string;
  language: string;
  source_url: string;
  found: boolean;
  cached?: boolean;
  error?: string;
}

export interface GrammarResponse {
  text: string;
  analysis: string;
  provider: string;
  error?: string;
}

export interface TranslateResponse {
  text: string;
  translation: string;
  provider: string;
  error?: string;
}

export interface HealthResponse {
  status: string;
  providers: {
    gemini: boolean;
    groq: boolean;
    mistral: boolean;
  };
  primaryProvider: string;
}

export interface HighlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ActiveSelection {
  text: string;
  contextSentence: string;
  pageNumber: number;
  x: number;
  y: number;
  rects: HighlightRect[];
}
