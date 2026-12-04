# -*- coding: utf-8 -*-
"""Register newsletter PDFs for DPGL_News_Newsletter_Gate.

Does not modify HTML. catalog.json stays in news_letter/_private.
A record with telegram_posted false is waiting for a channel link.

04.12.2026 (t220u / t221u): the channel post of a NEW page carries a link to
the HTML page on the site, and a page that was already announced and whose
TEXT changed gets a separate «Обновлено» post (page + PDF updated). Text
changes are detected by content_fingerprint() (visible text only; Metrika,
the protect script, the «Скачать PDF» block, styles and attributes are
ignored). Announced sections: news folders, VVT, VTS, COMPANIES. index.html
is never announced. On the first run of this version, every already existing
VVT / VTS / COMPANIES page is silently baselined (not posted as «new»).
New keys per record in catalog.json (old files without them stay valid):
  content_sha          fingerprint of the page text at the last announcement/seed
  update_pending_sha   fingerprint waiting for an «Обновлено» post
  updated_at/_label    when the last «Обновлено» post went out
State-level flag announce_baseline (with announce_baseline_at) marks that
the first-run seed of catalog sections has already been done.
"""
import argparse
import hashlib
import html
import json
import re
import sys
import urllib.parse
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PRIVATE = ROOT / "_private"
PDF_ROOT = PRIVATE / "pdf"
STATE_PATH = PRIVATE / "catalog.json"
MONTHS = {
    "января": 1,
    "февраля": 2,
    "марта": 3,
    "апреля": 4,
    "мая": 5,
    "июня": 6,
    "июля": 7,
    "августа": 8,
    "сентября": 9,
    "октября": 10,
    "ноября": 11,
    "декабря": 12,
}
MONTH_NAME = {value: name for name, value in MONTHS.items()}
SITE_URL = "https://dpgl77.github.io/dpgl_news/"
BOT_LINK = "https://t.me/dpgl77_bot?start=nl_{token}"
# Section indexes are never announced (new or updated).
# These folders are announced (new + updated) just like news reviews; the
# first run silently baselines every page already on disk (see seed_announce_baseline).
CATALOG_FOLDERS = ("VVT", "VTS", "COMPANIES")
DEFAULT_SECTION_LABEL = "Новости ВПК Турции"
SECTION_LABELS = {
    "VVT": "Каталог ВВТ",
    "VTS": "ВТС Турции",
    "COMPANIES": "Компании ВПК Турции",
}
# catalog.json flag: existing VVT/VTS/COMPANIES pages were accepted as a baseline.
BASELINE_FLAG = "announce_baseline"


def token_for(relative):
    return hashlib.sha256(relative.encode("utf-8")).hexdigest()[:20]


def load_state():
    if not STATE_PATH.exists():
        return {"files": {}}
    return json.loads(STATE_PATH.read_text(encoding="utf-8"))


def save_state(state):
    PRIVATE.mkdir(parents=True, exist_ok=True)
    STATE_PATH.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def header_text(raw):
    match = re.search(r"<header>.*?</header>", raw, re.S)
    chunk = match.group(0) if match else raw[:20000]
    chunk = re.sub(r'src="data:image[^"]*"', 'src=""', chunk)
    text = re.sub(r"<[^>]+>", " ", chunk)
    return re.sub(r"\s+", " ", text).strip()


def parse_date(raw, path):
    text = header_text(raw)
    match = re.search(
        r"(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)\s+(\d{4})",
        text,
        re.I,
    )
    if match:
        day = int(match.group(1))
        month = MONTHS[match.group(2).lower()]
        year = int(match.group(3))
        stamp = datetime(year, month, day)
        return stamp.strftime("%Y-%m-%d"), f"{day} {MONTH_NAME[month]} {year}"
    named = re.search(r"(20\d{2})-(\d{2})-(\d{2})", path.name)
    if named:
        stamp = datetime(int(named.group(1)), int(named.group(2)), int(named.group(3)))
        return stamp.strftime("%Y-%m-%d"), f"{stamp.day} {MONTH_NAME[stamp.month]} {stamp.year}"
    stamp = datetime.fromtimestamp(path.stat().st_mtime)
    return stamp.strftime("%Y-%m-%d"), f"{stamp.day} {MONTH_NAME[stamp.month]} {stamp.year}"


def parse_title(raw, path):
    match = re.search(r"<title>(.*?)</title>", raw, re.S)
    if not match:
        return path.stem
    return html.unescape(re.sub(r"\s+", " ", match.group(1))).strip()


