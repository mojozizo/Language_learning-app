import type { GrammarResponse, HealthResponse, LookupResponse, TranslateResponse } from "../types/reader.ts";

const API_BASE = "/api/v1";

export async function fetchHealth(): Promise<HealthResponse> {
  const resp = await fetch(`${API_BASE}/health`);
  if (!resp.ok) {
    throw new Error(`Health check failed (${resp.status})`);
  }
  return (await resp.json()) as HealthResponse;
}

export async function lookupWord(word: string): Promise<LookupResponse> {
  const resp = await fetch(`${API_BASE}/lookup/${encodeURIComponent(word)}`);
  const data = (await resp.json()) as LookupResponse;
  if (!resp.ok) {
    throw new Error(data.error || `Lookup failed (${resp.status})`);
  }
  return data;
}

export async function fetchGrammarAnalysis(
  text: string,
  contextSentence = "",
  language = "german"
): Promise<GrammarResponse> {
  const resp = await fetch(`${API_BASE}/grammar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      context_sentence: contextSentence,
      language,
    }),
  });
  const data = (await resp.json()) as GrammarResponse;
  if (!resp.ok) {
    throw new Error(data.error || `Grammar analysis failed (${resp.status})`);
  }
  return data;
}

export async function fetchTranslation(text: string, language = "german"): Promise<TranslateResponse> {
  const resp = await fetch(`${API_BASE}/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
  });
  const data = (await resp.json()) as TranslateResponse;
  if (!resp.ok) {
    throw new Error(data.error || `Translation failed (${resp.status})`);
  }
  return data;
}
