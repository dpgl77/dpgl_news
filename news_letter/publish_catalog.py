# -*- coding: utf-8 -*-
"""Build newsletter PDFs and announce new reviews (DPGL_News_Newsletter_Gate).

Option A (25.11.2026): the site repo github.com/dpgl77/dpgl_news is maintained
only by the assistant. This script no longer writes, commits or pushes
anything in the repo. On every run it:
  1. syncs the local clone to origin/main (git fetch + git reset --hard);
     uncommitted local edits are saved to _private/backup first;
  2. builds a PDF for every review / VVT / VTS / COMPANIES page that has none, and
     rebuilds it when the page HTML changed (sha256 of the HTML kept in catalog.json);
  3. registers PDFs in _private/catalog.json and posts NEW pages (news, VVT, VTS,
     COMPANIES) to the channel, with a link to the HTML page on the site;
  4. (04.12.2026, t221u) when the TEXT of an already announced page changed, rebuilds
     its PDF and posts one separate «Обновлено» message (page + PDF updated).
     Technical edits (Metrika, protect script, PDF link block, styles, hrefs) do not
     count. Section indexes (index.html) are never announced. On the first run,
     every already existing VVT / VTS / COMPANIES page is silently baselined
     (not posted as «new»). If more than MASS_UPDATE_LIMIT pages change in one
     run (a site-wide template edit) nothing is announced and the owner is told.
The «Скачать PDF» link, page headers, news_letter/index.html and sitemap.xml
are now put by the assistant before publishing.

04.12.2026 (t225u, block layout): pages may link shared CSS from /assets
(<link data-dpgl="css">); printable_html() puts that CSS inline and drops
live-only tags (data-dpgl="live": protect.css/js, site.js). A PDF is rebuilt
only when the page source changed (pdf_source_sha: body markup + title);
byte-only changes (layout migration, styles, Metrika, protect, asset links)
are accepted silently and the existing PDF is kept. Old self-contained pages
work exactly as before.

20.12.2026 (daily digest): new and updated REFERENCE pages (VVT, COMPANIES/VPK, VTS,
COUNTRIES, SECURITY, INTERESTS, PERSONS, any other non-news folder, and «Аналитика»)
are no longer posted one by one. They are buffered in catalog.json -> "digest" and
posted as ONE consolidated message right after the morning news review («Итоги дня»,
data/itogi) of a new day appears on the site; if no review appears, a fallback digest
goes out at 10:00 UTC+3 when something is buffered. Updates of news reviews/bulletins
also go into the digest; NEW news reviews/bulletins keep their immediate post.

Dry run (writes nothing; only `git fetch` updates remote refs):
    python publish_catalog.py --dry-run
"""
import base64
import html
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

import register_pdf

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
PRIVATE = ROOT / "_private"
PDF_ROOT = PRIVATE / "pdf"
BACKUP_ROOT = PRIVATE / "backup"
LOCK_PATH = PRIVATE / "gate.lock"
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
CHROME = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")
CHANNEL = "@dpgl_news"
SKIP_DIRS = {"_private", "__pycache__"}
# VVT (equipment catalog) and VTS (military-technical cooperation by country)
# are catalogs opened from the site root. They stay inside news_letter so the
# published URLs stay valid; they are not news tabs. They are announced in the
# channel (new + updated) like COMPANIES pages; see ANNOUNCE_CATALOG_UPDATES.
CATALOG_SKIP = {"VVT", "VTS"}
# PDFs built per run, so the bot keeps answering every 5 minutes. The first
# run after the update rebuilds all PDFs once (no hash stored yet) over
# several runs; pages whose HTML is newer than their PDF go first.
MAX_PDF_PER_RUN = 12
# 29.12.2026: no per-run limit on updates and no mass-edit threshold. Every changed
# reference page goes into the single daily digest, however many changed in one run.
# New and updated VVT / VTS / COMPANIES pages are announced (index.html never is).
# False turns catalog announcements off and keeps the old silent behaviour.
ANNOUNCE_CATALOG_UPDATES = True
GATE_SCRIPTS = ("publish_catalog.py", "register_pdf.py", "telegram_gate.py", "register_tasks.ps1")


def git(*args, capture=True):
    return subprocess.run(
        ["git", *args], cwd=REPO, capture_output=capture, text=True,
        encoding="utf-8", errors="replace", check=False,
    )


# ---------------------------------------------------------------- repo sync
def sync_repo(dry_run=False):
    """Make the local clone equal to origin/main. Returns True when synced."""
    fetched = git("fetch", "-q", "origin", "main")
    if fetched.returncode != 0:
        print("git: fetch failed, working with the local copy")
        return False
    own = [f"news_letter/{name}" for name in GATE_SCRIPTS]
    if git("diff", "--quiet", "origin/main", "--", *own).returncode != 0:
        # Never let a reset replace the running Gate with another version.
        print("git: Gate scripts here differ from GitHub, sync skipped. "
              "Install the same version in the repo (see README), then it syncs again.")
        return False
    dirty = git("status", "--porcelain", "--untracked-files=no").stdout.strip()
    ahead = git("rev-list", "--count", "origin/main..HEAD").stdout.strip() or "0"
    behind = git("rev-list", "--count", "HEAD..origin/main").stdout.strip() or "0"
    if dry_run:
        print(f"git: behind origin/main {behind}, local commits not on GitHub {ahead}")
        if dirty:
            print("git: local edits that reset would discard (backup is saved first):")
            print(dirty)
        return True
    if dirty or ahead != "0":
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        BACKUP_ROOT.mkdir(parents=True, exist_ok=True)
        if dirty:
            patch = git("diff", "HEAD").stdout
            (BACKUP_ROOT / f"local_edits_{stamp}.patch").write_text(patch, encoding="utf-8")
            print(f"git: local edits saved to _private/backup/local_edits_{stamp}.patch")
        if ahead != "0":
            commits = git("format-patch", "--stdout", "origin/main..HEAD").stdout
            (BACKUP_ROOT / f"local_commits_{stamp}.patch").write_text(commits, encoding="utf-8")
            print(f"git: {ahead} local commit(s) saved to _private/backup/local_commits_{stamp}.patch")
    git("checkout", "-q", "main")
    reset = git("reset", "-q", "--hard", "origin/main")
    if reset.returncode != 0:
        print("git: reset failed")
        return False
    if behind != "0" or ahead != "0" or dirty:
        print(f"git: synced to origin/main (+{behind} from GitHub)")
    return True


def tracked_html():
    """Pages tracked in git. Untracked local files are never turned into PDFs."""
    out = git("ls-files", "-z", "--", "news_letter").stdout
    return {name for name in out.split("\0") if name.endswith(".html")}


# ---------------------------------------------------------------- pages
def content_folders():
    names = [
        path.name
        for path in ROOT.iterdir()
        if path.is_dir() and path.name not in SKIP_DIRS and not path.name.startswith(".")
    ]
    names.sort(key=str.casefold)
    return names