def page_url(relative):
    """Public URL of a page. relative is the path under news_letter/ ("/" separators)."""
    quoted = "/".join(urllib.parse.quote(part) for part in relative.split("/"))
    return f"{SITE_URL}news_letter/{quoted}"


def is_index(relative):
    return Path(str(relative).replace("\\", "/")).name.lower() == "index.html"


def section_name(relative):
    """First path component under news_letter/ (Articles, VVT, …)."""
    if not relative:
        return ""
    parts = Path(str(relative).replace("\\", "/")).parts
    return parts[0] if parts else ""


def is_catalog_section(relative):
    return section_name(relative) in CATALOG_FOLDERS


def section_label(relative=None):
    """Label used in the channel post («Новости ВПК Турции», «Каталог ВВТ», …)."""
    return SECTION_LABELS.get(section_name(relative), DEFAULT_SECTION_LABEL)


def _link(url, label):
    return f'<a href="{html.escape(url, quote=True)}">{label}</a>'


def message_text(title, date_label, token, relative=None):
    """Channel post for a NEW page. With relative the post links to the HTML page."""
    link = BOT_LINK.format(token=token)
    page = ""
    if relative:
        page = "\U0001F310 " + _link(page_url(relative), "Страница на сайте") + "\n"
    return (
        f"\U0001F195 <b>Новый материал · {html.escape(section_label(relative))}</b>\n"
        f"<b>{html.escape(title)}</b>\n"
        f"{html.escape(date_label)}\n\n"
        f"{page}"
        "\U0001F4C4 PDF получает только подписчик канала. Откройте ссылку и нажмите Start: "
        "бот проверит подписку и пришлёт файл.\n"
        + _link(link, "Скачать PDF")
    )


def update_message_text(title, updated_label, token, relative):
    """Channel post when an already announced page changed (page and PDF updated)."""
    link = BOT_LINK.format(token=token)
    return (
        f"\U0001F504 <b>Обновлено · {html.escape(section_label(relative))}</b>\n"
        f"<b>{html.escape(title)}</b>\n"
        f"Обновлено: {html.escape(updated_label)}\n\n"
        "\U0001F310 " + _link(page_url(relative), "Страница") + " и \U0001F4C4 файл PDF обновлены.\n"
        "Скачать актуальный PDF (для подписчиков канала): " + _link(link, "Скачать PDF")
    )


def today_label(now=None):
    now = now or datetime.now()
    return f"{now.day} {MONTH_NAME[now.month]} {now.year}"


# ---------------------------------------------------------------- content fingerprint
_DROP_BLOCKS = (
    re.compile(r"<!--.*?-->", re.S),
    re.compile(r"<script\b.*?</script>", re.S | re.I),
    re.compile(r"<style\b.*?</style>", re.S | re.I),
    re.compile(r"<noscript\b.*?</noscript>", re.S | re.I),
    re.compile(r"<svg\b.*?</svg>", re.S | re.I),
    re.compile(r'<p id="dpgl-pdf-link"[^>]*>.*?</p>', re.S),
    re.compile(r'<div id="dpgl-guard">.*?</div>', re.S),
    re.compile(r'<div id="dpgl-print-only">.*?</div>', re.S),
)


def content_text(raw):
    """Visible text of a page: tags, scripts, styles, comments and the PDF link block removed."""
    title = re.search(r"<title>(.*?)</title>", raw, re.S | re.I)
    head_title = title.group(1) if title else ""
    body = re.search(r"<body\b[^>]*>(.*)</body>", raw, re.S | re.I)
    chunk = body.group(1) if body else raw
    for pattern in _DROP_BLOCKS:
        chunk = pattern.sub(" ", chunk)
    chunk = re.sub(r"<[^>]+>", " ", chunk)
    text = html.unescape(head_title + " " + chunk)
    text = text.replace("\xa0", " ")
    return re.sub(r"\s+", " ", text).strip()


def content_fingerprint(raw):
    return hashlib.sha256(content_text(raw).encode("utf-8")).hexdigest()


