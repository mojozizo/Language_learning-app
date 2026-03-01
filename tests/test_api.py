from unittest.mock import patch, MagicMock
import httpx
import respx
from conftest import WIKTIONARY_RESPONSE_HAUS, LLM_CHAT_RESPONSE


class TestFrontendServing:
    def test_root_returns_html(self, client):
        resp = client.get("/")
        assert resp.status_code == 200
        assert "text/html" in resp.headers["content-type"]
        assert "German PDF Reader" in resp.text


class TestLookupEndpoint:
    @patch("wiktionary_service.requests.get")
    def test_lookup_success(self, mock_get, client):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = WIKTIONARY_RESPONSE_HAUS
        mock_get.return_value = mock_resp
        resp = client.get("/api/v1/lookup/Haus")
        assert resp.status_code == 200
        assert resp.json()["found"] is True

    @patch("wiktionary_service.requests.get")
    def test_lookup_not_found(self, mock_get, client):
        mock_resp = MagicMock()
        mock_resp.status_code = 404
        mock_get.return_value = mock_resp
        resp = client.get("/api/v1/lookup/xyznotaword")
        assert resp.status_code == 200
        assert resp.json()["found"] is False

    @patch("wiktionary_service.requests.get")
    def test_lookup_handles_exception(self, mock_get, client):
        mock_get.side_effect = Exception("network error")
        resp = client.get("/api/v1/lookup/Haus")
        assert resp.status_code == 200
        assert "error" in resp.json()


class TestGrammarEndpoint:
    @respx.mock
    def test_grammar_success(self, client, monkeypatch):
        import config, llm_service
        monkeypatch.setattr(config, "LLM_PROVIDER", "groq")
        monkeypatch.setitem(llm_service.PROVIDERS["groq"], "key", "test-key")
        respx.post(config.GROQ_URL).mock(return_value=httpx.Response(200, json=LLM_CHAT_RESPONSE))
        resp = client.post("/api/v1/grammar", json={"text": "Haus"})
        assert resp.status_code == 200
        assert "analysis" in resp.json()

    def test_grammar_empty_text_rejected(self, client):
        resp = client.post("/api/v1/grammar", json={"text": "  "})
        assert resp.status_code == 400


class TestTranslateEndpoint:
    @respx.mock
    def test_translate_success(self, client, monkeypatch):
        import config, llm_service
        monkeypatch.setattr(config, "LLM_PROVIDER", "groq")
        monkeypatch.setitem(llm_service.PROVIDERS["groq"], "key", "test-key")
        respx.post(config.GROQ_URL).mock(return_value=httpx.Response(200, json=LLM_CHAT_RESPONSE))
        resp = client.post("/api/v1/translate", json={"text": "Das Haus ist groß"})
        assert resp.status_code == 200
        assert "translation" in resp.json()

    def test_translate_empty_text_rejected(self, client):
        resp = client.post("/api/v1/translate", json={"text": "  "})
        assert resp.status_code == 400


class TestVocabEndpoints:
    def _save(self, client, word="Haus", page=1):
        return client.post("/api/v1/vocab", json={
            "word": word, "definition": "house", "page_number": page,
            "pdf_name": "test.pdf", "language": "german",
        })

    def test_save_vocab(self, client):
        resp = self._save(client)
        assert resp.status_code == 200
        assert resp.json()["status"] == "saved"

    def test_list_vocab(self, client):
        self._save(client, "Haus")
        self._save(client, "Buch")
        assert len(client.get("/api/v1/vocab").json()) == 2

    def test_list_vocab_empty(self, client):
        assert client.get("/api/v1/vocab").json() == []

    def test_list_filter_by_pdf(self, client):
        self._save(client, "Haus")
        client.post("/api/v1/vocab", json={"word": "Book", "pdf_name": "other.pdf"})
        items = client.get("/api/v1/vocab?pdf_name=test.pdf").json()
        assert len(items) == 1
        assert items[0]["word"] == "Haus"

    def test_list_filter_by_language(self, client):
        self._save(client, "Haus")
        client.post("/api/v1/vocab", json={"word": "maison", "language": "french"})
        assert len(client.get("/api/v1/vocab?language=german").json()) == 1

    def test_delete_vocab(self, client):
        vid = self._save(client).json()["id"]
        assert client.delete(f"/api/v1/vocab/{vid}").json()["status"] == "deleted"
        assert len(client.get("/api/v1/vocab").json()) == 0

    def test_delete_nonexistent_is_ok(self, client):
        assert client.delete("/api/v1/vocab/9999").status_code == 200

    def test_vocab_ordered_by_newest_first(self, client):
        self._save(client, "first")
        self._save(client, "second")
        items = client.get("/api/v1/vocab").json()
        assert items[0]["word"] == "second"
        assert items[1]["word"] == "first"
