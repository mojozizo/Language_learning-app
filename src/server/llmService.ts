import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { getServerConfig, type LlmProviderName, type ServerConfig } from "./config.ts";

export const GRAMMAR_SYSTEM_PROMPT = `You are a German language tutor helping an English speaker learn German.
When given a German word or phrase, provide a concise response in this exact format:

**Word:** <the word>
**Part of Speech:** <noun/verb/adjective/etc>
**Gender:** <der/die/das if noun, otherwise N/A>
**Meaning:** <English translation>

**Grammar Notes:**
<2-3 bullet points about grammar: conjugation, declension, case usage, irregular forms, etc.>

**Example Sentences:**
1. <German sentence> — <English translation>
2. <German sentence> — <English translation>
3. <German sentence> — <English translation>

Keep it practical and concise. If a context sentence is provided, relate your examples to that context.`;

export const TRANSLATE_SYSTEM_PROMPT = `You are a German language tutor helping an English speaker learn German.
When given a German sentence or phrase, provide a concise response in this exact format:

**Translation:** <English translation of the full sentence>

**Key Vocabulary:**
- <German word> — <English meaning> (<part of speech>)
(list 3-5 important words from the sentence)

**Grammar Notes:**
<2-3 bullet points about grammar structures used in this sentence: tense, case, word order, etc.>

Keep it practical and concise.`;

export interface GrammarResult {
  text: string;
  analysis: string;
  provider: LlmProviderName | "none";
  error?: string;
}

export interface TranslationResult {
  text: string;
  translation: string;
  provider: LlmProviderName | "none";
  error?: string;
}

export interface LlmDependencies {
  config?: ServerConfig;
  fetchFn?: typeof fetch;
  geminiCall?: (apiKey: string, model: string, userMsg: string, systemPrompt: string) => Promise<string>;
}

let cachedGeminiClientKey = "";
let cachedGeminiClient: GoogleGenAI | null = null;

function getGeminiClient(apiKey: string): GoogleGenAI {
  if (!cachedGeminiClient || cachedGeminiClientKey !== apiKey) {
    cachedGeminiClientKey = apiKey;
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedGeminiClient;
}

async function defaultGeminiCall(
  apiKey: string,
  model: string,
  userMsg: string,
  systemPrompt: string
): Promise<string> {
  const ai = getGeminiClient(apiKey);
  const response = await ai.models.generateContent({
    model: model || "gemini-4-hydrogen",
    contents: userMsg,
    config: {
      systemInstruction: systemPrompt,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });
  const text = (response.text ?? "").trim();
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }
  return text;
}

async function callOpenAiCompatibleProvider(
  url: string,
  apiKey: string,
  model: string,
  userMsg: string,
  systemPrompt: string,
  fetchFn: typeof fetch
): Promise<string> {
  const resp = await fetchFn(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMsg },
      ],
      temperature: 0.3,
      max_tokens: 1024,
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => resp.statusText);
    throw new Error(`HTTP ${resp.status}: ${errText}`);
  }

  const json = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = (json.choices?.[0]?.message?.content ?? "").trim();
  if (!content) {
    throw new Error("Provider returned an empty response.");
  }
  return content;
}

export function buildProviderOrder(primary: LlmProviderName): LlmProviderName[] {
  const all: LlmProviderName[] = ["gemini", "groq", "mistral"];
  return [primary, ...all.filter((p) => p !== primary)];
}

async function runWithFallback(
  userMsg: string,
  systemPrompt: string,
  deps?: LlmDependencies
): Promise<{ content: string; provider: LlmProviderName } | { error: string }> {
  const config = deps?.config ?? getServerConfig();
  const fetchFn = deps?.fetchFn ?? fetch;
  const geminiCall = deps?.geminiCall ?? defaultGeminiCall;

  const order = buildProviderOrder(config.llmProvider);
  const errors: string[] = [];

  for (const provider of order) {
    if (provider === "gemini") {
      if (!config.geminiApiKey) continue;
      try {
        const content = await geminiCall(config.geminiApiKey, config.geminiModel, userMsg, systemPrompt);
        return { content, provider: "gemini" };
      } catch (err) {
        errors.push(`gemini: ${err instanceof Error ? err.message : String(err)}`);
      }
    } else if (provider === "groq") {
      if (!config.groqApiKey) continue;
      try {
        const content = await callOpenAiCompatibleProvider(
          config.groqUrl,
          config.groqApiKey,
          config.groqModel,
          userMsg,
          systemPrompt,
          fetchFn
        );
        return { content, provider: "groq" };
      } catch (err) {
        errors.push(`groq: ${err instanceof Error ? err.message : String(err)}`);
      }
    } else if (provider === "mistral") {
      if (!config.mistralApiKey) continue;
      try {
        const content = await callOpenAiCompatibleProvider(
          config.mistralUrl,
          config.mistralApiKey,
          config.mistralModel,
          userMsg,
          systemPrompt,
          fetchFn
        );
        return { content, provider: "mistral" };
      } catch (err) {
        errors.push(`mistral: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  if (errors.length === 0) {
    return {
      error: "No AI provider key configured. Set GEMINI_API_KEY, GROQ_API_KEY, or MISTRAL_API_KEY on the server.",
    };
  }
  return { error: `All configured AI providers failed (${errors.join("; ")})` };
}

export async function getGrammar(
  text: string,
  contextSentence = "",
  language = "german",
  deps?: LlmDependencies
): Promise<GrammarResult> {
  let userMsg = `Analyze this ${language} word/phrase: "${text}"`;
  if (contextSentence.trim()) {
    userMsg += `\nContext sentence from the text: "${contextSentence.trim()}"`;
  }

  const outcome = await runWithFallback(userMsg, GRAMMAR_SYSTEM_PROMPT, deps);
  if ("error" in outcome) {
    return {
      text,
      analysis: "",
      provider: "none",
      error: outcome.error,
    };
  }
  return {
    text,
    analysis: outcome.content,
    provider: outcome.provider,
  };
}

export async function translateSentence(
  text: string,
  language = "german",
  deps?: LlmDependencies
): Promise<TranslationResult> {
  const userMsg = `Translate this ${language} sentence:\n\n"${text}"`;

  const outcome = await runWithFallback(userMsg, TRANSLATE_SYSTEM_PROMPT, deps);
  if ("error" in outcome) {
    return {
      text,
      translation: "",
      provider: "none",
      error: outcome.error,
    };
  }
  return {
    text,
    translation: outcome.content,
    provider: outcome.provider,
  };
}