def catalog_folders():
    names = [name for name in content_folders() if name not in CATALOG_SKIP]
    if "Articles" in names:
        names.remove("Articles")
        names.insert(0, "Articles")
    return names


def html_files(folders):
    files = []
    for name in folders:
        files.extend(sorted((ROOT / name).glob("*.html")))
    return files


def review_files():
    return html_files(catalog_folders())


def equipment_files():
    """Equipment reference pages. They are not news tabs. index.html is not a PDF."""
    files = []
    for name in sorted(CATALOG_SKIP):
        folder = ROOT / name
        if not folder.is_dir():
            continue
        files.extend(
            path for path in sorted(folder.glob("*.html"))
            if path.name.lower() != "index.html"
        )
    return files


def pdf_source_files():
    tracked = tracked_html()
    # Section indexes (COMPANIES/index.html, ...) are navigation pages: no PDF, no post.
    files = [
        path for path in review_files() + equipment_files()
        if path.name.lower() != "index.html"
    ]
    if not tracked:
        return files
    return [path for path in files if path.relative_to(REPO).as_posix() in tracked]


# Bump this string to force a rebuild of every stored PDF after a change
# in printable_html that is not visible in the source HTML (28.11.2026:
# also inline the header emblem as a data: URI, because the temp print
# HTML lives under _private/pdf/ and ../../img/ no longer resolves).
PDF_BUILD_SALT = b"pdf-v5-emblem-v3-2026-11-28"


def html_sha256(path):
    return hashlib.sha256(PDF_BUILD_SALT + path.read_bytes()).hexdigest()


def pdf_source_sha(raw):
    """Fingerprint of what the PDF shows (register_pdf.pdf_source_fingerprint, salted)."""
    return register_pdf.pdf_source_fingerprint(raw, PDF_BUILD_SALT)


def fingerprint_from_history(relative, known_sha, limit=30):
    """pdf_source_sha of the committed version whose byte hash is known_sha (or None).

    Used once per page when catalog.json has no pdf_source_sha yet (pages that changed before
    this version of the Gate ever saw them unchanged). CRLF checkouts are tried too."""
    repo_path = f"news_letter/{relative}"
    try:
        log = subprocess.run(["git", "log", "--format=%H", "-n", str(limit), "--", repo_path],
                             cwd=REPO, capture_output=True, text=True, check=False)
    except OSError:
        return None
    if log.returncode != 0 or not isinstance(log.stdout, str):
        return None
    for commit in log.stdout.split():
        blob = subprocess.run(["git", "show", f"{commit}:{repo_path}"], cwd=REPO, capture_output=True, check=False)
        if blob.returncode != 0 or not isinstance(blob.stdout, bytes):
            continue
        data = blob.stdout
        variants = [data]
        if b"\r\n" not in data:
            variants.append(data.replace(b"\n", b"\r\n"))
        for v in variants:
            if hashlib.sha256(PDF_BUILD_SALT + v).hexdigest() == known_sha:
                return pdf_source_sha(v)
    return None


# ---------------------------------------------------------------- PDF
_EMBLEM_SRC_RE = re.compile(
    r'(?P<pre>src\s*=\s*["\'])(?P<path>[^"\']*img/dpgl77-shield(?:-large)?\.png)(?P<post>["\'])',
    re.I,
)
_EMBLEM_LAZY_RE = re.compile(
    r'(<img\b[^>]*\bsrc\s*=\s*["\']data:image/[^"\']+["\'][^>]*)\s+loading\s*=\s*["\']lazy["\']',
    re.I,
)


def emblem_data_uri(filename="dpgl77-shield.png"):
    """data: URI for a repo emblem, or None if the file is missing."""
    name = Path(str(filename).replace("\\", "/")).name
    for path in (
        REPO / "img" / name,
        ROOT.parent / "img" / name,
        ROOT / "img" / name,
    ):
        if path.is_file():
            payload = base64.b64encode(path.read_bytes()).decode("ascii")
            return f"data:image/png;base64,{payload}"
    return None


def inline_site_emblem(raw):
    """Embed the header shield so print-to-PDF does not depend on a relative path.

    build_pdfs() writes a temp *.print.html under news_letter/_private/pdf/<Folder>/,
    so src="../../img/dpgl77-shield.png" (correct on the live page) would resolve
    to news_letter/_private/img/, which does not exist — Chrome then shows a
    broken-image box in the header.
    """
    cache = {}

    def repl(match):
        name = Path(match.group("path").replace("\\", "/")).name
        if name not in cache:
            uri = emblem_data_uri(name)
            if uri is None:
                print(f"pdf: emblem not found ({name}), leaving original src")
                cache[name] = None
            else:
                cache[name] = uri
        uri = cache[name]
        if not uri:
            return match.group(0)
        return f'{match.group("pre")}{uri}{match.group("post")}'

    raw = _EMBLEM_SRC_RE.sub(repl, raw)
    raw = _EMBLEM_LAZY_RE.sub(r"\1", raw)
    return raw


_LAYOUT_CSS_RE = re.compile(r'<link rel="stylesheet" href="([^"]+)" data-dpgl="css">')
_LAYOUT_LIVE_RE = re.compile(
    r'<link rel="stylesheet" href="[^"]+" data-dpgl="live">\s*'
    r'|<script src="[^"]+"(?: defer)? data-dpgl="live"></script>\s*'
)


def layout_asset_path(href, source):
    """File of a /assets stylesheet linked from source (query string ?v=… ignored)."""
    clean = urllib.parse.unquote(href.split("?", 1)[0].split("#", 1)[0])
    candidates = []
    if source is not None:
        candidates.append((Path(source).parent / clean).resolve())
    candidates.append(REPO / "assets" / Path(clean).name)
    for path in candidates:
        if path.is_file():
            return path
    return None


def inline_layout_assets(raw, source=None):
    """Block layout pages (04.12.2026): put /assets CSS inline (the temp print file lives in
    _private/pdf/, where ../../assets/ does not resolve) and drop live-only tags
    (protect.css/js, site.js). Raises FileNotFoundError when a stylesheet is missing,
    so a PDF is never built without its styles. Pages without data-dpgl tags are unchanged."""
    def css(match):
        path = layout_asset_path(match.group(1), source)
        if path is None:
            raise FileNotFoundError(f"layout stylesheet not found: {match.group(1)}")
        return "<style>" + path.read_text(encoding="utf-8") + "</style>"
    raw = _LAYOUT_CSS_RE.sub(css, raw)
    return _LAYOUT_LIVE_RE.sub("", raw)


