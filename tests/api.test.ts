import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApiApp } from "../src/server/app.ts";
import { WiktionaryCache } from "../src/server/wiktionaryService.ts";
import type { ServerConfig } from "../src/server/config.ts";

const baseConfig: ServerConfig = {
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
};

describe("Express API integration", () => {
  it("GET /api/v1/health reports provider availability without leaking keys", async () => {
    const app = createApiApp({
      config: { ...baseConfig, geminiApiKey: "secret-abc" },
    });

    const resp = await request(app).get("/api/v1/health");
    expect(resp.status).toBe(200);
    expect(resp.body).toEqual({
      status: "ok",
      providers: { gemini: true, groq: false, mistral: false },
      primaryProvider: "gemini",
    });
    expect(JSON.stringify(resp.body)).not.toContain("secret-abc");
  });

  it("GET /api/v1/lookup/:word validates length and proxies Wiktionary", async () => {
    const app = createApiApp({
      config: baseConfig,
      wiktionaryCache: new WiktionaryCache(),
      wiktionaryFetch: vi.fn(async () =>
        new Response(
          JSON.stringify({
            de: [{ language: "German", partOfSpeech: "Noun", definitions: [{ definition: "school" }] }],
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch,
    });

    const ok = await request(app).get("/api/v1/lookup/Schule");
    expect(ok.status).toBe(200);
    expect(ok.body.found).toBe(true);
    expect(ok.body.definitions).toContain("school");

    const tooLong = await request(app).get(`/api/v1/lookup/${"a".repeat(125)}`);
    expect(tooLong.status).toBe(400);
  });

  it("POST /api/v1/grammar validates body and returns 503 when unconfigured", async () => {
    const app = createApiApp({ config: baseConfig });

    const bad = await request(app).post("/api/v1/grammar").send({ text: "   " });
    expect(bad.status).toBe(400);

    const unconfigured = await request(app).post("/api/v1/grammar").send({ text: "Haus" });
    expect(unconfigured.status).toBe(503);
    expect(unconfigured.body.error).toContain("No AI provider key configured");
  });

  it("POST /api/v1/translate returns LLM translation when configured", async () => {
    const app = createApiApp({
      config: { ...baseConfig, geminiApiKey: "test-key" },
      llmDeps: {
        config: { ...baseConfig, geminiApiKey: "test-key" },
        geminiCall: vi.fn(async () => "**Translation:** Good morning."),
      },
    });

    const resp = await request(app).post("/api/v1/translate").send({ text: "Guten Morgen" });
    expect(resp.status).toBe(200);
    expect(resp.body.provider).toBe("gemini");
    expect(resp.body.translation).toContain("Good morning.");
  });
});
