import type { NewVocabInput, QuizRating, ReadingProgress, ThemeMode, VocabEntry } from "../types/reader.ts";

const DB_NAME = "german-pdf-reader-db";
const DB_VERSION = 1;
const VOCAB_STORE = "vocabulary";
const PROGRESS_STORE = "reading_progress";

const LS_VOCAB_KEY = "german-pdf-vocab-fallback";
const LS_PROGRESS_KEY = "german-pdf-progress-fallback";
const LS_THEME_KEY = "german-pdf-theme";

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VOCAB_STORE)) {
        const store = db.createObjectStore(VOCAB_STORE, { keyPath: "id" });
        store.createIndex("pdfName", "pdfName", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(PROGRESS_STORE)) {
        db.createObjectStore(PROGRESS_STORE, { keyPath: "pdfKey" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readLocalArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocalArray<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `v_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export async function listVocabulary(): Promise<VocabEntry[]> {
  if (!hasIndexedDb()) {
    return readLocalArray<VocabEntry>(LS_VOCAB_KEY).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VOCAB_STORE, "readonly");
    const store = tx.objectStore(VOCAB_STORE);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as VocabEntry[]).slice().sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveVocabulary(input: NewVocabInput): Promise<VocabEntry> {
  const entry: VocabEntry = {
    id: generateId(),
    word: input.word.trim(),
    definition: input.definition || "",
    grammarAnalysis: input.grammarAnalysis || "",
    contextSentence: input.contextSentence || "",
    pageNumber: input.pageNumber ?? null,
    pdfName: input.pdfName || "",
    language: input.language || "german",
    createdAt: new Date().toISOString(),
    masteryCount: 0,
  };

  if (!hasIndexedDb()) {
    const list = readLocalArray<VocabEntry>(LS_VOCAB_KEY);
    list.unshift(entry);
    writeLocalArray(LS_VOCAB_KEY, list);
    return entry;
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VOCAB_STORE, "readwrite");
    tx.objectStore(VOCAB_STORE).put(entry);
    tx.oncomplete = () => resolve(entry);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteVocabulary(id: string): Promise<void> {
  if (!hasIndexedDb()) {
    const list = readLocalArray<VocabEntry>(LS_VOCAB_KEY).filter((item) => item.id !== id);
    writeLocalArray(LS_VOCAB_KEY, list);
    return;
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VOCAB_STORE, "readwrite");
    tx.objectStore(VOCAB_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateVocabMastery(id: string, rating: QuizRating): Promise<VocabEntry | null> {
  const all = await listVocabulary();
  const target = all.find((item) => item.id === id);
  if (!target) return null;

  const delta = rating === "again" ? -target.masteryCount : rating === "easy" ? 2 : 1;
  const updated: VocabEntry = {
    ...target,
    masteryCount: Math.max(0, target.masteryCount + delta),
    lastReviewedAt: new Date().toISOString(),
  };

  if (!hasIndexedDb()) {
    const next = all.map((item) => (item.id === id ? updated : item));
    writeLocalArray(LS_VOCAB_KEY, next);
    return updated;
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VOCAB_STORE, "readwrite");
    tx.objectStore(VOCAB_STORE).put(updated);
    tx.oncomplete = () => resolve(updated);
    tx.onerror = () => reject(tx.error);
  });
}

export function validateAndNormalizeImportedEntries(raw: unknown): VocabEntry[] {
  if (!Array.isArray(raw)) {
    throw new Error("Expected a JSON array of vocabulary entries.");
  }

  const normalized: VocabEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const word = typeof record.word === "string" ? record.word.trim() : "";
    if (!word) continue;

    normalized.push({
      id: typeof record.id === "string" && record.id.trim() ? record.id : generateId(),
      word,
      definition: typeof record.definition === "string" ? record.definition : "",
      grammarAnalysis: typeof record.grammarAnalysis === "string" ? record.grammarAnalysis : "",
      contextSentence: typeof record.contextSentence === "string" ? record.contextSentence : "",
      pageNumber: typeof record.pageNumber === "number" ? record.pageNumber : null,
      pdfName: typeof record.pdfName === "string" ? record.pdfName : "",
      language: typeof record.language === "string" && record.language ? record.language : "german",
      createdAt:
        typeof record.createdAt === "string" && record.createdAt
          ? record.createdAt
          : new Date().toISOString(),
      masteryCount: typeof record.masteryCount === "number" ? Math.max(0, record.masteryCount) : 0,
      lastReviewedAt: typeof record.lastReviewedAt === "string" ? record.lastReviewedAt : undefined,
    });
  }
  return normalized;
}

export async function importVocabulary(entries: VocabEntry[]): Promise<number> {
  const existing = await listVocabulary();
  const existingKeys = new Set(existing.map((e) => `${e.word.toLowerCase()}::${e.pdfName}`));
  const toInsert = entries.filter((e) => !existingKeys.has(`${e.word.toLowerCase()}::${e.pdfName}`));

  if (toInsert.length === 0) return 0;

  if (!hasIndexedDb()) {
    writeLocalArray(LS_VOCAB_KEY, [...toInsert, ...existing]);
    return toInsert.length;
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VOCAB_STORE, "readwrite");
    const store = tx.objectStore(VOCAB_STORE);
    for (const entry of toInsert) {
      store.put(entry);
    }
    tx.oncomplete = () => resolve(toInsert.length);
    tx.onerror = () => reject(tx.error);
  });
}

export function buildPdfKey(fileName: string, fileSize?: number): string {
  return `${fileName}::${fileSize ?? 0}`;
}

export async function getReadingProgress(pdfKey: string): Promise<ReadingProgress | null> {
  if (!hasIndexedDb()) {
    const list = readLocalArray<ReadingProgress>(LS_PROGRESS_KEY);
    return list.find((item) => item.pdfKey === pdfKey) ?? null;
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, "readonly");
    const req = tx.objectStore(PROGRESS_STORE).get(pdfKey);
    req.onsuccess = () => resolve((req.result as ReadingProgress | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveReadingProgress(progress: ReadingProgress): Promise<void> {
  if (!hasIndexedDb()) {
    const list = readLocalArray<ReadingProgress>(LS_PROGRESS_KEY).filter(
      (item) => item.pdfKey !== progress.pdfKey
    );
    list.unshift(progress);
    writeLocalArray(LS_PROGRESS_KEY, list.slice(0, 20));
    return;
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, "readwrite");
    tx.objectStore(PROGRESS_STORE).put(progress);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listRecentBooks(): Promise<ReadingProgress[]> {
  if (!hasIndexedDb()) {
    return readLocalArray<ReadingProgress>(LS_PROGRESS_KEY).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, "readonly");
    const req = tx.objectStore(PROGRESS_STORE).getAll();
    req.onsuccess = () => {
      const items = (req.result as ReadingProgress[]).slice().sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      );
      resolve(items.slice(0, 8));
    };
    req.onerror = () => reject(req.error);
  });
}

export function getThemePreference(): ThemeMode {
  try {
    return localStorage.getItem(LS_THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function setThemePreference(theme: ThemeMode): void {
  try {
    localStorage.setItem(LS_THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }
}