def printable_html(raw, source=None):
    raw = inline_layout_assets(raw, source)
    raw = inline_site_emblem(raw)
    # Drop the live-site Metrika tag: headless print must not fetch mc.yandex.ru.
    raw = re.sub(
        r"<!-- Yandex\.Metrika counter -->.*?<!-- /Yandex\.Metrika counter -->\s*",
        "",
        raw,
        count=1,
        flags=re.S,
    )
    raw = re.sub(
        r'<style id="dpgl-guard-style">.*?</style>\s*(?:<script(?:\s[^>]*)?>.*?</script>\s*)?',
        "",
        raw,
        count=1,
        flags=re.S,
    )
    raw = re.sub(r'<style id="protect-css">.*?</style>\s*', "", raw, count=1, flags=re.S)
    raw = re.sub(r'<script id="protect-js">.*?</script>\s*', "", raw, count=1, flags=re.S)
    raw = re.sub(r'<div id="dpgl-guard">.*?</div>\s*', "", raw, count=1, flags=re.S)
    raw = re.sub(r'<div id="dpgl-print-only">.*?</div>\s*', "", raw, count=1, flags=re.S)
    # The live HTML keeps the «Скачать PDF» button; it must not appear in the PDF.
    raw = re.sub(r'<style id="dpgl-pdf-link-style">.*?</style>\s*', "", raw, count=1, flags=re.S)
    raw = re.sub(r'<p id="dpgl-pdf-link"[^>]*>.*?</p>\s*', "", raw, count=1, flags=re.S)
    raw = raw.replace(
        "@media print{html,body{display:none!important;visibility:hidden!important}}",
        "",
    )
    extra = (
        "<style>@media print { html, body { display: block !important; visibility: visible !important; } "
        "* { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } "
        "#dpgl-pdf-link { display: none !important; } }"
        "@page { margin-bottom: 16mm; }</style>"
    )
    return raw.replace("</head>", extra + "</head>", 1)


def classify_pdf_sources(save=True):
    """Decide which PDFs to build. Returns {"plan": [(path, relative, reason, sha)], "adopted": [...],
    "seeded": [...]}.

    04.12.2026 (t225u): a page whose bytes changed but whose PDF source fingerprint did not
    (block-layout migration, Metrika, protect, styles, asset links, PDF block markup) is
    «adopted»: the new byte hash is stored and the existing PDF is kept. A page whose bytes
    did not change gets its fingerprint stored silently («seeded»). With save=False nothing
    is written (dry run)."""
    state = register_pdf.load_state()
    files = state.setdefault("files", {})
    missing, changed, unhashed, adopted, seeded = [], [], [], [], []
    for path in pdf_source_files():
        relative = path.relative_to(ROOT).as_posix()
        destination = PDF_ROOT / Path(relative).with_suffix(".pdf")
        sha = html_sha256(path)
        record = files.get(relative, {})
        known = record.get("html_sha256")
        if not destination.exists() or destination.stat().st_size <= 1000:
            missing.append((path, relative, "new", sha))
            continue
        if known is None:
            age = path.stat().st_mtime - destination.stat().st_mtime
            unhashed.append((age, (path, relative, "no hash yet", sha)))
            continue
        if known == sha:
            if not record.get("pdf_source_sha"):
                files.setdefault(relative, {})["pdf_source_sha"] = pdf_source_sha(path.read_bytes())
                seeded.append(relative)
            continue
        current = pdf_source_sha(path.read_bytes())
        base = record.get("pdf_source_sha") or fingerprint_from_history(relative, known)
        if base and base == current:
            rec = files.setdefault(relative, {})
            rec["html_sha256"] = sha
            rec["pdf_source_sha"] = current
            adopted.append(relative)
        else:
            changed.append((path, relative, "page changed", sha))
    if save and (adopted or seeded):
        register_pdf.save_state(state)
    unhashed.sort(key=lambda item: item[0], reverse=True)  # HTML newer than PDF first
    return {"plan": missing + changed + [item for _, item in unhashed], "adopted": adopted, "seeded": seeded}


def pdf_plan():
    """List of (path, relative, reason, sha) that need a PDF build, in build order."""
    result = classify_pdf_sources(save=True)
    if result["adopted"]:
        print(f"pdf: {len(result['adopted'])} page(s) changed only in layout/styles, "
              "new hash accepted, PDF kept (no rebuild)")
    if result["seeded"]:
        print(f"pdf: source fingerprint stored silently for {len(result['seeded'])} page(s)")
    return result["plan"]


def remember_hash(relative, sha, source_sha=None):
    state = register_pdf.load_state()
    files = state.setdefault("files", {})
    record = files.setdefault(relative, {})
    record["html_sha256"] = sha
    if source_sha:
        record["pdf_source_sha"] = source_sha
    register_pdf.save_state(state)