# ---------------------------------------------------------------- PDF source fingerprint
# 04.12.2026 (t225u): block layout. Shared CSS/JS moved to /assets, the header and the PDF
# block got <!--dpgl:…--> markers. Such a migration changes the bytes of every page but not
# what the PDF shows, so the PDF is NOT rebuilt: the Gate accepts the new byte hash silently
# when this fingerprint is unchanged, and rebuilds only when the page source itself changed.
# The fingerprint keeps the body markup (text, tables, images, links) and the <title>; it
# drops comments, <script>, <style>, <noscript>, <link>, the «Скачать PDF» block and the guard
# blocks, and normalises whitespace. CSS-only edits therefore never rebuild a PDF; to force a
# rebuild of every PDF change PDF_BUILD_SALT in publish_catalog.py (it is part of the hash).
_PDF_DROP_BLOCKS = (
    re.compile(r"<!--.*?-->", re.S),
    re.compile(r"<script\b.*?</script>", re.S | re.I),
    re.compile(r"<style\b.*?</style>", re.S | re.I),
    re.compile(r"<noscript\b.*?</noscript>", re.S | re.I),
    re.compile(r"<link\b[^>]*>", re.I),
    re.compile(r'<p id="dpgl-pdf-link"[^>]*>.*?</p>', re.S),
    re.compile(r'<div id="dpgl-guard">.*?</div>', re.S),
    re.compile(r'<div id="dpgl-print-only">.*?</div>', re.S),
)


def pdf_source_text(raw):
    """What the PDF is made of: <title> + body markup without presentation-only parts."""
    title = re.search(r"<title>(.*?)</title>", raw, re.S | re.I)
    body = re.search(r"<body\b[^>]*>(.*)</body>", raw, re.S | re.I)
    chunk = body.group(1) if body else raw
    for pattern in _PDF_DROP_BLOCKS:
        chunk = pattern.sub(" ", chunk)
    chunk = re.sub(r"\s+", " ", chunk)
    chunk = re.sub(r">\s+<", "><", chunk).strip()
    return (title.group(1).strip() if title else "") + "\n" + chunk


def pdf_source_fingerprint(raw, salt=b""):
    if isinstance(raw, bytes):
        raw = raw.decode("utf-8", "replace")
    return hashlib.sha256(salt + pdf_source_text(raw).encode("utf-8")).hexdigest()


def pairs():
    found = []
    if not PDF_ROOT.exists():
        return found
    for pdf in sorted(PDF_ROOT.rglob("*.pdf")):
        relative_pdf = pdf.relative_to(PDF_ROOT).as_posix()
        html_path = ROOT / Path(relative_pdf).with_suffix(".html")
        if not html_path.is_file():
            continue
        relative = html_path.relative_to(ROOT).as_posix()
        found.append((relative, html_path, pdf))
    return found


def register(initial_posted, announce_catalogs=True):
    state = load_state()
    files = state.setdefault("files", {})
    pending = []
    for relative, html_path, pdf in pairs():
        raw = html_path.read_text(encoding="utf-8")
        iso, label = parse_date(raw, html_path)
        title = parse_title(raw, html_path)
        record = files.get(relative, {})
        posted = bool(record.get("telegram_posted")) or initial_posted
        # Section indexes (index.html) are never announced. When catalog
        # announcements are off, VVT / VTS / COMPANIES stay marked as posted.
        if is_index(relative) or (is_catalog_section(relative) and not announce_catalogs):
            posted = True
        record.update({
            "title": title,
            "date": iso,
            "date_label": label,
            "folder": html_path.parent.name,
            "token": token_for(relative),
            "pdf": str(pdf),
            "telegram_posted": posted,
        })
        # Baseline for update detection (seeded silently, never announced).
        if "content_sha" not in record:
            record["content_sha"] = content_fingerprint(raw)
        files[relative] = record
        if not posted:
            pending.append({
                "token": record["token"],
                "relative": relative,
                "text": message_text(title, label, record["token"], relative),
            })
    save_state(state)
    for item in pending:
        print(json.dumps(item, ensure_ascii=False), flush=True)
    print(f"pending: {len(pending)}", file=sys.stderr, flush=True)
    return pending


def seed_announce_baseline(sources, save=True, now=None):
    """First run after catalog sections started being announced.

    Every VVT / VTS / COMPANIES page already on disk is marked telegram_posted
    and given a content_sha of its current text. Nothing is sent to the channel.
    Pages that appear after this flag is set are announced as new.

    sources: iterable of (relative, Path). Returns
      {"seeded": [...], "already": bool}. Nothing is written when save is False.
    """
    state = load_state()
    if state.get(BASELINE_FLAG):
        return {"seeded": [], "already": True}
    files = state.setdefault("files", {})
    seeded = []
    now = now or datetime.now()
    for relative, path in sources:
        if is_index(relative) or not is_catalog_section(relative):
            continue
        try:
            raw = path.read_text(encoding="utf-8")
        except OSError:
            continue
        record = files.get(relative, {})
        record["content_sha"] = content_fingerprint(raw)
        record["telegram_posted"] = True
        record.pop("update_pending_sha", None)
        record["folder"] = section_name(relative)
        record["token"] = record.get("token") or token_for(relative)
        try:
            record["title"] = parse_title(raw, path)
            iso, label = parse_date(raw, path)
            record["date"] = iso
            record["date_label"] = label
        except Exception:
            record.setdefault("title", Path(relative).stem)
        files[relative] = record
        seeded.append(relative)
    state[BASELINE_FLAG] = True
    state["announce_baseline_at"] = now.strftime("%Y-%m-%d %H:%M")
    if save:
        save_state(state)
    return {"seeded": seeded, "already": False}


