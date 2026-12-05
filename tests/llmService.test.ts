import { describe, expect, it, vi } from "vitest";
import type { ServerConfig } from "../src/server/config.ts";
import { buildProviderOrder, getGrammar, translateSentence } from "../src/server/llmService.ts";

function makeConfig(overrides?: Partial<ServerConfig>): ServerConfig {
  return {
    llmProvider: "gemini",
    geminiApiKey: "",
    geminiModel: "gemini-4-hydrogen",
    groqApiKey: "",
    groqModel: "llama-3.3-70b-versatile",
    groqUrl: "https://api.groq.com/openai/v1/chat/completions",
    mistralApiKey: "",
    mistralModel: "mistral-large-latest",
    mistralUrl: "https://api.mistral.ai/v1/chat/completions",
    host: "0.0.0.0",
    port: 3000,
    ...overrides,
  };
}

describe("llmService", () => {
  it("orders primary provider first followed by fallbacks", () => {
    expect(buildProviderOrder("gemini")).toEqual(["gemini", "groq", "mistral"]);
    expect(buildProviderOrder("groq")).toEqual(["groq", "gemini", "mistral"]);
    expect(buildProviderOrder("mistral")).toEqual(["mistral", "gemini", "groq"]);
  });

  it("uses Gemini when configured and passes context sentence", async () => {
    const geminiCall = vi.fn(async () => "**Word:** Haus\n**Gender:** das");
    const res = await getGrammar("Haus", "Das Haus ist groß.", "german", {
      config: makeConfig({ geminiApiKey: "test-gemini-key" }),
      geminiCall,
    });

    expect(res.provider).toBe("gemini");
    expect(res.analysis).toContain("Haus");
    expect(geminiCall).toHaveBeenCalledWith(
      "test-gemini-key",
      "gemini-4-hydrogen",
      expect.stringContaining("Das Haus ist groß."),
      expect.any(String)
    );
  });

  it("falls back to Groq when Gemini throws an error", async () => {
    const geminiCall = vi.fn(async () => {
      throw new Error("Quota exceeded");
    });
    const fetchFn = vi.fn(async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: "**Translation:** The house is big." } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    ) as unknown as typeof fetch;

    const res = await translateSentence("Das Haus ist groß.", "german", {
      config: makeConfig({ geminiApiKey: "g-key", groqApiKey: "groq-key" }),
      geminiCall,
      fetchFn,
    });

    expect(res.provider).toBe("groq");
    expect(res.translation).toContain("The house is big.");
  });

  it("returns explicit error when no AI API keys are configured", async () => {
    const res = await getGrammar("Haus", "", "german", {
      config: makeConfig(),
    });

    expect(res.provider).toBe("none");
    expect(res.error).toContain("No AI provider key configured");
  });
});