def build_pdfs():
    browser = EDGE if EDGE.exists() else CHROME
    built = []
    if not browser.exists():
        print("pdf: browser not found")
        return built
    plan = pdf_plan()
    if len(plan) > MAX_PDF_PER_RUN:
        print(f"pdf: {len(plan)} to build, {MAX_PDF_PER_RUN} this run, the rest next runs")
    for path, relative, reason, sha in plan[:MAX_PDF_PER_RUN]:
        destination = PDF_ROOT / Path(relative).with_suffix(".pdf")
        destination.parent.mkdir(parents=True, exist_ok=True)
        temp_pdf = destination.with_suffix(".tmp.pdf")
        profile = Path(tempfile.mkdtemp(prefix="dpgl-pdf-"))
        temp_html = destination.with_suffix(".print.html")
        raw_source = path.read_text(encoding="utf-8")
        try:
            temp_html.write_text(printable_html(raw_source, path), encoding="utf-8")
        except FileNotFoundError as error:
            print(f"pdf skipped: {relative}: {error}")
            shutil.rmtree(profile, ignore_errors=True)
            continue
        source_sha = pdf_source_sha(path.read_bytes())
        if temp_pdf.exists():
            temp_pdf.unlink()
        command = [
            str(browser),
            "--headless=new",
            "--disable-gpu",
            "--no-first-run",
            "--disable-extensions",
            "--no-pdf-header-footer",
            "--virtual-time-budget=30000",
            f"--user-data-dir={profile}",
            f"--print-to-pdf={temp_pdf}",
            temp_html.resolve().as_uri(),
        ]
        try:
            if LOCK_PATH.exists():
                LOCK_PATH.touch()
            subprocess.run(command, check=False, timeout=240, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except subprocess.TimeoutExpired:
            pass
        finally:
            if temp_html.exists():
                temp_html.unlink()
            shutil.rmtree(profile, ignore_errors=True)
        if temp_pdf.exists() and temp_pdf.stat().st_size > 1000:
            # The old PDF stays in place until the new one is ready.
            os.replace(temp_pdf, destination)
            remember_hash(relative, sha, source_sha)
            built.append(relative)
            print(f"pdf ({reason}): {relative}")
        else:
            if temp_pdf.exists():
                temp_pdf.unlink()
            print(f"pdf failed: {relative}")
    return built



# ---------------------------------------------------------------- daily digest (20.12.2026)
# Since 20.12.2026 all new and updated reference pages are NOT posted one by one.
# They are buffered in catalog.json -> "digest" and sent to the channel as ONE
# consolidated digest right after the morning news review («Итоги дня», ~07:30 UTC+3)
# appears on the site. New news reviews / bulletins (Articles and the company
# newsletter folders) keep their immediate «Новый материал» post.
DIGEST_KEY = "digest"
DIGEST_VERSION = 2
# Reference sections: folder under news_letter/ -> digest heading, in display order.
REFERENCE_SECTIONS = (
    ("VVT", "ВВТ"),
    ("COMPANIES", "ВПК"),
    ("VTS", "ВТС"),
    ("COUNTRIES", "О стране"),
    ("SECURITY", "Силовой блок"),
    ("INTERESTS", "Интересы"),
    ("PERSONS", "Персоналии"),
)
ANALYTICS_SECTION = ("ANALYTICS", "Аналитика")
NEWS_SECTION = ("NEWS", "Обзоры и бюллетени")
# Folders with news reviews and company bulletins: a NEW page there is still posted at once.
NEWS_FOLDERS = {
    "Articles", "ASELSAN", "BAYKAR", "DefenceTurk", "FNSS", "HAVELSAN", "MKE",
    "ROKETSAN", "SAVUNMASANAYISI", "SSBulten", "STM", "TEI",
}
# Year folders news_letter/2026/, 2027/ … hold the news publications since 21.12.2026:
# a NEW page there is a news publication and keeps its immediate «Новый материал» post.
YEAR_FOLDER = re.compile(r"20\d{2}")


def is_news_folder(folder):
    return folder in NEWS_FOLDERS or bool(YEAR_FOLDER.fullmatch(str(folder or "")))


SECTION_ORDER = [key for key, _ in REFERENCE_SECTIONS] + [ANALYTICS_SECTION[0], NEWS_SECTION[0]]
SECTION_HEADING = dict(REFERENCE_SECTIONS + (ANALYTICS_SECTION, NEWS_SECTION))
REFERENCE_FOLDERS = {key for key, _ in REFERENCE_SECTIONS}
# Pages that are reference sections although they sit in a news-like place: none yet.
DIGEST_TZ = timezone(timedelta(hours=3))  # Ankara / Istanbul, UTC+3
# 29.12.2026: the digest no longer follows the morning news review («Итоги дня»).
# It goes out once a day after the morning update pass, which writes the signal file
# data/digest_morning.json (day = the day of the pass) at its end, even when it
# published nothing. If the signal of today has not arrived by the fallback time
# (UTC+3), the digest goes out then.
DIGEST_FALLBACK_HOUR = 10
DIGEST_FALLBACK_MINUTE = 0
DIGEST_CHAR_LIMIT = 3900  # Telegram allows 4096 (UTF-16 units); margin for the «часть i/n» labels
ITOGI_INDEX = REPO / "data" / "itogi" / "index.json"
MORNING_SIGNAL = REPO / "data" / "digest_morning.json"
RECOVERY_FILE = REPO / "data" / "digest_recover.json"
WHATS_NEW = REPO / "data" / "whats_new.json"
DIGEST_LOG = PRIVATE / "digest_log.jsonl"


def digest_now(now=None):
    """Current time in UTC+3 (naive local PC clocks are converted via the system zone)."""
    if now is None:
        return datetime.now(DIGEST_TZ)
    if now.tzinfo is None:
        return now.astimezone(DIGEST_TZ)
    return now.astimezone(DIGEST_TZ)


def is_reference_page(relative):
    relative = str(relative).replace("\\", "/")
    if relative.startswith("analytics/"):
        return True
    folder = register_pdf.section_name(relative)
    return not is_news_folder(folder)


def digest_section(relative):
    relative = str(relative).replace("\\", "/")
    if relative.startswith("analytics/"):
        return ANALYTICS_SECTION[0]
    folder = register_pdf.section_name(relative)
    if folder in REFERENCE_FOLDERS:
        return folder
    if is_news_folder(folder):
        return NEWS_SECTION[0]
    return folder or NEWS_SECTION[0]


def digest_heading(section):
    return SECTION_HEADING.get(section, section)


def site_page_url(relative):
    relative = str(relative).replace("\\", "/")
    if relative.startswith("analytics/"):
        quoted = "/".join(urllib.parse.quote(part) for part in relative.split("/"))
        return SITE_URL + quoted
    return register_pdf.page_url(relative)


def clean_title(title, relative=""):
    text = html.unescape(str(title or "")).strip()
    text = re.sub(r"\s*[—–|-]\s*DPGL NEWS\s*$", "", text).strip()
    text = re.sub(r"\s+", " ", text)
    if len(text) > 110:
        text = text[:107].rstrip() + "…"
    return text or Path(str(relative)).stem


def _read_json(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def latest_review_day():
    """Latest day of the morning news review («Итоги дня») published on the site, or None."""
    data = _read_json(ITOGI_INDEX)
    days = []
    if isinstance(data, dict):
        for info in (data.get("countries") or {}).values():
            if not isinstance(info, dict):
                continue
            if info.get("latest"):
                days.append(str(info["latest"]))
            for day in info.get("days") or []:
                if isinstance(day, dict) and day.get("d"):
                    days.append(str(day["d"]))
    folder = REPO / "data" / "itogi"
    if folder.is_dir():
        for path in folder.glob("*/*.json"):
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", path.stem):
                days.append(path.stem)
    days = [d for d in days if re.fullmatch(r"\d{4}-\d{2}-\d{2}", d)]
    return max(days) if days else None


def morning_signal_day():
    """Day (YYYY-MM-DD) of the latest finished morning update pass, from data/digest_morning.json."""
    data = _read_json(MORNING_SIGNAL)
    if isinstance(data, dict):
        day = str(data.get("day") or "")
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
            return day
    return None


def analytics_whats_new():
    """(date, status, title) of the «Аналитика» entry in data/whats_new.json, or None."""
    data = _read_json(WHATS_NEW)
    if not isinstance(data, dict):
        return None
    best = None
    for items in (data.get("countries") or {}).values():
        if not isinstance(items, list):
            continue
        for item in items:
            if not isinstance(item, dict):
                continue
            url = str(item.get("url") or "")
            if url.rstrip("/") != "analytics" and not url.startswith("analytics/"):
                continue
            date = str(item.get("date") or "")
            if best is None or date > best[0]:
                best = (date, str(item.get("status") or "updated"), str(item.get("title") or "Аналитика"))
    return best


def _digest_state(state):
    digest = state.get(DIGEST_KEY)
    return digest if isinstance(digest, dict) else None


def _save_state_atomic(state):
    PRIVATE.mkdir(parents=True, exist_ok=True)
    temp = STATE_PATH.with_suffix(".json.tmp")
    temp.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temp, STATE_PATH)


def _record_title(relative, record):
    title = (record or {}).get("title")
    if not title:
        try:
            title = register_pdf.parse_title((ROOT / relative).read_text(encoding="utf-8"), ROOT / relative)
        except OSError:
            title = Path(relative).stem
    return clean_title(title, relative)


def buffer_digest_item(digest, relative, kind, title, now, sha=None):
    """Add or merge one page in the pending digest (one entry per page)."""
    pending = digest.setdefault("pending", {})
    stamp = now.strftime("%Y-%m-%d %H:%M")
    item = pending.get(relative)
    if item is None:
        pending[relative] = {
            "kind": kind,
            "title": title,
            "section": digest_section(relative),
            "first_seen": stamp,
            "last_seen": stamp,
            "sha": sha,
        }
        return "added"
    # A page created in this window stays «новая» even if it was edited afterwards.
    if item.get("kind") != "new":
        item["kind"] = kind
    item["title"] = title or item.get("title")
    item["last_seen"] = stamp
    if sha:
        item["sha"] = sha
    return "merged"


def whats_new_new_urls():
    """URLs that data/whats_new.json currently lists with status «new»."""
    data = _read_json(WHATS_NEW)
    urls = set()
    if isinstance(data, dict):
        for items in (data.get("countries") or {}).values():
            if isinstance(items, list):
                for item in items:
                    if isinstance(item, dict) and item.get("status") == "new" and item.get("url"):
                        urls.add(str(item["url"]))
    return urls


def digest_migrate(now=None):
    """First run of this version: create the digest state from the existing catalog.json.

    Nothing already announced is queued again:
      * pages with telegram_posted = true are known pages (their updates are detected as before);
      * reference pages still waiting for their «Новый материал» post (telegram_posted = false)
        were never announced -> they go into the digest as «новая»;
      * updates already waiting for an «Обновлено» post (update_pending_sha) -> digest as «обновлена»;
      * the current morning review day and the current «Аналитика» entry are remembered,
        so the digest is not sent on the migration run itself.
    Old keys of catalog.json are kept unchanged.
    """
    now = digest_now(now)
    state = register_pdf.load_state()
    if _digest_state(state) is not None:
        return False
    files = state.setdefault("files", {})
    digest = {
        "version": DIGEST_VERSION,
        "migrated_at": now.strftime("%Y-%m-%d %H:%M"),
        "last_review_day": latest_review_day(),
        "last_digest_at": None,
        # a brand-new digest state never sends on its first day (no flood / no duplicate at install)
        "last_digest_day": now.strftime("%Y-%m-%d"),
        "last_trigger": "migration",
        "analytics_seen": (analytics_whats_new() or (None,))[0],
        "pending": {},
        "sending": None,
    }
    carried_new, carried_upd, baselined = [], [], []
    fresh_new = whats_new_new_urls()
    # Reference pages that exist on the site but have no record yet (no PDF built, e.g. a
    # section the Gate never registered) are old pages: accept them silently.
    tracked = tracked_html()
    for folder in sorted(path for path in ROOT.iterdir() if path.is_dir()):
        if folder.name in SKIP_DIRS or folder.name.startswith(".") or is_news_folder(folder.name):
            continue
        for path in sorted(folder.glob("*.html")):
            relative = path.relative_to(ROOT).as_posix()
            if register_pdf.is_index(relative) or relative in files:
                continue
            if tracked and f"news_letter/{relative}" not in tracked:
                continue
            if f"news_letter/{relative}" in fresh_new:
                continue  # a new page still waiting for its PDF: register()/scan will buffer it
            try:
                raw = path.read_text(encoding="utf-8")
            except OSError:
                continue
            iso, label = register_pdf.parse_date(raw, path)
            files[relative] = {
                "title": register_pdf.parse_title(raw, path), "date": iso, "date_label": label,
                "folder": folder.name, "token": register_pdf.token_for(relative),
                "telegram_posted": True, "content_sha": register_pdf.content_fingerprint(raw),
            }
            baselined.append(relative)
    for relative, record in files.items():
        if not isinstance(record, dict) or register_pdf.is_index(relative):
            continue
        if not record.get("telegram_posted") and is_reference_page(relative) and (ROOT / relative).is_file():
            buffer_digest_item(digest, relative, "new", _record_title(relative, record), now)
            record["telegram_posted"] = True
            carried_new.append(relative)
        sha = record.get("update_pending_sha")
        if sha and record.get("telegram_posted"):
            buffer_digest_item(digest, relative, "updated", _record_title(relative, record), now, sha)
            record.pop("update_pending_sha", None)
            record["content_sha"] = sha
            carried_upd.append(relative)
    digest["baselined_at_migration"] = len(baselined)
    state[DIGEST_KEY] = digest
    _save_state_atomic(state)
    print(f"digest: state migrated (review day {digest['last_review_day']}); "
          f"carried over {len(carried_new)} unannounced reference page(s), {len(carried_upd)} waiting update(s); "
          f"{len(baselined)} existing reference page(s) without a record accepted silently")
    return True


def digest_scan_new_references(now=None):
    """Reference pages that are on the site (tracked in git) but have no record yet.

    register() only sees pages whose PDF is already built; sections without a PDF
    (or pages waiting for the PDF queue) are picked up here, so every new reference
    page is buffered once. Pages that already have a record are left to register().
    """
    now = digest_now(now)
    state = register_pdf.load_state()
    digest = _digest_state(state)
    if digest is None:
        return []
    files = state.setdefault("files", {})
    tracked = tracked_html()
    added = []
    for folder in sorted(path for path in ROOT.iterdir() if path.is_dir()):
        if folder.name in SKIP_DIRS or folder.name.startswith(".") or is_news_folder(folder.name):
            continue
        for path in sorted(folder.glob("*.html")):
            relative = path.relative_to(ROOT).as_posix()
            if register_pdf.is_index(relative) or relative in files:
                continue
            if tracked and f"news_letter/{relative}" not in tracked:
                continue
            try:
                raw = path.read_text(encoding="utf-8")
            except OSError:
                continue
            iso, label = register_pdf.parse_date(raw, path)
            record = {
                "title": register_pdf.parse_title(raw, path),
                "date": iso,
                "date_label": label,
                "folder": folder.name,
                "token": register_pdf.token_for(relative),
                "telegram_posted": True,  # announced through the digest, never as a separate post
                "content_sha": register_pdf.content_fingerprint(raw),
                "digest_new_at": now.strftime("%Y-%m-%d %H:%M"),
            }
            files[relative] = record
            buffer_digest_item(digest, relative, "new", clean_title(record["title"], relative), now)
            added.append(relative)
    if added:
        _save_state_atomic(state)
        for relative in added:
            print(f"digest: new reference buffered: {relative}")
    return added


def digest_scan_analytics(now=None):
    """«Аналитика» / «Платформы» updates are recorded by the site in data/whats_new.json."""
    now = digest_now(now)
    entry = analytics_whats_new()
    if not entry:
        return False
    state = register_pdf.load_state()
    digest = _digest_state(state)
    if digest is None:
        return False
    date, status, title = entry
    seen = digest.get("analytics_seen")
    if seen is not None and date <= seen:
        return False
    digest["analytics_seen"] = date
    kind = "new" if status == "new" else "updated"
    buffer_digest_item(digest, "analytics/", kind, clean_title(title or "Аналитика"), now)
    _save_state_atomic(state)
    print("digest: analytics update buffered")
    return True


def digest_upgrade_v2(now=None):
    """First run of the 29.12.2026 version on a Gate that already has the digest state.

    Timing moves from «after the morning news review» to «after the morning update pass».
    Nothing is sent and nothing is buffered here:
      * the morning signal already on the site (if any) is remembered as seen;
      * if today's digest already went out, or today's morning review already triggered the
        old digest logic, today counts as done, so the switch never sends a second digest
        on the same day; pages buffered after that stay for the next digest.
    """
    now = digest_now(now)
    state = register_pdf.load_state()
    digest = _digest_state(state)
    if digest is None or int(digest.get("version") or 1) >= 2:
        return False
    today = now.strftime("%Y-%m-%d")
    signal = morning_signal_day()
    digest["last_signal_day"] = signal
    if digest.get("last_digest_day") != today and digest.get("last_review_day") == today:
        digest["last_digest_day"] = today
        digest["last_trigger"] = "upgrade: old review trigger already passed today"
    # News publications in year folders (news_letter/2026/ …) were taken for reference
    # pages by the 20.12 version. Existing ones are marked announced, so the switch does
    # not post them as «Новый материал»; only publications that appear later are posted.
    files = state.setdefault("files", {})
    marked = 0
    for folder in sorted(path for path in ROOT.iterdir() if path.is_dir()):
        if not YEAR_FOLDER.fullmatch(folder.name):
            continue
        for path in sorted(folder.glob("*.html")):
            relative = path.relative_to(ROOT).as_posix()
            if register_pdf.is_index(relative):
                continue
            record = files.get(relative)
            if not isinstance(record, dict):
                try:
                    raw = path.read_text(encoding="utf-8")
                except OSError:
                    continue
                iso, label = register_pdf.parse_date(raw, path)
                record = {"title": register_pdf.parse_title(raw, path), "date": iso, "date_label": label,
                          "folder": folder.name, "token": register_pdf.token_for(relative),
                          "content_sha": register_pdf.content_fingerprint(raw)}
                files[relative] = record
            if not record.get("telegram_posted"):
                record["telegram_posted"] = True
                marked += 1
    digest["year_news_marked_at_upgrade"] = marked
    digest["version"] = 2
    digest["timing"] = "after_morning_pass"
    digest["upgraded_at"] = now.strftime("%Y-%m-%d %H:%M")
    _save_state_atomic(state)
    print(f"digest: timing switched to 'after morning update pass' (signal day {signal}, "
          f"last digest day {digest.get('last_digest_day')}); nothing sent")
    return True


def digest_apply_recovery(now=None):
    """Optional bounded recovery list data/digest_recover.json published on the site.

    {"id": "...", "expires": "YYYY-MM-DD", "pages": [{"path": "news_letter/VVT/X.html", "kind": "updated"}, ...]}
    Applied once per id: pages that exist are added to the pending digest (one entry per page,
    a page already buffered as «новая» stays «новая»). Nothing is sent here. An expired list
    is ignored, so a forgotten file cannot bring old pages back later.
    """
    now = digest_now(now)
    data = _read_json(RECOVERY_FILE)
    if not isinstance(data, dict) or not data.get("id"):
        return []
    state = register_pdf.load_state()
    digest = _digest_state(state)
    if digest is None:
        return []
    done = digest.setdefault("recovery_applied", [])
    rid = str(data["id"])
    if rid in done:
        return []
    expires = str(data.get("expires") or "")
    done.append(rid)
    added = []
    if not (expires and re.fullmatch(r"\d{4}-\d{2}-\d{2}", expires) and expires < now.strftime("%Y-%m-%d")):
        files = state.setdefault("files", {})
        for entry in data.get("pages") or []:
            if isinstance(entry, dict):
                rel, kind = str(entry.get("path") or ""), str(entry.get("kind") or "updated")
            else:
                rel, kind = str(entry), "updated"
            rel = rel.replace("\\", "/")
            if rel.startswith("news_letter/"):
                rel = rel[len("news_letter/"):]
            if not rel or register_pdf.is_index(rel) or not (ROOT / rel).is_file():
                continue
            record = files.get(rel) if isinstance(files.get(rel), dict) else {}
            buffer_digest_item(digest, rel, "new" if kind == "new" else "updated",
                               _record_title(rel, record), now)
            added.append(rel)
    _save_state_atomic(state)
    print(f"digest: recovery list {rid} applied once, {len(added)} page(s) added to the digest")
    return added


def _drop_missing(digest):
    pending = digest.get("pending", {})
    gone = [rel for rel in pending if not rel.startswith("analytics/") and not (ROOT / rel).is_file()]
    for rel in gone:
        pending.pop(rel, None)
    return gone


def digest_lines(digest):
    pending = digest.get("pending", {})
    groups = {}
    for relative, item in pending.items():
        groups.setdefault(item.get("section") or digest_section(relative), []).append((relative, item))
    order = SECTION_ORDER + sorted(s for s in groups if s not in SECTION_ORDER)
    lines = []
    for section in order:
        items = groups.get(section)
        if not items:
            continue
        items.sort(key=lambda pair: (pair[1].get("kind") != "new", pair[1].get("first_seen") or "", pair[0]))
        lines.append(f"<b>{html.escape(digest_heading(section))} ({len(items)})</b>")
        for relative, item in items:
            mark = "новая" if item.get("kind") == "new" else "обновлена"
            title = html.escape(clean_title(item.get("title"), relative))
            link = site_page_url(relative)
            if not link.startswith(SITE_URL):
                link = SITE_URL + str(relative).lstrip("/")
            url = html.escape(link, quote=True)
            lines.append(f"• <a href=\"{url}\">{title}</a> — {mark}")
        lines.append("")
    return lines


def _period_label(digest, now):
    start = digest.get("last_digest_at") or digest.get("migrated_at")
    end = now.strftime("%d.%m.%Y %H:%M")
    if start:
        try:
            start_label = datetime.strptime(start, "%Y-%m-%d %H:%M").strftime("%d.%m.%Y %H:%M")
            return f"с {start_label} по {end}"
        except ValueError:
            pass
    return f"по {end}"


def tg_len(text):
    """Length as Telegram counts it: UTF-16 code units (emoji outside the BMP count as 2)."""
    return len(text.encode("utf-16-le")) // 2


def build_digest_messages(digest, now=None, limit=DIGEST_CHAR_LIMIT):
    """The consolidated digest, split into several messages only if it exceeds the limit.

    No item is ever dropped: when the list does not fit into one message it continues in
    further messages «(продолжение, часть i/n)», split only between lines.
    """
    now = digest_now(now)
    pending = digest.get("pending", {})
    if not pending:
        return []
    new_count = sum(1 for item in pending.values() if item.get("kind") == "new")
    upd_count = len(pending) - new_count
    header = (
        f"\U0001F5C2 <b>Справки и обновления за сутки.</b>\n"
        f"Всего страниц: {len(pending)} · новых: {new_count} · обновлено: {upd_count}"
    )
    lines = digest_lines(digest)
    while lines and lines[-1] == "":
        lines.pop()
    # room for the «часть i/n» labels added after splitting
    body_limit = limit - 80
    chunks, current = [], header
    for line in lines:
        candidate = current + "\n" + line if current else line
        if tg_len(candidate) > body_limit and current:
            chunks.append(current.rstrip())
            current = line
        else:
            current = candidate
    if current.strip():
        chunks.append(current.rstrip())
    if len(chunks) > 1:
        total = len(chunks)
        chunks = [
            (chunk if i == 0 else f"\U0001F5C2 <b>Справки и обновления за сутки.</b> (продолжение, часть {i + 1}/{total})\n" + chunk)
            for i, chunk in enumerate(chunks)
        ]
        chunks[0] = chunks[0] + f"\n\n(часть 1/{total})"
    return chunks


def _digest_log(entry):
    try:
        PRIVATE.mkdir(parents=True, exist_ok=True)
        with DIGEST_LOG.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(entry, ensure_ascii=False) + "\n")
    except OSError:
        pass


