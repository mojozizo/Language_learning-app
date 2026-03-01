from database import get_db, init_db


class TestInitDb:
    def test_creates_vocabulary_table(self, _patch_db):
        conn = get_db()
        cur = conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='vocabulary'")
        assert cur.fetchone() is not None
        conn.close()

    def test_idempotent_init(self, _patch_db):
        init_db()
        init_db()
        conn = get_db()
        tables = conn.execute("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='vocabulary'").fetchone()[0]
        assert tables == 1
        conn.close()

    def test_schema_columns(self, _patch_db):
        conn = get_db()
        cur = conn.execute("PRAGMA table_info(vocabulary)")
        cols = {row[1] for row in cur.fetchall()}
        conn.close()
        expected = {"id", "word", "definition", "grammar", "examples", "context_sentence",
                    "page_number", "pdf_name", "language", "created_at"}
        assert expected == cols


class TestCRUD:
    def _insert(self, word="Haus", definition="house"):
        conn = get_db()
        conn.execute("INSERT INTO vocabulary (word, definition, language) VALUES (?, ?, ?)", (word, definition, "german"))
        conn.commit()
        conn.close()

    def test_insert_and_select(self, _patch_db):
        self._insert()
        conn = get_db()
        rows = conn.execute("SELECT * FROM vocabulary").fetchall()
        conn.close()
        assert len(rows) == 1
        assert dict(rows[0])["word"] == "Haus"

    def test_autoincrement_id(self, _patch_db):
        self._insert("Haus")
        self._insert("Buch")
        conn = get_db()
        rows = conn.execute("SELECT id FROM vocabulary ORDER BY id").fetchall()
        conn.close()
        assert [r[0] for r in rows] == [1, 2]

    def test_delete(self, _patch_db):
        self._insert()
        conn = get_db()
        conn.execute("DELETE FROM vocabulary WHERE word = ?", ("Haus",))
        conn.commit()
        assert len(conn.execute("SELECT * FROM vocabulary").fetchall()) == 0
        conn.close()

    def test_default_language(self, _patch_db):
        conn = get_db()
        conn.execute("INSERT INTO vocabulary (word) VALUES (?)", ("Test",))
        conn.commit()
        row = conn.execute("SELECT language FROM vocabulary").fetchone()
        conn.close()
        assert dict(row)["language"] == "german"

    def test_created_at_auto_set(self, _patch_db):
        self._insert()
        conn = get_db()
        row = conn.execute("SELECT created_at FROM vocabulary").fetchone()
        conn.close()
        assert dict(row)["created_at"] is not None

    def test_row_factory_returns_dict_like(self, _patch_db):
        self._insert()
        conn = get_db()
        row = conn.execute("SELECT * FROM vocabulary").fetchone()
        conn.close()
        d = dict(row)
        assert isinstance(d, dict)
        assert "word" in d
