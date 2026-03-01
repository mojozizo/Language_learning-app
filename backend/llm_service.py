import httpx
import config

SYSTEM_PROMPT = """You are a German language tutor helping an English speaker learn German.
When given a German word or phrase, provide a concise response in this exact format:

**Word:** <the word>
**Part of Speech:** <noun/verb/adjective/etc>
**Gender:** <der/die/das if noun, otherwise N/A>
**Meaning:** <English translation>

**Grammar Notes:**
<2-3 bullet points about grammar: conjugation, declension, case usage, irregular forms, etc.>

**Example Sentences:**
1. <German sentence> — <English translation>
2. <German sentence> — <English translation>
3. <German sentence> — <English translation>

Keep it practical and concise. If a context sentence is provided, relate your examples to that context."""

PROVIDERS = {
    "groq": {"url": config.GROQ_URL, "key": config.GROQ_API_KEY, "model": config.GROQ_MODEL},
    "mistral": {"url": config.MISTRAL_URL, "key": config.MISTRAL_API_KEY, "model": config.MISTRAL_MODEL},
}


async def _call_llm(provider: str, user_msg: str) -> str:
    p = PROVIDERS[provider]
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            p["url"],
            headers={"Authorization": f"Bearer {p['key']}", "Content-Type": "application/json"},
            json={
                "model": p["model"],
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_msg},
                ],
                "temperature": 0.3,
                "max_tokens": 1024,
            },
        )
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"]


async def get_grammar(text: str, context_sentence: str = "", language: str = "german") -> dict:
    """Get grammar breakdown from LLM with fallback between providers."""
    user_msg = f"Analyze this {language} word/phrase: \"{text}\""
    if context_sentence:
        user_msg += f"\nContext sentence from the text: \"{context_sentence}\""

    primary = config.LLM_PROVIDER
    fallback = "mistral" if primary == "groq" else "groq"

    for provider in [primary, fallback]:
        if not PROVIDERS[provider]["key"]:
            continue
        try:
            content = await _call_llm(provider, user_msg)
            return {"text": text, "analysis": content, "provider": provider}
        except Exception as e:
            last_error = str(e)
            continue

    return {"text": text, "analysis": f"LLM unavailable: {last_error}", "provider": "none"}