def _finish_sending(state, digest, now):
    sending = digest.get("sending") or {}
    pending = digest.setdefault("pending", {})
    files = state.setdefault("files", {})
    for relative, snap in (sending.get("items") or {}).items():
        item = pending.get(relative)
        # keep the page if it changed again while the digest was being sent
        if item is not None and item.get("last_seen") == snap.get("last_seen") and item.get("sha") == snap.get("sha"):
            pending.pop(relative, None)
        sha = snap.get("sha")
        record = files.get(relative)
        if sha and isinstance(record, dict) and record.get("update_pending_sha") == sha:
            record.pop("update_pending_sha", None)
            record["content_sha"] = sha
    digest["last_digest_at"] = sending.get("started_at") or now.strftime("%Y-%m-%d %H:%M")
    digest["last_digest_day"] = sending.get("day")
    digest["last_trigger"] = sending.get("reason")
    digest["sending"] = None
    _digest_log({"at": now.strftime("%Y-%m-%d %H:%M"), "reason": sending.get("reason"),
                 "day": sending.get("day"), "pages": len(sending.get("items") or {}),
                 "messages": len(sending.get("messages") or [])})


def _deliver_sending(state, digest, bot_token, now, dry_run=False):
    sending = digest.get("sending") or {}
    messages = sending.get("messages") or []
    sent = int(sending.get("sent") or 0)
    if dry_run or not bot_token:
        for text in messages[sent:]:
            print("digest (dry run, not sent):\n" + text)
        return False
    while sent < len(messages):
        if not send_channel(bot_token, messages[sent]):
            print(f"digest: message {sent + 1}/{len(messages)} not sent, will retry next run")
            return False
        sent += 1
        sending["sent"] = sent
        _save_state_atomic(state)
    _finish_sending(state, digest, now)
    _save_state_atomic(state)
    print(f"digest: sent {len(messages)} message(s), {len(sending.get('items') or {})} page(s), "
          f"trigger {sending.get('reason')}")
    return True


