import requests
from html_parser import DefinitionHTMLParser


def clean_word(word: str) -> str:
    return word.strip().replace(" ", "_")


def lookup_word(word: str) -> dict:
    """Fetch definition from Wiktionary REST API."""
    url = f"https://en.wiktionary.org/api/rest_v1/page/definition/{clean_word(word)}"
    resp = requests.get(url, timeout=10, headers={"User-Agent": "GermanPDFReader/1.0"})

    if resp.status_code != 200:
        return {"word": word, "definitions": "", "language": "unknown", "source_url": url, "found": False}

    data = resp.json()
    parser = DefinitionHTMLParser()
    definitions = []
    language = "unknown"

    # Collect all entries, prioritizing German
    all_entries = []
    for lang_code, lang_data in data.items():
        if lang_code == "other":
            continue
        for entry in lang_data:
            all_entries.append(entry)

    # Sort: German first, then others
    all_entries.sort(key=lambda e: 0 if e.get("language", "").lower() == "german" else 1)

    for entry in all_entries:
        lang = entry.get("language", "")
        pos = entry.get("partOfSpeech", "")
        if language == "unknown" and lang:
            language = lang.lower()
        definitions.append(f"{lang} - {pos}:")
        for idx, defn in enumerate(entry.get("definitions", []), 1):
            parser.feed(defn.get("definition", ""))
            definitions.append(f"  {idx}. {parser.get_clean_text()}")
            parser.reset()
            for ex in defn.get("parsedExamples", []):
                definitions.append(f"    Example: {ex.get('example', '')}")
                definitions.append(f"    Translation: {ex.get('translation', '')}")

    return {
        "word": word,
        "definitions": "\n".join(definitions) if definitions else "No definitions found",
        "language": language,
        "source_url": f"https://en.wiktionary.org/wiki/{clean_word(word)}",
        "found": bool(definitions),
    }
