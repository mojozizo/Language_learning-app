from html_parser import DefinitionHTMLParser


def make_parser():
    return DefinitionHTMLParser()


class TestBasicText:
    def test_plain_text(self):
        p = make_parser()
        p.feed("hello world")
        assert p.get_clean_text() == "hello world"

    def test_strips_whitespace(self):
        p = make_parser()
        p.feed("  spaced  ")
        assert p.get_clean_text() == "spaced"

    def test_empty_input(self):
        p = make_parser()
        p.feed("")
        assert p.get_clean_text() == ""


class TestHTMLTags:
    def test_bold_tag_keeps_text(self):
        p = make_parser()
        p.feed("<b>house</b>, a building")
        assert "house" in p.get_clean_text()
        assert "building" in p.get_clean_text()

    def test_anchor_tag_keeps_text(self):
        p = make_parser()
        p.feed("visible <a href='#'>link text</a> also visible")
        text = p.get_clean_text()
        assert "visible" in text
        assert "link text" in text
        assert "also visible" in text

    def test_br_tag_adds_newline(self):
        p = make_parser()
        p.feed("line one<br>line two")
        assert "\n" in p.get_clean_text()

    def test_nested_tags(self):
        p = make_parser()
        p.feed("<span><b>bold</b> normal</span>")
        text = p.get_clean_text()
        assert "bold" in text
        assert "normal" in text

    def test_nested_anchor_keeps_inner_text(self):
        p = make_parser()
        p.feed("before <a href='#'><b>bold link</b></a> after")
        text = p.get_clean_text()
        assert "before" in text
        assert "after" in text
        assert "bold link" in text


class TestReset:
    def test_reset_clears_state(self):
        p = make_parser()
        p.feed("first")
        assert p.get_clean_text() == "first"
        p.reset()
        assert p.get_clean_text() == ""

    def test_reuse_after_reset(self):
        p = make_parser()
        p.feed("first")
        p.reset()
        p.feed("second")
        assert p.get_clean_text() == "second"
        assert "first" not in p.get_clean_text()


class TestWiktionaryLikeHTML:
    def test_definition_with_link_and_example(self):
        html = '<span>a <a href="/wiki/building">building</a> for living in</span>'
        p = make_parser()
        p.feed(html)
        text = p.get_clean_text()
        assert "building" in text
        assert "for living in" in text
