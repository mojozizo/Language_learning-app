export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    });
}

export function parseDefinitionHtml(html: string): string {
  if (!html) return "";

  const parts = html.split(/(<[^>]*>)/g);
  const segments: string[] = [];

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("<") && part.endsWith(">")) {
      if (/^<\s*br\b/i.test(part)) {
        segments.push("\n");
      }
      continue;
    }

    const stripped = decodeHtmlEntities(part).trim();
    if (!stripped) continue;

    const prev = segments[segments.length - 1];
    if (prev && !prev.endsWith(" ") && !prev.endsWith("\n")) {
      segments.push(" ");
    }
    segments.push(stripped);
  }

  return segments.join("").trim();
}
