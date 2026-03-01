import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional
from database import init_db, get_db
from wiktionary_service import lookup_word
from llm_service import get_grammar, translate_sentence

app = FastAPI(title="German PDF Reader API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()

FRONTEND_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend")


@app.get("/")
async def serve_frontend():
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))


@app.get("/api/v1/lookup/{word}")
async def api_lookup(word: str):
    word = word.strip()
    if not word:
        raise HTTPException(400, "Word is required")
    try:
        return lookup_word(word)
    except Exception as e:
        return {"word": word, "definitions": "", "language": "unknown", "source_url": "", "found": False, "error": str(e)}


class GrammarRequest(BaseModel):
    text: str
    context_sentence: Optional[str] = ""
    language: Optional[str] = "german"


@app.post("/api/v1/grammar")
async def api_grammar(req: GrammarRequest):
    text = req.text.strip()
    if not text:
        raise HTTPException(400, "Text is required")
    return await get_grammar(text, req.context_sentence, req.language)


class TranslateRequest(BaseModel):
    text: str
    language: Optional[str] = "german"


@app.post("/api/v1/translate")
async def api_translate(req: TranslateRequest):
    text = req.text.strip()
    if not text:
        raise HTTPException(400, "Text is required")
    return await translate_sentence(text, req.language)


# --- Vocabulary CRUD ---

class VocabEntry(BaseModel):
    word: str
    definition: Optional[str] = ""
    grammar: Optional[str] = ""
    examples: Optional[str] = ""
    context_sentence: Optional[str] = ""
    page_number: Optional[int] = None
    pdf_name: Optional[str] = ""
    language: Optional[str] = "german"


@app.post("/api/v1/vocab")
async def save_vocab(entry: VocabEntry):
    conn = get_db()
    try:
        cur = conn.execute(
            """INSERT INTO vocabulary (word, definition, grammar, examples, context_sentence, page_number, pdf_name, language)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (entry.word, entry.definition, entry.grammar, entry.examples,
             entry.context_sentence, entry.page_number, entry.pdf_name, entry.language),
        )
        conn.commit()
        return {"id": cur.lastrowid, "status": "saved"}
    finally:
        conn.close()


@app.get("/api/v1/vocab")
async def list_vocab(pdf_name: Optional[str] = None, language: Optional[str] = None):
    conn = get_db()
    try:
        query = "SELECT * FROM vocabulary WHERE 1=1"
        params = []
        if pdf_name:
            query += " AND pdf_name = ?"
            params.append(pdf_name)
        if language:
            query += " AND language = ?"
            params.append(language)
        query += " ORDER BY created_at DESC, id DESC"
        rows = conn.execute(query, params).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@app.delete("/api/v1/vocab/{vocab_id}")
async def delete_vocab(vocab_id: int):
    conn = get_db()
    try:
        conn.execute("DELETE FROM vocabulary WHERE id = ?", (vocab_id,))
        conn.commit()
        return {"status": "deleted"}
    finally:
        conn.close()


if __name__ == "__main__":
    import uvicorn
    from config import HOST, PORT
    uvicorn.run(app, host=HOST, port=PORT)
