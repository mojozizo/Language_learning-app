import "dotenv/config";

export type LlmProviderName = "gemini" | "groq" | "mistral";

export interface ServerConfig {
  llmProvider: LlmProviderName;
  geminiApiKey: string;
  geminiModel: string;
  groqApiKey: string;
  groqModel: string;
  groqUrl: string;
  mistralApiKey: string;
  mistralModel: string;
  mistralUrl: string;
  host: string;
  port: number;
}

function normalizeProvider(raw: string | undefined): LlmProviderName {
  const val = (raw || "").trim().toLowerCase();
  if (val === "gemini" || val === "groq" || val === "mistral") {
    return val;
  }
  return "gemini";
}

export function getServerConfig(): ServerConfig {
  return {
    llmProvider: normalizeProvider(process.env.LLM_PROVIDER),
    geminiApiKey: (process.env.GEMINI_API_KEY || "").trim(),
    geminiModel: (process.env.GEMINI_MODEL || "gemini-4-hydrogen").trim(),
    groqApiKey: (process.env.GROQ_API_KEY || "").trim(),
    groqModel: (process.env.GROQ_MODEL || "llama-3.3-70b-versatile").trim(),
    groqUrl: "https://api.groq.com/openai/v1/chat/completions",
    mistralApiKey: (process.env.MISTRAL_API_KEY || "").trim(),
    mistralModel: (process.env.MISTRAL_MODEL || "mistral-large-latest").trim(),
    mistralUrl: "https://api.mistral.ai/v1/chat/completions",
    host: (process.env.HOST || "0.0.0.0").trim(),
    port: Number(process.env.PORT) || 3000,
  };
}
