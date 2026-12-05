// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  cleanSelection,
  expandToFullWord,
  extractSurroundingSentence,
  isSentenceSelection,
  normalizeCombiningUmlauts,
} from "../src/utils/textSelection.ts";

describe("textSelection utilities", () => {
  it("reconstructs split German combining umlauts", () => {
    expect(normalizeCombiningUmlauts("abh\u0308angiger")).toBe("abha\u0308ngiger");
    expect(normalizeCombiningUmlauts("abh \u0308angig")).toBe("abha\u0308ngig");
    expect(normalizeCombiningUmlauts("B \u0308ucher")).toBe("Bu\u0308cher");
  });

  it("strips outer punctuation while preserving internal hyphens", () => {
    expect(cleanSelection('„Schul-Buch,“')).toBe("Schul-Buch");
    expect(cleanSelection("  (Haus!) ")).toBe("Haus");
  });

  it("distinguishes single words from multi-word sentences", () => {
    expect(isSentenceSelection("Schule")).toBe(false);
    expect(isSentenceSelection("Das Haus ist groß")).toBe(true);
  });

  it("extracts surrounding sentence context", () => {
    const text = "Erste Satz. Das kleine Haus steht am Wald. Letzte Satz.";
    const idx = text.indexOf("Haus");
    expect(extractSurroundingSentence(text, idx, idx + 4)).toBe("Das kleine Haus steht am Wald.");
  });

  it("expands partial span selection across split umlaut spans", () => {
    const container = document.createElement("div");
    container.className = "textLayer";

    const s1 = document.createElement("span");
    s1.textContent = "Das ";
    const s2 = document.createElement("span");
    s2.textContent = "abh \u0308";
    const s3 = document.createElement("span");
    s3.textContent = "angige";
    const s4 = document.createElement("span");
    s4.textContent = " Buch.";

    container.append(s1, s2, s3, s4);
    document.body.appendChild(container);

    const range = document.createRange();
    range.setStart(s3.firstChild!, 1);
    range.setEnd(s3.firstChild!, 4);
    const sel = window.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);

    const expanded = expandToFullWord(sel, container);
    expect(expanded.word).toBe("abha\u0308ngige");
    expect(expanded.contextSentence).toBe("Das abha\u0308ngige Buch.");

    sel.removeAllRanges();
    container.remove();
  });
});
