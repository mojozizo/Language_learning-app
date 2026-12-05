import { parseDefinitionHtml } from "./htmlParser.ts";

export interface WiktionaryExample {
  example?: string;
  translation?: string;
}

export interface WiktionaryDefinition {
  definition?: string;
  parsedExamples?: WiktionaryExample[];
}

export interface WiktionaryEntry {
  language?: string;
  partOfSpeech?: string;
  definitions?: WiktionaryDefinition[];
}

export interface LookupResult {
  word: string;
  definitions: string;
  language: string;
  source_url: string;
  found: boolean;
  cached?: boolean;
  error?: string;
}

interface CacheItem {
  value: LookupResult;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 200;
const CACHE_TTL_MS = 30 * 60 * 1000;

export class WiktionaryCache {
  private readonly store = new Map<string, CacheItem>();

  get(key: string): LookupResult | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    // Refresh LRU order
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: LookupResult): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  }

  clear(): void {
    this.store.clear();
  }
}

export const defaultLookupCache = new WiktionaryCache();

export function cleanLookupWord(word: string): string {
  return word.trim().replace(/\s+/g, "_");
}

export function formatWiktionaryEntries(
  word: string,
  cleanedWord: string,
  data: Record<string, WiktionaryEntry[]>
): LookupResult {
  const allEntries: WiktionaryEntry[] = [];

  for (const [langCode, langData] of Object.entries(data)) {
    if (langCode === "other" || !Array.isArray(langData)) continue;
    for (const entry of langData) {
      allEntries.push(entry);
    }
  }

  allEntries.sort((a, b) => {
    const aGerman = (a.language || "").toLowerCase() === "german" ? 0 : 1;
    const bGerman = (b.language || "").toLowerCase() === "german" ? 0 : 1;
    return aGerman - bGerman;
  });

  const definitions: string[] = [];
  let language = "unknown";

  for (const entry of allEntries) {
    const lang = entry.language || "";
    const pos = entry.partOfSpeech || "";
    if (language === "unknown" && lang) {
      language = lang.toLowerCase();
    }
    definitions.push(`${lang} - ${pos}:`);
    const entryDefs = entry.definitions || [];
    entryDefs.forEach((defn, idx) => {
      const cleanDef = parseDefinitionHtml(defn.definition || "");
      definitions.push(`  ${idx + 1}. ${cleanDef}`);
      for (const ex of defn.parsedExamples || []) {
        const cleanExample = parseDefinitionHtml(ex.example || "");
        const cleanTranslation = parseDefinitionHtml(ex.translation || "");
        if (cleanExample) {
          definitions.push(`    Example: ${cleanExample}`);
        }
        if (cleanTranslation) {
          definitions.push(`    Translation: ${cleanTranslation}`);
        }
      }
    });
  }

  return {
    word,
    definitions: definitions.length > 0 ? definitions.join("\n") : "No definitions found",
    language,
    source_url: `https://en.wiktionary.org/wiki/${encodeURIComponent(cleanedWord)}`,
    found: definitions.length > 0,
  };
}

export async function lookupWord(
  word: string,
  options?: {
    fetchFn?: typeof fetch;
    cache?: WiktionaryCache;
  }
): Promise<LookupResult> {
  const fetchFn = options?.fetchFn ?? fetch;
  const cache = options?.cache ?? defaultLookupCache;
  const cleaned = cleanLookupWord(word);
  const cacheKey = cleaned.toLowerCase();

  const cached = cache.get(cacheKey);
  if (cached) {
    return { ...cached, word, cached: true };
  }

  const apiUrl = `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(cleaned)}`;
  const resp = await fetchFn(apiUrl, {
    headers: { "User-Agent": "GermanPDFReader/1.0" },
    signal: AbortSignal.timeout(10000),
  });

  if (resp.status !== 200) {
    return {
      word,
      definitions: "",
      language: "unknown",
      source_url: apiUrl,
      found: false,
    };
  }

  const data = (await resp.json()) as Record<string, WiktionaryEntry[]>;
  const result = formatWiktionaryEntries(word, cleaned, data);
  if (result.found) {
    cache.set(cacheKey, result);
  }
  return result;
}
