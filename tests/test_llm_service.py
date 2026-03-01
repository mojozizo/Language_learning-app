import pytest
import httpx
import respx
from conftest import LLM_CHAT_RESPONSE


class TestGetGrammar:
    @respx.mock
    @pytest.mark.asyncio
    async def test_successful_groq_call(self, monkeypatch):
        import config
        monkeypatch.setattr(config, "LLM_PROVIDER", "groq")
        monkeypatch.setattr(config, "GROQ_API_KEY", "test-key")
        import llm_service
        monkeypatch.setitem(llm_service.PROVIDERS["groq"], "key", "test-key")
        respx.post(config.GROQ_URL).mock(return_value=httpx.Response(200, json=LLM_CHAT_RESPONSE))
        result = await llm_service.get_grammar("Haus")
        assert result["provider"] == "groq"
        assert "Haus" in result["analysis"]

    @respx.mock
    @pytest.mark.asyncio
    async def test_successful_mistral_call(self, monkeypatch):
        import config
        monkeypatch.setattr(config, "LLM_PROVIDER", "mistral")
        monkeypatch.setattr(config, "MISTRAL_API_KEY", "test-key")
        import llm_service
        monkeypatch.setitem(llm_service.PROVIDERS["mistral"], "key", "test-key")
        monkeypatch.setitem(llm_service.PROVIDERS["groq"], "key", "")
        respx.post(config.MISTRAL_URL).mock(return_value=httpx.Response(200, json=LLM_CHAT_RESPONSE))
        result = await llm_service.get_grammar("Buch")
        assert result["provider"] == "mistral"

    @respx.mock
    @pytest.mark.asyncio
    async def test_fallback_on_primary_failure(self, monkeypatch):
        import config
        monkeypatch.setattr(config, "LLM_PROVIDER", "groq")
        import llm_service
        monkeypatch.setitem(llm_service.PROVIDERS["groq"], "key", "test-key")
        monkeypatch.setitem(llm_service.PROVIDERS["mistral"], "key", "test-key")
        respx.post(config.GROQ_URL).mock(return_value=httpx.Response(500))
        respx.post(config.MISTRAL_URL).mock(return_value=httpx.Response(200, json=LLM_CHAT_RESPONSE))
        result = await llm_service.get_grammar("Haus")
        assert result["provider"] == "mistral"

    @respx.mock
    @pytest.mark.asyncio
    async def test_both_providers_fail(self, monkeypatch):
        import config
        monkeypatch.setattr(config, "LLM_PROVIDER", "groq")
        import llm_service
        monkeypatch.setitem(llm_service.PROVIDERS["groq"], "key", "test-key")
        monkeypatch.setitem(llm_service.PROVIDERS["mistral"], "key", "test-key")
        respx.post(config.GROQ_URL).mock(return_value=httpx.Response(500))
        respx.post(config.MISTRAL_URL).mock(return_value=httpx.Response(500))
        result = await llm_service.get_grammar("Haus")
        assert result["provider"] == "none"
        assert "unavailable" in result["analysis"].lower()

    @respx.mock
    @pytest.mark.asyncio
    async def test_skips_provider_with_empty_key(self, monkeypatch):
        import config
        monkeypatch.setattr(config, "LLM_PROVIDER", "groq")
        import llm_service
        monkeypatch.setitem(llm_service.PROVIDERS["groq"], "key", "")
        monkeypatch.setitem(llm_service.PROVIDERS["mistral"], "key", "test-key")
        respx.post(config.MISTRAL_URL).mock(return_value=httpx.Response(200, json=LLM_CHAT_RESPONSE))
        result = await llm_service.get_grammar("Haus")
        assert result["provider"] == "mistral"

    @respx.mock
    @pytest.mark.asyncio
    async def test_context_sentence_included(self, monkeypatch):
        import config
        import llm_service
        monkeypatch.setattr(config, "LLM_PROVIDER", "groq")
        monkeypatch.setitem(llm_service.PROVIDERS["groq"], "key", "test-key")
        route = respx.post(config.GROQ_URL).mock(return_value=httpx.Response(200, json=LLM_CHAT_RESPONSE))
        await llm_service.get_grammar("Haus", context_sentence="Das Haus ist groß.")
        assert b"Das Haus ist" in route.calls[0].request.content

    @respx.mock
    @pytest.mark.asyncio
    async def test_translate_sentence(self, monkeypatch):
        import config, llm_service
        monkeypatch.setattr(config, "LLM_PROVIDER", "groq")
        monkeypatch.setitem(llm_service.PROVIDERS["groq"], "key", "test-key")
        respx.post(config.GROQ_URL).mock(return_value=httpx.Response(200, json=LLM_CHAT_RESPONSE))
        result = await llm_service.translate_sentence("Das Haus ist groß")
        assert result["text"] == "Das Haus ist groß"
        assert "translation" in result
        assert result["provider"] == "groq"
