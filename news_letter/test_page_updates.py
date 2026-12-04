# -*- coding: utf-8 -*-
"""Tests for «Новый материал» / «Обновлено» channel posts (t220u / t221u, 04.12.2026).

Run from news_letter/:  python -m unittest test_page_updates
Nothing is sent to Telegram and no browser is started: send_channel and the
PDF build are replaced. Real pages from the site are used when they are found
next to the scripts (Articles/, COMPANIES/, VVT/); otherwise small samples.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

HERE = Path(__file__).resolve().parent

SAMPLE = """<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Тест {n} — DPGL NEWS</title>
<!-- Yandex.Metrika counter --><script>ym(114715666,"init",{{}})</script><!-- /Yandex.Metrika counter -->
<style id="protect-css">body{{user-select:none}}</style></head>
<body><header><h1>Обзор {n}</h1><p>3 декабря 2026</p></header>
<p id="dpgl-pdf-link"><a href="https://t.me/dpgl77_bot?start=nl_abc">Скачать PDF</a></p>
<main><p>Первый абзац обзора.</p><p>Второй абзац.</p></main>
<script id="protect-js">var a=1;</script></body></html>"""


def sample_page(n):
    return SAMPLE.format(n=n)


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="gate_upd_"))
        self.root = self.tmp / "news_letter"
        self.root.mkdir()
        for name in ("publish_catalog.py", "register_pdf.py"):
            shutil.copy(HERE / name, self.root / name)
        sys.path.insert(0, str(self.root))
        for mod in ("publish_catalog", "register_pdf"):
            sys.modules.pop(mod, None)
        import register_pdf, publish_catalog
        self.reg, self.pub = register_pdf, publish_catalog
        self.sent = []
        self.fail_send = False

        def fake_send(bot_token, text):
            if self.fail_send:
                return False
            self.sent.append(text)
            return True

        def fake_run(command, **kwargs):
            pdf = [c for c in command if str(c).startswith("--print-to-pdf=")]
            if not pdf:  # git and other calls: empty answer
                return subprocess.CompletedProcess(command, 128, "", "")
            Path(pdf[0].split("=", 1)[1]).write_bytes(b"%PDF-1.4\n" + b"x" * 3000)

        self.patches = [
            patch.object(self.pub, "send_channel", fake_send),
            patch.object(self.pub.subprocess, "run", fake_run),
            patch.object(self.pub, "EDGE", Path(sys.executable)),
            patch.object(self.pub, "sync_repo", lambda dry_run=False: True),
        ]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()
        sys.path.remove(str(self.root))
        shutil.rmtree(self.tmp, ignore_errors=True)

    def put(self, rel, raw):
        path = self.root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(raw, encoding="utf-8")
        return path

    def run_gate(self):
        self.pub.publish_new("TOKEN")

    def state(self):
        return json.loads((self.root / "_private" / "catalog.json").read_text(encoding="utf-8"))["files"]


class MessageTextTests(Base):
    def test_new_post_links_page_and_pdf(self):
        text = self.reg.message_text("Обзор <A&B>", "3 декабря 2026", "tok1", "Articles/doc 1.html")
        self.assertIn("Новый материал", text)
        self.assertIn("Новости ВПК Турции", text)
        self.assertIn('<a href="https://dpgl77.github.io/dpgl_news/news_letter/Articles/doc%201.html">Страница на сайте</a>', text)
        self.assertIn('href="https://t.me/dpgl77_bot?start=nl_tok1"', text)
        self.assertIn("Обзор &lt;A&amp;B&gt;", text)

    def test_section_labels(self):
        cases = {
            "Articles/x.html": "Новости ВПК Турции",
            "ASELSAN/nl.html": "Новости ВПК Турции",
            "VVT/ADVENT.html": "Каталог ВВТ",
            "VTS/INDONESIA.html": "ВТС Турции",
            "COMPANIES/ASELSAN.html": "Компании ВПК Турции",
        }
        for rel, label in cases.items():
            new_text = self.reg.message_text("Заголовок", "3 декабря 2026", "tok", rel)
            upd = self.reg.update_message_text("Заголовок", "4 декабря 2026", "tok", rel)
            self.assertIn(label, new_text, rel)
            self.assertIn(label, upd, rel)

    def test_update_post(self):
        text = self.reg.update_message_text("Обзор", "4 декабря 2026", "tok1", "COMPANIES/ASELSAN.html")
        self.assertIn("Обновлено", text)
        self.assertIn("Компании ВПК Турции", text)
        self.assertIn("news_letter/COMPANIES/ASELSAN.html", text)
        self.assertIn("файл PDF обновлены", text)
        self.assertIn("start=nl_tok1", text)

    def test_legacy_message_text_signature(self):
        text = self.reg.message_text("T", "1 января 2026", "t")
        self.assertNotIn("Страница на сайте", text)
        self.assertIn("Новости ВПК Турции", text)


class FingerprintTests(Base):
    def test_technical_changes_do_not_count(self):
        base = sample_page(1)
        fp = self.reg.content_fingerprint(base)
        variants = [
            base.replace("114715666", "999"),
            base.replace("var a=1;", "var a=2;alert(1)"),
            base.replace("user-select:none", "user-select:text"),
            base.replace("nl_abc", "nl_zzz"),
            base.replace("<main>", "<main  >").replace("Первый абзац", "Первый  \n абзац"),
            base.replace('<p id="dpgl-pdf-link">', '<p id="dpgl-pdf-link" class="x">'),
        ]
        for v in variants:
            self.assertEqual(fp, self.reg.content_fingerprint(v))

    def test_text_change_counts(self):
        base = sample_page(1)
        self.assertNotEqual(self.reg.content_fingerprint(base),
                            self.reg.content_fingerprint(base.replace("Второй абзац.", "Второй абзац изменён.")))
        self.assertNotEqual(self.reg.content_fingerprint(base),
                            self.reg.content_fingerprint(base.replace("<title>Тест 1", "<title>Тест 1б")))


class FlowTests(Base):
    def setUp(self):
        super().setUp()
        self.page = self.put("Articles/rev_1.html", sample_page(1))
        self.put("Articles/rev_2.html", sample_page(2))

    def test_new_pages_announced_once_with_link_no_update(self):
        self.run_gate()
        self.assertEqual(len(self.sent), 2)
        self.assertTrue(all("Новый материал" in t and "/news_letter/Articles/rev_" in t for t in self.sent))
        self.run_gate()
        self.assertEqual(len(self.sent), 2)  # repeat run: no duplicates

    def test_text_change_gives_one_update_post(self):
        self.run_gate()
        self.sent.clear()
        self.page.write_text(sample_page(1).replace("Второй абзац.", "Второй абзац. Добавлено."), encoding="utf-8")
        self.run_gate()
        self.assertEqual(len(self.sent), 1)
        self.assertIn("Обновлено", self.sent[0])
        self.assertIn("Articles/rev_1.html", self.sent[0])
        self.run_gate()
        self.run_gate()
        self.assertEqual(len(self.sent), 1)  # restart: no repeat
        rec = self.state()["Articles/rev_1.html"]
        self.assertNotIn("update_pending_sha", rec)
        self.assertTrue(rec["updated_label"])

    def test_two_edits_before_a_run_give_one_post(self):
        self.run_gate()
        self.sent.clear()
        self.page.write_text(sample_page(1).replace("Второй абзац.", "А"), encoding="utf-8")
        self.page.write_text(sample_page(1).replace("Второй абзац.", "Б"), encoding="utf-8")
        self.run_gate()
        self.assertEqual(len(self.sent), 1)

    def test_technical_change_rebuilds_pdf_but_no_post(self):
        self.run_gate()
        self.sent.clear()
        built = []
        orig = self.pub.build_pdfs

        def spy():
            result = orig()
            built.extend(result)
            return result

        with patch.object(self.pub, "build_pdfs", spy):
            self.page.write_text(sample_page(1).replace("114715666", "1").replace("var a=1;", "var a=3;"), encoding="utf-8")
            self.run_gate()
        # 04.12.2026 (t225u): Metrika/script changes do not touch the PDF source:
        # the new hash is accepted, the old PDF is kept, nothing is posted.
        self.assertEqual(built, [])
        self.assertEqual(self.sent, [])
        record = self.state()["Articles/rev_1.html"]
        self.assertEqual(record["html_sha256"], self.pub.html_sha256(self.page))

    def test_markup_change_without_text_rebuilds_pdf_but_no_post(self):
        self.run_gate()
        self.sent.clear()
        built = []
        orig = self.pub.build_pdfs

        def spy():
            result = orig()
            built.extend(result)
            return result

        with patch.object(self.pub, "build_pdfs", spy):
            self.page.write_text(sample_page(1).replace("<p>Второй абзац.</p>", '<p class="lead">Второй абзац.</p>'), encoding="utf-8")
            self.run_gate()
        self.assertEqual(built, ["Articles/rev_1.html"])  # what the PDF shows may differ: rebuild
        self.assertEqual(self.sent, [])

    def test_failed_send_is_retried_without_duplicates(self):
        self.run_gate()
        self.sent.clear()
        self.page.write_text(sample_page(1).replace("Второй абзац.", "Новое"), encoding="utf-8")
        self.fail_send = True
        self.run_gate()
        self.assertEqual(self.sent, [])
        self.assertIn("update_pending_sha", self.state()["Articles/rev_1.html"])
        self.fail_send = False
        self.run_gate()
        self.run_gate()
        self.assertEqual(len(self.sent), 1)

    def test_update_waits_for_the_new_pdf(self):
        self.run_gate()
        self.sent.clear()
        self.page.write_text(sample_page(1).replace("Второй абзац.", "Новое"), encoding="utf-8")
        with patch.object(self.pub, "build_pdfs", lambda: []):  # PDF build did not happen
            self.run_gate()
        self.assertEqual(self.sent, [])
        self.run_gate()  # real build now
        self.assertEqual(len(self.sent), 1)

    def test_mass_change_is_silent_and_owner_is_told(self):
        for n in range(3, 10):
            self.put(f"Articles/rev_{n}.html", sample_page(n))
        self.run_gate()
        self.sent.clear()
        told = []
        with patch.object(self.pub, "notify_owner", lambda tok, text: told.append(text)):
            for path in (self.root / "Articles").glob("rev_*.html"):
                path.write_text(path.read_text(encoding="utf-8").replace("Первый абзац", "Первый абзац!"), encoding="utf-8")
            self.run_gate()
        self.assertEqual(self.sent, [])
        self.assertEqual(len(told), 1)
        self.assertIn("9 страниц", told[0])
        self.run_gate()
        self.assertEqual(self.sent, [])

    def test_index_never_announced(self):
        self.put("COMPANIES/index.html", sample_page(50))
        self.put("VVT/index.html", sample_page(53))
        self.put("VTS/index.html", sample_page(54))
        self.run_gate()
        self.assertFalse(any("index.html" in t for t in self.sent))
        self.sent.clear()
        for rel in ("COMPANIES/index.html", "VVT/index.html", "VTS/index.html"):
            path = self.root / rel
            path.write_text(path.read_text(encoding="utf-8").replace("Второй абзац.", "Другое"), encoding="utf-8")
        self.run_gate()
        self.assertEqual(self.sent, [])

    def test_existing_catalogs_seeded_not_announced_as_new(self):
        # Pages already on disk at first run of the new version: baseline, not «new».
        self.put("COMPANIES/ASELSAN.html", sample_page(51))
        self.put("COMPANIES/index.html", sample_page(50))
        self.put("VVT/ADVENT.html", sample_page(52))
        self.put("VVT/index.html", sample_page(53))
        self.put("VTS/INDONESIA.html", sample_page(55))
        self.run_gate()
        # Articles/rev_1 and rev_2 (from setUp) are new news pages → announced.
        # Catalog pages that already existed are seeded silently.
        self.assertEqual(len(self.sent), 2)
        self.assertTrue(all("Новости ВПК Турции" in t for t in self.sent))
        self.assertFalse(any("VVT/" in t or "VTS/" in t or "COMPANIES/" in t for t in self.sent))
        st = json.loads((self.root / "_private" / "catalog.json").read_text(encoding="utf-8"))
        self.assertTrue(st["announce_baseline"])
        for rel in ("COMPANIES/ASELSAN.html", "VVT/ADVENT.html", "VTS/INDONESIA.html"):
            self.assertTrue(st["files"][rel]["telegram_posted"])
            self.assertIn("content_sha", st["files"][rel])
        self.assertNotIn("COMPANIES/index.html", st["files"])
        self.run_gate()
        self.assertEqual(len(self.sent), 2)  # no duplicates, no late catalog «new»

    def test_new_and_updated_catalogs_after_baseline(self):
        self.put("COMPANIES/ASELSAN.html", sample_page(51))
        self.put("VVT/ADVENT.html", sample_page(52))
        self.put("VTS/INDONESIA.html", sample_page(55))
        self.run_gate()  # seed existing catalogs
        self.sent.clear()
        self.put("COMPANIES/BAYKAR.html", sample_page(60))
        self.put("VVT/KARAOK.html", sample_page(61))
        self.put("VTS/PAKISTAN.html", sample_page(62))
        self.put("VVT/index.html", sample_page(99))
        self.run_gate()
        self.assertEqual(len(self.sent), 3)
        joined = "\n".join(self.sent)
        self.assertIn("Новый материал", joined)
        self.assertIn("Компании ВПК Турции", joined)
        self.assertIn("Каталог ВВТ", joined)
        self.assertIn("ВТС Турции", joined)
        self.assertIn("COMPANIES/BAYKAR.html", joined)
        self.assertIn("VVT/KARAOK.html", joined)
        self.assertIn("VTS/PAKISTAN.html", joined)
        self.assertNotIn("index.html", joined)
        self.sent.clear()
        for rel in ("COMPANIES/ASELSAN.html", "VVT/ADVENT.html", "VTS/INDONESIA.html", "VVT/index.html"):
            path = self.root / rel
            path.write_text(path.read_text(encoding="utf-8").replace("Второй абзац.", "Другое"), encoding="utf-8")
        self.run_gate()
        self.assertEqual(len(self.sent), 3)
        self.assertTrue(all("Обновлено" in t for t in self.sent))
        joined = "\n".join(self.sent)
        self.assertIn("COMPANIES/ASELSAN.html", joined)
        self.assertIn("VVT/ADVENT.html", joined)
        self.assertIn("VTS/INDONESIA.html", joined)
        self.assertNotIn("index.html", joined)
        self.run_gate()
        self.assertEqual(len(self.sent), 3)

    def test_old_pdf_of_an_index_is_not_announced(self):
        pdf = self.root / "_private" / "pdf" / "COMPANIES" / "index.pdf"
        pdf.parent.mkdir(parents=True)
        pdf.write_bytes(b"%PDF" + b"x" * 3000)
        self.put("COMPANIES/index.html", sample_page(60))
        self.run_gate()
        self.assertFalse([t for t in self.sent if "COMPANIES/index.html" in t])

    def test_seed_on_first_run_of_new_version(self):
        # state written by the OLD version: posted, hash stored, no content_sha
        self.run_gate()
        files = self.state()
        for rec in files.values():
            rec.pop("content_sha", None)
        (self.root / "_private" / "catalog.json").write_text(json.dumps({"files": files}), encoding="utf-8")
        self.sent.clear()
        # pages changed meanwhile: must NOT produce a flood
        for path in (self.root / "Articles").glob("rev_*.html"):
            path.write_text(path.read_text(encoding="utf-8").replace("Второй абзац.", "Правка"), encoding="utf-8")
        self.run_gate()
        self.assertEqual(self.sent, [])
        self.assertTrue(all("content_sha" in r for r in self.state().values()))
        # from now on updates work
        self.page.write_text(self.page.read_text(encoding="utf-8").replace("Правка", "Ещё правка"), encoding="utf-8")
        self.run_gate()
        self.assertEqual(len(self.sent), 1)

    def test_dry_run_writes_nothing(self):
        self.run_gate()
        before = (self.root / "_private" / "catalog.json").read_text(encoding="utf-8")
        self.page.write_text(sample_page(1).replace("Второй абзац.", "Новое"), encoding="utf-8")
        self.pub.dry_run()
        self.assertEqual(before, (self.root / "_private" / "catalog.json").read_text(encoding="utf-8"))


LAYOUT = """<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Тест {n} — DPGL NEWS</title>
<!--dpgl-layout:v1 kind=vts-->
<link rel="stylesheet" href="../../assets/vts.css?v=1" data-dpgl="css">
<link rel="stylesheet" href="../../assets/site.css?v=1" data-dpgl="css">
<link rel="stylesheet" href="../../assets/protect.css?v=1" data-dpgl="live">
<script src="../../assets/protect.js?v=1" data-dpgl="live"></script>
<script src="../../assets/site.js?v=1" defer data-dpgl="live"></script>
<!--/dpgl-layout-->
<!-- Yandex.Metrika counter --><script>ym(114715666,"init",{{}})</script><!-- /Yandex.Metrika counter -->
</head>
<body><!--dpgl:header--><header><h1>Обзор {n}</h1><p>3 декабря 2026</p></header><!--/dpgl:header-->
<main><p>Первый абзац обзора.</p><p>Второй абзац.</p></main>
<!--dpgl:pdf--><p id="dpgl-pdf-link"><a href="https://t.me/dpgl77_bot?start=nl_abc" target="_blank" rel="noopener noreferrer">Скачать PDF</a></p><!--/dpgl:pdf-->
</body></html>"""


class LayoutTests(Base):
    """Block layout (04.12.2026, t225u): migration keeps PDFs, posts nothing; CSS is inlined into PDFs."""

    def setUp(self):
        super().setUp()
        self.assets = self.tmp / "assets"
        self.assets.mkdir()
        for name, body in (("vts.css", ".vts{color:red}"), ("site.css", ".site{color:blue}"),
                           ("protect.css", "body{user-select:none}"), ("protect.js", "1"), ("site.js", "2")):
            (self.assets / name).write_text(body, encoding="utf-8")
        self.pages = [f"Articles/rev_{n}.html" for n in range(1, 8)]
        for n, rel in enumerate(self.pages, 1):
            self.put(rel, sample_page(n))
        self.run_gate()
        self.sent.clear()
        self.built = []
        orig = self.pub.build_pdfs

        def spy():
            result = orig()
            self.built.extend(result)
            return result

        self.spy = spy

    def migrate_all(self):
        for n, rel in enumerate(self.pages, 1):
            self.put(rel, LAYOUT.format(n=n))

    def test_fingerprint_ignores_layout(self):
        self.assertEqual(self.reg.pdf_source_fingerprint(sample_page(1)), self.reg.pdf_source_fingerprint(LAYOUT.format(n=1)))
        self.assertEqual(self.reg.content_fingerprint(sample_page(1)), self.reg.content_fingerprint(LAYOUT.format(n=1)))
        self.assertNotEqual(self.reg.pdf_source_fingerprint(sample_page(1)), self.reg.pdf_source_fingerprint(sample_page(2)))

    def test_seeded_silently_on_first_run(self):
        for rel in self.pages:
            self.assertTrue(self.state()[rel].get("pdf_source_sha"))

    def test_migration_keeps_pdfs_and_posts_nothing(self):
        pdfs = {rel: (self.pub.PDF_ROOT / rel).with_suffix(".pdf").stat().st_mtime_ns for rel in self.pages}
        self.migrate_all()
        with patch.object(self.pub, "build_pdfs", self.spy):
            out = self.run_gate()
        self.assertEqual(self.built, [])
        self.assertEqual(self.sent, [])  # no posts and no mass-update notice: visible text is the same
        for rel in self.pages:
            record = self.state()[rel]
            self.assertEqual(record["html_sha256"], self.pub.html_sha256(self.root / rel))
            self.assertNotIn("update_pending_sha", record)
            self.assertEqual((self.pub.PDF_ROOT / rel).with_suffix(".pdf").stat().st_mtime_ns, pdfs[rel])

    def test_migration_without_stored_fingerprint_rebuilds_safely(self):
        # old catalog.json (no pdf_source_sha) and no git history: falls back to a normal rebuild
        state = self.reg.load_state()
        for rel in self.pages:
            state["files"][rel].pop("pdf_source_sha", None)
        self.reg.save_state(state)
        self.migrate_all()
        with patch.object(self.pub, "build_pdfs", self.spy):
            self.run_gate()
        self.assertEqual(len(self.built), len(self.pages))
        self.assertEqual(self.sent, [])

    def test_content_change_after_migration_rebuilds_and_posts(self):
        self.migrate_all()
        self.run_gate()
        self.sent.clear()
        self.put(self.pages[0], LAYOUT.format(n=1).replace("Второй абзац.", "Новый текст."))
        with patch.object(self.pub, "build_pdfs", self.spy):
            self.run_gate()
        self.assertEqual(self.built, [self.pages[0]])
        self.run_gate()
        self.assertEqual(len(self.sent), 1)

    def test_salt_bump_rebuilds(self):
        with patch.object(self.pub, "PDF_BUILD_SALT", b"pdf-v6-test"):
            with patch.object(self.pub, "build_pdfs", self.spy):
                self.run_gate()
        self.assertEqual(sorted(self.built), sorted(self.pages)[: self.pub.MAX_PDF_PER_RUN])

    def test_printable_html_inlines_css_and_drops_live(self):
        page = self.root / "VTS" / "X.html"
        self.put("VTS/X.html", LAYOUT.format(n=1))
        out = self.pub.printable_html(page.read_text(encoding="utf-8"), page)
        self.assertIn(".vts{color:red}", out)
        self.assertIn(".site{color:blue}", out)
        self.assertNotIn("data-dpgl", out)
        self.assertNotIn("user-select:none", out)
        self.assertNotIn("site.js", out)

    def test_printable_html_legacy_page_unchanged(self):
        raw = sample_page(1)
        self.assertEqual(self.pub.printable_html(raw, None), self.pub.printable_html(raw))
        self.assertNotIn("<link", self.pub.printable_html(raw))

    def test_missing_css_skips_build(self):
        (self.assets / "site.css").unlink()
        self.put("VTS/X.html", LAYOUT.format(n=1))
        with self.assertRaises(FileNotFoundError):
            self.pub.printable_html(LAYOUT.format(n=1), self.root / "VTS" / "X.html")

    def test_dry_run_reports_layout_only(self):
        self.migrate_all()
        before = (self.pub.PRIVATE / "catalog.json").read_bytes()
        from io import StringIO
        buf = StringIO()
        with patch("sys.stdout", buf):
            self.pub.dry_run()
        self.assertIn("layout only: Articles/rev_1.html", buf.getvalue())
        self.assertEqual((self.pub.PRIVATE / "catalog.json").read_bytes(), before)


class RealPagesTests(Base):
    """Same checks on real site pages when they are available."""

    def setUp(self):
        super().setUp()
        site = Path(os.environ.get("GATE_TEST_SITE", HERE))  # a folder that has Articles/, COMPANIES/, VVT/
        wanted = [
            site / "Articles" / "VPK_Turcii_novosti_2026-12-03.html",
            site / "COMPANIES" / "ASELSAN.html",
            site / "VVT" / "ADVENT.html",
            site / "VTS" / "INDONESIA.html",
        ]
        self.real = [p for p in wanted if p.is_file()]
        if len(self.real) < 3:
            self.skipTest("real pages not found next to the scripts")
        for p in self.real:
            self.put(f"{p.parent.name}/{p.name}", p.read_text(encoding="utf-8"))

    def _change_text(self, rel, suffix=" Добавлено новое предложение."):
        path = self.root / rel
        raw = path.read_text(encoding="utf-8")
        m = re.search(r"<p>([^<]{40,})</p>", raw)
        self.assertTrue(m, rel)
        path.write_text(raw.replace(m.group(1), m.group(1) + suffix, 1), encoding="utf-8")

    def test_real_pages(self):
        self.run_gate()
        # Catalog pages already on disk are seeded; only the news review is «new».
        news = [t for t in self.sent if "VPK_Turcii_novosti_2026-12-03.html" in t]
        self.assertEqual(len(news), 1)
        self.assertIn("Новости ВПК Турции", news[0])
        self.assertFalse(any("COMPANIES/" in t or "VVT/" in t or "VTS/" in t for t in self.sent))
        self.sent.clear()
        # technical-only on the review: no post
        target = self.root / "Articles/VPK_Turcii_novosti_2026-12-03.html"
        raw = target.read_text(encoding="utf-8")
        tech = raw.replace("114715666", "100000001")
        tech = re.sub(r'(<script id="protect-js">)', r"\1/*x*/", tech)
        target.write_text(tech, encoding="utf-8")
        self.run_gate()
        self.assertEqual(self.sent, [])
        # real text change on the review, a company page and a VVT page
        target.write_text(tech.replace(
            re.search(r"<p>([^<]{40,})</p>", raw).group(1),
            re.search(r"<p>([^<]{40,})</p>", raw).group(1) + " Добавлено новое предложение.",
            1,
        ), encoding="utf-8")
        self._change_text("COMPANIES/ASELSAN.html")
        self._change_text("VVT/ADVENT.html")
        self.run_gate()
        self.assertEqual(len(self.sent), 3)
        by = "\n---\n".join(self.sent)
        print("\nREAL UPDATE POSTS:\n" + by)
        self.assertTrue(any("Новости ВПК Турции" in t and "Обновлено" in t for t in self.sent))
        self.assertTrue(any("Компании ВПК Турции" in t and "COMPANIES/ASELSAN.html" in t for t in self.sent))
        self.assertTrue(any("Каталог ВВТ" in t and "VVT/ADVENT.html" in t for t in self.sent))
        self.run_gate()
        self.assertEqual(len(self.sent), 3)
        # A catalog page that appears after the baseline is announced as new.
        self.sent.clear()
        extra = Path(os.environ.get("GATE_TEST_SITE", HERE)) / "VVT" / "KARAOK.html"
        if extra.is_file():
            self.put("VVT/KARAOK.html", extra.read_text(encoding="utf-8"))
            self.run_gate()
            self.assertEqual(len(self.sent), 1)
            self.assertIn("Новый материал", self.sent[0])
            self.assertIn("Каталог ВВТ", self.sent[0])
            self.assertIn("VVT/KARAOK.html", self.sent[0])
            print("\nREAL NEW VVT POST:\n" + self.sent[0])


class CaptionTests(unittest.TestCase):
    def test_pdf_caption(self):
        sys.path.insert(0, str(HERE))
        import telegram_gate as gate
        text = gate.pdf_caption({"title": "A & B", "date_label": "3 декабря 2026",
                                 "relpath": "Articles/x.html", "updated_label": "4 декабря 2026"})
        self.assertIn("A &amp; B", text)
        self.assertIn("Обновлено: 4 декабря 2026", text)
        self.assertIn('href="https://dpgl77.github.io/dpgl_news/news_letter/Articles/x.html"', text)
        plain = gate.pdf_caption({"title": "T", "date_label": "d"})
        self.assertNotIn("Страница", plain)


if __name__ == "__main__":
    unittest.main()
