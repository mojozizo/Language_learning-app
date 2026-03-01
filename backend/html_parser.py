from html.parser import HTMLParser


class DefinitionHTMLParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.reset()
        self.sentence = []
        self.current_tag = []

    def handle_starttag(self, tag, attrs):
        self.current_tag.append(tag)
        if tag == "br":
            self.sentence.append("\n")

    def handle_endtag(self, tag):
        while tag in self.current_tag:
            self.current_tag.pop()

    def handle_data(self, data):
        stripped = data.strip()
        if stripped:
            # Add space separator if previous content doesn't end with space
            if self.sentence and self.sentence[-1] and not self.sentence[-1].endswith(' '):
                self.sentence.append(' ')
            self.sentence.append(stripped)

    def get_clean_text(self) -> str:
        return "".join(self.sentence).strip()

    def reset(self):
        super().reset()
        self.sentence = []
        self.current_tag = []
