from unittest.mock import patch, MagicMock
from wiktionary_service import clean_word, lookup_word
from conftest import WIKTIONARY_RESPONSE_HAUS


class TestCleanWord:
    def test_preserves_case(self):
        assert clean_word("Haus") == "Haus"

    def test_strips_whitespace(self):
        assert clean_word("  Haus  ") == "Haus"

    def test_replaces_spaces_with_underscores(self):
        assert clean_word("auf Wiedersehen") == "auf_Wiedersehen"

    def test_empty_string(self):
        assert clean_word("") == ""


class TestLookupWord:
    @patch("wiktionary_service.requests.get")
    def test_successful_lookup(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = WIKTIONARY_RESPONSE_HAUS
        mock_get.return_value = mock_resp
        result = lookup_word("Haus")
        assert result["found"] is True
        assert result["word"] == "Haus"
        assert result["language"] == "german"
        assert "Noun" in result["definitions"]

    @patch("wiktionary_service.requests.get")
    def test_word_not_found_404(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 404
        mock_get.return_value = mock_resp
        result = lookup_word("xyznotaword")
        assert result["found"] is False

    @patch("wiktionary_service.requests.get")
    def test_includes_examples(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = WIKTIONARY_RESPONSE_HAUS
        mock_get.return_value = mock_resp
        result = lookup_word("Haus")
        assert "Das Haus ist groß." in result["definitions"]

    @patch("wiktionary_service.requests.get")
    def test_skips_other_section(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "other": [{"partOfSpeech": "Etymology", "language": "German", "definitions": []}],
            "de": [{"partOfSpeech": "Noun", "language": "German", "definitions": [{"definition": "test"}]}],
        }
        mock_get.return_value = mock_resp
        result = lookup_word("test")
        assert "Etymology" not in result["definitions"]

    @patch("wiktionary_service.requests.get")
    def test_source_url_format(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"de": []}
        mock_get.return_value = mock_resp
        result = lookup_word("Buch")
        assert result["source_url"] == "https://en.wiktionary.org/wiki/Buch"

    @patch("wiktionary_service.requests.get")
    def test_empty_response(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {}
        mock_get.return_value = mock_resp
        result = lookup_word("empty")
        assert result["found"] is False
        assert result["definitions"] == "No definitions found"
