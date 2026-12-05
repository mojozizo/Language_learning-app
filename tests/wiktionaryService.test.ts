import { describe, expect, it, vi } from "vitest";
import {
  cleanLookupWord,
  formatWiktionaryEntries,
  lookupWord,
  WiktionaryCache,
} from "../src/server/wiktionaryService.ts";

describe("wiktionaryService", () => {
  it("cleans whitespace into underscores", () => {
    expect(cleanLookupWord("  guten Tag  ")).toBe("guten_Tag");
  });

  it("sorts German entries ahead of other languages", () => {
    const result = formatWiktionaryEntries("Haus", "Haus", {
      en: [{ language: "English", partOfSpeech: "Noun", definitions: [{ definition: "House surname" }] }],
      de: [
        {
          language: "German",
          partOfSpeech: "Noun",
          definitions: [
            {
              definition: "a <a href='/wiki/building'>building</a>",
              parsedExamples: [{ example: "Das <b>Haus</b> ist alt.", translation: "The house is old." }],
            },
          ],
        },
      ],
    });

    expect(result.found).toBe(true);
    expect(result.language).toBe("german");
    expect(result.definitions.indexOf("German - Noun:")).toBeLessThan(
      result.definitions.indexOf("English - Noun:")
    );
    expect(result.definitions).toContain("Example: Das Haus ist alt.");
    expect(result.definitions).toContain("Translation: The house is old.");
  });

  it("caches successful lookups and avoids duplicate network calls", async () => {
    const cache = new WiktionaryCache();
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          de: [{ language: "German", partOfSpeech: "Noun", definitions: [{ definition: "book" }] }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    ) as unknown as typeof fetch;

    const first = await lookupWord("Buch", { fetchFn: fetchMock, cache });
    const second = await lookupWord("buch", { fetchFn: fetchMock, cache });

    expect(first.found).toBe(true);
    expect(first.cached).toBeUndefined();
    expect(second.found).toBe(true);
    expect(second.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns found: false on 404 from Wiktionary", async () => {
    const cache = new WiktionaryCache();
    const fetchMock = vi.fn(async () => new Response("Not Found", { status: 404 })) as unknown as typeof fetch;

    const res = await lookupWord("nichtexistiert", { fetchFn: fetchMock, cache });
    expect(res.found).toBe(false);
    expect(res.definitions).toBe("");
  });
});
