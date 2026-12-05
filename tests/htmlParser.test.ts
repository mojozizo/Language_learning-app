import { describe, expect, it } from "vitest";
import { decodeHtmlEntities, parseDefinitionHtml } from "../src/server/htmlParser.ts";

describe("parseDefinitionHtml", () => {
  it("handles plain text and trims whitespace", () => {
    expect(parseDefinitionHtml("hello world")).toBe("hello world");
    expect(parseDefinitionHtml("  spaced  ")).toBe("spaced");
    expect(parseDefinitionHtml("")).toBe("");
  });

  it("extracts text from nested tags and anchors", () => {
    expect(parseDefinitionHtml("<b>house</b>, a building")).toBe("house , a building");
    const anchorText = parseDefinitionHtml("before <a href='#'><b>bold link</b></a> after");
    expect(anchorText).toContain("before");
    expect(anchorText).toContain("bold link");
    expect(anchorText).toContain("after");
  });

  it("preserves line breaks from br tags", () => {
    const out = parseDefinitionHtml("line one<br>line two<br/>line three");
    expect(out).toContain("\n");
    expect(out).toContain("line one");
    expect(out).toContain("line three");
  });

  it("decodes common named and numeric HTML entities", () => {
    expect(decodeHtmlEntities("gro&szlig; &amp; sch&#246;n &#x00E4;")).toContain("&");
    expect(decodeHtmlEntities("&#228;&#246;&#252;")).toBe("äöü");
  });
});
