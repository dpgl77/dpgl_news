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

Dry run (writes nothing; only `git fetch` updates remote refs):
    python publish_catalog.py --dry-run
"""
import base64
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
from datetime import datetime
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
# «Обновлено» posts: at most one per page per run, at most this many per run.
MAX_UPDATES_PER_RUN = 10
# More changed pages than this in one run = site-wide technical edit: no posts.
MASS_UPDATE_LIMIT = 5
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
    for item in pending:
        if send_channel(bot_token, item["text"]):
            register_pdf.mark_posted(item["token"])
            posted.append(item["relative"])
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
    """Find pages whose text changed since they were announced (see register_pdf.detect_updates)."""
    result = register_pdf.detect_updates(
        source_pairs(), mass_limit=MASS_UPDATE_LIMIT, announce_catalogs=ANNOUNCE_CATALOG_UPDATES,
    )
    if result["seeded"]:
        print(f"updates: baseline stored silently for {len(result['seeded'])} page(s)")
    for relative in result["flagged"]:
        print(f"updates: text changed, post queued: {relative}")
    if result["mass"]:
        pages = result["mass_pages"]
        print(f"updates: {len(pages)} pages changed at once (> {MASS_UPDATE_LIMIT}), "
              "treated as a site-wide edit, nothing announced")
        if bot_token:
            notify_owner(bot_token, (
                f"Гейт: за один прогон изменились {len(pages)} страниц "
                f"(порог {MASS_UPDATE_LIMIT}). Похоже на общую правку шаблона, поэтому сообщения "
                "«Обновлено» в канал не отправлены. Если какую-то страницу нужно объявить, "
                "скажите ассистенту."
            ))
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
    items = register_pdf.pending_updates(ready=ready_for_update_post(), limit=MAX_UPDATES_PER_RUN)
    posted = []
    for item in items:
        if send_channel(bot_token, item["text"]):
            register_pdf.mark_update_sent(item["token"], item["sha"])
            posted.append(item["relative"])
    return posted


# ---------------------------------------------------------------- entry points
def seed_baseline():
    """Silently accept every existing VVT / VTS / COMPANIES page on first run."""
    result = register_pdf.seed_announce_baseline(source_pairs())
    if result["already"]:
        return result
    n = len(result["seeded"])
    print(f"baseline: stored silently for {n} existing VVT/VTS/COMPANIES page(s); none announced as new")
    return result


def publish_new(bot_token):
    synced = sync_repo()
    seed_baseline()
    detect_updates(bot_token)
    built = build_pdfs()
    posted = announce_new(bot_token) if bot_token else []
    updated = announce_updates(bot_token) if bot_token else []
    print(f"catalog: synced {synced}, pdf {len(built)}, posted {len(posted)}, updated {len(updated)}")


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
        source_pairs(), mass_limit=MASS_UPDATE_LIMIT, announce_catalogs=ANNOUNCE_CATALOG_UPDATES, save=False,
    )
    # The real run seeds catalog pages first, so they would not produce «Обновлено» posts
    # on that first run even if detect_updates (on the unsaved current state) flags them.
    flagged = list(preview["flagged"])
    if not seed_preview["already"]:
        flagged = [r for r in flagged if not register_pdf.is_catalog_section(r)]
    print(f"updates: {len(preview['seeded'])} page(s) would get a silent baseline (first run of this version)")
    if preview["mass"]:
        print(f"updates: {len(preview['mass_pages'])} pages changed at once, would be treated as a site-wide edit (no posts)")
    else:
        print(f"updates: {len(flagged)} «Обновлено» post(s) would be queued")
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