def run_digest(bot_token, now=None, dry_run=False):
    """Send the one consolidated digest when it is due. Returns a short status string."""
    now = digest_now(now)
    state = register_pdf.load_state()
    digest = _digest_state(state)
    if digest is None:
        return "no state"
    if digest.get("sending"):
        # an earlier digest was only partly delivered: finish it first
        _deliver_sending(state, digest, bot_token, now, dry_run)
        return "resumed"
    gone = _drop_missing(digest)
    if gone:
        _save_state_atomic(state)
    today = now.strftime("%Y-%m-%d")
    signal = morning_signal_day()
    if digest.get("last_digest_day") == today:
        # one digest per day: a later signal or the fallback time changes nothing today
        if signal and signal != digest.get("last_signal_day"):
            digest["last_signal_day"] = signal
            _save_state_atomic(state)
        pending = len(digest.get("pending", {}))
        return f"done today ({pending} buffered for the next digest)"
    reason = None
    if signal == today:
        reason = "morning_pass"
    elif (now.hour, now.minute) >= (DIGEST_FALLBACK_HOUR, DIGEST_FALLBACK_MINUTE):
        reason = "fallback"
    if reason is None:
        pending = len(digest.get("pending", {}))
        return f"waiting for morning pass ({pending} buffered)"
    if signal:
        digest["last_signal_day"] = signal
    pending = digest.get("pending", {})
    if not pending:
        # the day's digest is closed even when there is nothing to announce
        digest["last_digest_day"] = today
        digest["last_trigger"] = reason + ": empty"
        _save_state_atomic(state)
        print(f"digest: {reason} trigger, nothing buffered, no message")
        return f"{reason}: empty"
    messages = build_digest_messages(digest, now)
    digest["sending"] = {
        "messages": messages,
        "sent": 0,
        "items": {rel: dict(item) for rel, item in pending.items()},
        "reason": reason,
        "day": today,
        "signal_day": signal,
        "started_at": now.strftime("%Y-%m-%d %H:%M"),
    }
    if dry_run:
        _deliver_sending(state, digest, bot_token, now, dry_run=True)
        digest["sending"] = None
        return f"{reason}: dry run"
    _save_state_atomic(state)
    ok = _deliver_sending(state, digest, bot_token, now)
    return f"{reason}: {'sent' if ok else 'pending send'}"


