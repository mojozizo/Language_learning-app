import os
import sys
import tempfile
import pytest

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DB_PATH_OVERRIDE"] = _tmp_db.name

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))


@pytest.fixture(autouse=True)
def _patch_db(monkeypatch, tmp_path):
    db_file = str(tmp_path / "test.db")
    monkeypatch.setattr("config.DB_PATH", db_file)
    import database
    monkeypatch.setattr(database, "DB_PATH", db_file)
    database.init_db()
    yield db_file


@pytest.fixture
def client(_patch_db):
    from fastapi.testclient import TestClient
    from main import app
    return TestClient(app)


WIKTIONARY_RESPONSE_HAUS = {
    "de": [
        {
            "partOfSpeech": "Noun",
            "language": "German",
            "definitions": [
                {
                    "definition": "<b>house</b>, a building",
                    "parsedExamples": [
                        {"example": "Das Haus ist groß.", "translation": "The house is big."}
                    ],
                }
            ],
        }
    ]
}

LLM_CHAT_RESPONSE = {
    "choices": [
        {
            "message": {
                "content": "**Word:** Haus\n**Part of Speech:** Noun\n**Gender:** das\n**Meaning:** house"
            }
        }
    ]
}