def announceable_update(relative, record, announce_catalogs=True):
    """True when an «Обновлено» post is allowed for this page at all."""
    if is_index(relative):
        return False
    folder = record.get("folder") or section_name(relative)
    if folder in CATALOG_FOLDERS and not announce_catalogs:
        return False
    return bool(record.get("telegram_posted"))


def detect_updates(sources, mass_limit=5, announce_catalogs=True, save=True):
    """Compare every page text with the stored baseline.

    sources: iterable of (relative, Path). Returns a dict:
      seeded     pages given a baseline silently (old state, or never announced)
      flagged    pages marked update_pending (will get an «Обновлено» post once the PDF is rebuilt)
      cleared    pages whose pending update disappeared (text back to the baseline)
      mass       True when more than mass_limit pages changed at once; then nothing is
                 announced and every changed page is re-baselined silently (a site-wide
                 template edit must not flood the channel).
    Nothing is written when save is False.
    """
    state = load_state()
    files = state.setdefault("files", {})
    result = {"seeded": [], "flagged": [], "cleared": [], "mass": False, "mass_pages": []}
    changed = []
    for relative, path in sources:
        record = files.get(relative)
        if record is None:
            continue  # a page without a record is registered (and seeded) by register()
        try:
            fp = content_fingerprint(path.read_text(encoding="utf-8"))
        except OSError:
            continue
        base = record.get("content_sha")
        if base is None:
            record["content_sha"] = fp
            result["seeded"].append(relative)
            continue
        if fp == base:
            if record.pop("update_pending_sha", None):
                result["cleared"].append(relative)
            continue
        if not announceable_update(relative, record, announce_catalogs):
            record["content_sha"] = fp
            record.pop("update_pending_sha", None)
            result["seeded"].append(relative)
            continue
        if record.get("update_pending_sha") != fp:
            changed.append((relative, record, fp))
        # else: the same change is already waiting for its post
    if len(changed) > mass_limit:
        result["mass"] = True
        for relative, record, fp in changed:
            record["content_sha"] = fp
            record.pop("update_pending_sha", None)
            result["mass_pages"].append(relative)
    else:
        for relative, record, fp in changed:
            record["update_pending_sha"] = fp
            result["flagged"].append(relative)
    if save and (result["seeded"] or result["flagged"] or result["cleared"] or result["mass"]):
        save_state(state)
    return result


def pending_updates(ready=None, limit=10, now=None):
    """«Обновлено» posts to send. ready: set of relatives whose PDF is already rebuilt for the
    current HTML (None = no check). At most one post per page and `limit` posts per call."""
    state = load_state()
    items = []
    for relative, record in state.get("files", {}).items():
        sha = record.get("update_pending_sha")
        if not sha or not record.get("telegram_posted") or is_index(relative):
            continue
        if ready is not None and relative not in ready:
            continue
        if not record.get("token"):
            continue
        items.append({
            "token": record["token"],
            "relative": relative,
            "sha": sha,
            "text": update_message_text(record.get("title") or relative, today_label(now),
                                        record["token"], relative),
        })
    items.sort(key=lambda item: item["relative"])
    return items[:limit]


def mark_update_sent(token, sha, now=None):
    state = load_state()
    found = False
    now = now or datetime.now()
    for record in state.get("files", {}).values():
        if record.get("token") == token:
            if record.get("update_pending_sha") == sha:
                record.pop("update_pending_sha", None)
            record["content_sha"] = sha
            record["updated_at"] = now.strftime("%Y-%m-%d %H:%M")
            record["updated_label"] = today_label(now)
            found = True
    if not found:
        raise SystemExit(f"token not found: {token}")
    save_state(state)


def mark_posted(token):
    state = load_state()
    found = False
    for record in state.get("files", {}).values():
        if record.get("token") == token:
            record["telegram_posted"] = True
            found = True
    if not found:
        raise SystemExit(f"token not found: {token}")
    save_state(state)
    print(f"marked: {token}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mark-posted", metavar="TOKEN")
    parser.add_argument("--initial-posted", action="store_true")
    args = parser.parse_args()
    if args.mark_posted:
        mark_posted(args.mark_posted)
        return
    register(args.initial_posted)


if __name__ == "__main__":
    main()
