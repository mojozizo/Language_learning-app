import express, { type Express, type Request, type Response } from "express";
import { getServerConfig, type ServerConfig } from "./config.ts";
import { getGrammar, translateSentence, type LlmDependencies } from "./llmService.ts";
import { lookupWord, type WiktionaryCache } from "./wiktionaryService.ts";

const MAX_WORD_LENGTH = 120;
const MAX_TEXT_LENGTH = 1500;
const MAX_CONTEXT_LENGTH = 1500;

export interface AppDependencies {
  config?: ServerConfig;
  llmDeps?: LlmDependencies;
  wiktionaryFetch?: typeof fetch;
  wiktionaryCache?: WiktionaryCache;
}

export function createApiApp(deps?: AppDependencies): Express {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.get("/api/v1/health", (_req: Request, res: Response) => {
    const cfg = deps?.config ?? getServerConfig();
    res.json({
      status: "ok",
      providers: {
        gemini: Boolean(cfg.geminiApiKey),
        groq: Boolean(cfg.groqApiKey),
        mistral: Boolean(cfg.mistralApiKey),
      },
      primaryProvider: cfg.llmProvider,
    });
  });

  app.get("/api/v1/lookup/:word", async (req: Request, res: Response) => {
    const rawWord = Array.isArray(req.params.word) ? req.params.word[0] : req.params.word;
    const word = (rawWord || "").trim();

    if (!word) {
      res.status(400).json({ error: "Word is required" });
      return;
    }
    if (word.length > MAX_WORD_LENGTH) {
      res.status(400).json({ error: `Word must be at most ${MAX_WORD_LENGTH} characters` });
      return;
    }

    try {
      const result = await lookupWord(word, {
        fetchFn: deps?.wiktionaryFetch,
        cache: deps?.wiktionaryCache,
      });
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(502).json({
        word,
        definitions: "",
        language: "unknown",
        source_url: "",
        found: false,
        error: `Wiktionary lookup failed: ${msg}`,
      });
    }
  });

  app.post("/api/v1/grammar", async (req: Request, res: Response) => {
    const body = req.body as { text?: unknown; context_sentence?: unknown; language?: unknown } | undefined;
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const contextSentence =
      typeof body?.context_sentence === "string" ? body.context_sentence.trim().slice(0, MAX_CONTEXT_LENGTH) : "";
    const language = typeof body?.language === "string" && body.language.trim() ? body.language.trim() : "german";

    if (!text) {
      res.status(400).json({ error: "Text is required" });
      return;
    }
    if (text.length > MAX_TEXT_LENGTH) {
      res.status(400).json({ error: `Text must be at most ${MAX_TEXT_LENGTH} characters` });
      return;
    }

    const result = await getGrammar(text, contextSentence, language, deps?.llmDeps ?? { config: deps?.config });
    if (result.error) {
      res.status(503).json(result);
      return;
    }
    res.json(result);
  });

  app.post("/api/v1/translate", async (req: Request, res: Response) => {
    const body = req.body as { text?: unknown; language?: unknown } | undefined;
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const language = typeof body?.language === "string" && body.language.trim() ? body.language.trim() : "german";

    if (!text) {
      res.status(400).json({ error: "Text is required" });
      return;
    }
    if (text.length > MAX_TEXT_LENGTH) {
      res.status(400).json({ error: `Text must be at most ${MAX_TEXT_LENGTH} characters` });
      return;
    }

    const result = await translateSentence(text, language, deps?.llmDeps ?? { config: deps?.config });
    if (result.error) {
      res.status(503).json(result);
      return;
    }
    res.json(result);
  });

  return app;
}