SITE_URL = register_pdf.SITE_URL
STATE_PATH = register_pdf.STATE_PATH


# ---------------------------------------------------------------- channel
def send_channel(bot_token, text):
    payload = urllib.parse.urlencode({
        "chat_id": CHANNEL,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": "true",
    }).encode("utf-8")
    request = urllib.request.Request(
        f"https://api.telegram.org/bot{bot_token}/sendMessage",
        data=payload,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                body = response.read()
            result = json.loads(body.decode("utf-8"))
            if result.get("ok"):
                return True
            print(f"telegram: {result.get('description')}")
            return False
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", "replace")
            if exc.code == 429 and attempt < 3:
                wait = 5
                match = re.search(r'"retry_after":\s*(\d+)', detail)
                if match:
                    wait = int(match.group(1)) + 1
                time.sleep(wait)
                continue
            print(f"telegram error: {exc.code}")
            return False
    return False


def announce_new(bot_token):
    # register() keeps telegram_posted=True for pages already announced, so an
    # updated page (new PDF) is not posted again here. Only new reviews are posted;
    # updated pages are handled by announce_updates().
    pending = register_pdf.register(False, announce_catalogs=ANNOUNCE_CATALOG_UPDATES) or []
    posted = []
    state = register_pdf.load_state()
    digest = _digest_state(state)
    buffered = []
    for item in pending:
        relative = item["relative"]
        if digest is not None and is_reference_page(relative):
            # 20.12.2026: reference pages wait for the morning digest
            record = state.setdefault("files", {}).get(relative, {})
            buffer_digest_item(digest, relative, "new", _record_title(relative, record), digest_now())
            record["telegram_posted"] = True
            buffered.append(relative)
            continue
        if send_channel(bot_token, item["text"]):
            register_pdf.mark_posted(item["token"])
            posted.append(item["relative"])
    if buffered:
        _save_state_atomic(state)
        for relative in buffered:
            print(f"digest: new reference buffered: {relative}")
    return posted


def source_pairs():
    return [(path.relative_to(ROOT).as_posix(), path) for path in pdf_source_files()]


def owner_chat_id():
    path = PRIVATE / "owner_chat_id.txt"
    try:
        return int(path.read_text(encoding="utf-8").strip())
    except (OSError, ValueError):
        return None


def notify_owner(bot_token, text):
    """Best-effort private message to the channel owner (same chat id the Gate saves for /stats)."""
    chat = owner_chat_id()
    if not chat:
        return False
    payload = urllib.parse.urlencode({"chat_id": chat, "text": text[:3900]}).encode("utf-8")
    request = urllib.request.Request(
        f"https://api.telegram.org/bot{bot_token}/sendMessage",
        data=payload,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return bool(json.loads(response.read().decode("utf-8")).get("ok"))
    except Exception as exc:
        print(f"telegram owner notice failed: {exc}")
        return False


def detect_updates(bot_token=None):
    """Find pages whose text changed since they were announced (see register_pdf.detect_updates).

    29.12.2026: no threshold per run and no owner warning; every changed page is flagged and
    later moved into the daily digest."""
    result = register_pdf.detect_updates(
        source_pairs(), announce_catalogs=ANNOUNCE_CATALOG_UPDATES,
    )
    if result["seeded"]:
        print(f"updates: baseline stored silently for {len(result['seeded'])} page(s)")
    if result["flagged"]:
        print(f"updates: text changed on {len(result['flagged'])} page(s), queued for the daily digest")
    return result


def ready_for_update_post():
    """Pages whose PDF was built from the current HTML (the post may promise a new PDF)."""
    state = register_pdf.load_state().get("files", {})
    ready = set()
    for path in pdf_source_files():
        relative = path.relative_to(ROOT).as_posix()
        destination = PDF_ROOT / Path(relative).with_suffix(".pdf")
        if (
            destination.exists() and destination.stat().st_size > 1000
            and state.get(relative, {}).get("html_sha256") == html_sha256(path)
        ):
            ready.add(relative)
    return ready


def announce_updates(bot_token):
    """One «Обновлено» post per changed page, after its PDF was rebuilt.

    The pending marker is cleared only after Telegram accepted the post, so a restart
    neither loses nor repeats it; a failed send is retried on the next run."""
    # 29.12.2026: no separate «Обновлено» posts at all. Every changed page goes into the
    # daily digest right away; its PDF is rebuilt independently (MAX_PDF_PER_RUN per run),
    # so a large batch is never held back by the PDF queue.
    state = register_pdf.load_state()
    digest = _digest_state(state)
    if digest is None:
        return []
    items = register_pdf.pending_updates(ready=None, limit=10**6)
    now = digest_now()
    for item in items:
        relative = item["relative"]
        record = state.get("files", {}).get(relative, {})
        buffer_digest_item(digest, relative, "updated", _record_title(relative, record), now, item["sha"])
        if record.get("update_pending_sha") == item["sha"]:
            record.pop("update_pending_sha", None)
        record["content_sha"] = item["sha"]
        print(f"digest: update buffered: {relative}")
    if items:
        _save_state_atomic(state)
    return []


# ---------------------------------------------------------------- entry points
def seed_baseline():
    """Silently accept every existing VVT / VTS / COMPANIES page on first run."""
    result = register_pdf.seed_announce_baseline(source_pairs())
    if result["already"]:
        return result
    n = len(result["seeded"])
    print(f"baseline: stored silently for {n} existing VVT/VTS/COMPANIES page(s); none announced as new")
    return result


def publish_new(bot_token, now=None):
    synced = sync_repo()
    seed_baseline()
    try:
        digest_migrate(now)  # after the baseline, so existing catalog pages are never queued as new
        digest_upgrade_v2(now)
    except Exception as exc:
        print(f"digest: migration failed: {exc}")
    detect_updates(bot_token)
    built = build_pdfs()
    posted = announce_new(bot_token) if bot_token else []
    updated = announce_updates(bot_token) if bot_token else []
    status = ""
    try:
        digest_scan_new_references(now)
        digest_scan_analytics(now)
        digest_apply_recovery(now)
        status = run_digest(bot_token, now)
    except Exception as exc:
        status = f"error: {exc}"
    state = register_pdf.load_state()
    buffered = len((_digest_state(state) or {}).get("pending", {}))
    print(f"catalog: synced {synced}, pdf {len(built)}, posted {len(posted)}, updated {len(updated)}, "
          f"digest buffered {buffered}, digest {status}")


def dry_run():
    print("DRY RUN: nothing is written, built, posted or committed")
    sync_repo(dry_run=True)
    print("note: the list below is for the current local files; a real run resets them to origin/main first")
    classified = classify_pdf_sources(save=False)
    plan = classified["plan"]
    print(f"pdf: {len(plan)} to build ({MAX_PDF_PER_RUN} per run)")
    for _path, relative, reason, _sha in plan:
        print(f"  {reason}: {relative}")
    print(f"pdf: {len(classified['adopted'])} page(s) changed only in layout/styles: "
          "new hash would be accepted, PDF kept (no rebuild)")
    for relative in classified["adopted"]:
        print(f"  layout only: {relative}")
    if classified["seeded"]:
        print(f"pdf: source fingerprint would be stored silently for {len(classified['seeded'])} unchanged page(s)")
    state = register_pdf.load_state()
    files = state.get("files", {})
    seed_preview = register_pdf.seed_announce_baseline(source_pairs(), save=False)
    if not seed_preview["already"]:
        print(f"baseline: first run would silently accept {len(seed_preview['seeded'])} "
              "existing VVT/VTS/COMPANIES page(s); none of them would be announced as new")
    new = []
    for path in pdf_source_files():
        relative = path.relative_to(ROOT).as_posix()
        if files.get(relative, {}).get("telegram_posted"):
            continue
        if not seed_preview["already"] and register_pdf.is_catalog_section(relative):
            continue
        new.append(relative)
    print(f"channel: {len(new)} new page(s) would be posted after their PDF is built")
    for relative in new:
        print(f"  {relative}")
    preview = register_pdf.detect_updates(
        source_pairs(), announce_catalogs=ANNOUNCE_CATALOG_UPDATES, save=False,
    )
    # The real run seeds catalog pages first, so they would not produce «Обновлено» posts
    # on that first run even if detect_updates (on the unsaved current state) flags them.
    flagged = list(preview["flagged"])
    if not seed_preview["already"]:
        flagged = [r for r in flagged if not register_pdf.is_catalog_section(r)]
    print(f"updates: {len(preview['seeded'])} page(s) would get a silent baseline (first run of this version)")
    print(f"updates: {len(flagged)} changed page(s) would go into the daily digest")
    for relative in flagged:
        print(f"  {relative}")
    print(f"git: the Gate does not commit or push (option A)")


def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true", help="show what a run would do")
    parser.add_argument("--sync-index", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.sync_index:
        raise SystemExit("--sync-index removed: news_letter/index.html is maintained by the assistant (option A)")
    if args.dry_run:
        dry_run()
        return
    raise SystemExit("usage: publish_catalog.py --dry-run   (normal runs start from telegram_gate.py)")


if __name__ == "__main__":
    main()
