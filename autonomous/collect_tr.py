#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Пробный автономный сборщик новостей о первых лицах Турции (без Inoreader).

Источники и список лиц — единый конфиг data/tr_sources.json (страница «Источники» на сайте):
  BP        — прямые RSS-поиски Google News по активным лицам из «Отслеживать» (gn_query);
  telegram  — открытые Telegram-каналы через https://t.me/s/<канал>, отбор по keywords;
  rss       — прямые RSS СМИ и ведомств, отбор по keywords;
  X         — посты аккаунтов из секции "x" попадают через import_x_json.py (JSON-выгрузка постов X);
  sites     — список новостей tccb.gov.tr (если включён), плюс раз в сутки статус официальных сайтов.
Только стандартная библиотека Python, без секретов. Защита сайтов не обходится (403/429 фиксируются как есть).

Пишет: autonomous.sqlite (локально, НЕ публикуется) и публичную сводку data/tr_autonomous_stats.json.
Запуск: python3 collect_tr.py [--config путь] [--stats путь] [--no-stats]
"""
import argparse, datetime as dt, email.utils, fcntl, html, json, os, re, sqlite3, sys, time, traceback
import urllib.error, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).resolve().parent
DB = Path(os.environ.get("TR_AUTO_DB", HERE / "autonomous.sqlite"))
DEFAULT_CONFIG = Path("/workspace/site_ref/dpgl_news/data/tr_sources.json")
DEFAULT_STATS = Path("/workspace/site_ref/dpgl_news/data/tr_autonomous_stats.json")
LEADERS_DB = Path("/workspace/turk_def/leaders_collector/leaders.sqlite")  # Inoreader A/B (только чтение)
ANK = dt.timezone(dt.timedelta(hours=3))
UA = "Mozilla/5.0 (compatible; DPGL-autonomous-collector/1.0; +https://dpgl77.github.io/dpgl_news/tr/sources.html)"
PAUSE_GN, PAUSE_TG, PAUSE_RSS = 1.5, 1.0, 0.7
TEXT_MAX = 1500   # зафиксированный текст записи (сниппет/пост) — до 1500 знаков (21.12.2026)
SCHEMA = """
CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY, started_at TEXT, finished_at TEXT, runner TEXT,
  bp_ok INTEGER, bp_fail INTEGER, tg_ok INTEGER, tg_fail INTEGER, rss_ok INTEGER, rss_fail INTEGER, sites_ok INTEGER, sites_fail INTEGER,
  fetched_items INTEGER, new_items INTEGER, matched_items INTEGER, note TEXT);
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY, stream TEXT NOT NULL, person TEXT NOT NULL, source_id TEXT, source_name TEXT,
  url TEXT, canon_url TEXT, title TEXT, snippet TEXT, outlet TEXT, domain TEXT,
  published_at TEXT, first_seen_at TEXT NOT NULL, first_run_id INTEGER, relevant INTEGER, nt_hash TEXT,
  UNIQUE (stream, person, canon_url));
CREATE INDEX IF NOT EXISTS ix_items_seen ON items (first_seen_at);
CREATE TABLE IF NOT EXISTS tg_posts (post TEXT PRIMARY KEY, channel TEXT, url TEXT, published_at TEXT, text TEXT, first_seen_at TEXT, matched TEXT);
CREATE TABLE IF NOT EXISTS fetch_log (id INTEGER PRIMARY KEY, run_id INTEGER, stream TEXT, source_id TEXT, url TEXT, status INTEGER,
  items_n INTEGER, new_n INTEGER, matched_n INTEGER, error TEXT, fetched_at TEXT);
CREATE TABLE IF NOT EXISTS probes (id INTEGER PRIMARY KEY, site_id TEXT, url TEXT, status INTEGER, checked_at TEXT);
"""

def now_utc(): return dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
def iso(d): return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if d else None
def ank(d): return d.astimezone(ANK).strftime("%d.%m.%Y %H:%M") if d else None

def db():
    c = sqlite3.connect(str(DB), timeout=60)
    c.row_factory = sqlite3.Row
    c.executescript(SCHEMA)
    return c

def strip_tags(s):
    s = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", s or "")
    s = re.sub(r"(?i)<br\s*/?>", " ", s)
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()

_TR = str.maketrans({"ğ": "g", "ı": "i", "ş": "s", "ç": "c", "ö": "o", "ü": "u", "ё": "е", "â": "a", "î": "i", "û": "u", "İ": "i", "I": "ı"})
def norm(s):
    s = (s or "").replace("İ", "i").replace("I", "ı").lower().translate(_TR)
    return re.sub(r"\s+", " ", s)

def nt_hash(title):
    return re.sub(r"[^a-z0-9а-я ]+", "", norm(title)).strip()[:160]

def host(u):
    try:
        h = urllib.parse.urlparse(u).netloc.lower()
        return h[4:] if h.startswith("www.") else h
    except Exception:
        return ""

def canon_url(u):
    try:
        p = urllib.parse.urlparse(u or "")
        q = [(k, v) for k, v in urllib.parse.parse_qsl(p.query) if not k.lower().startswith("utm_")]
        return urllib.parse.urlunparse((p.scheme.lower() or "https", p.netloc.lower().replace("www.", ""), p.path.rstrip("/"), "", urllib.parse.urlencode(q), ""))
    except Exception:
        return u or ""

def http_get(url, timeout=25, retries=1):
    last = (0, b"", None)
    for a in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5",
                                                       "Accept-Language": "tr,ru;q=0.8,en;q=0.6"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.status, r.read(), None
        except urllib.error.HTTPError as e:
            last = (e.code, b"", "HTTP %s" % e.code)
            if e.code in (403, 404, 410, 429):
                return last
        except Exception as e:
            last = (0, b"", type(e).__name__ + ": " + str(e)[:80])
        time.sleep(2)
    return last

def parse_date(s):
    s = (s or "").strip()
    if not s:
        return None
    try:
        d = email.utils.parsedate_to_datetime(s)
        if d.tzinfo is None:
            d = d.replace(tzinfo=dt.timezone.utc)
        return d
    except Exception:
        pass
    try:
        d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
    except Exception:
        return None

def parse_feed(body, gn=False):
    try:
        root = ET.fromstring(body)
    except ET.ParseError:
        txt = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", body.decode("utf-8", "replace"))
        root = ET.fromstring(txt.encode("utf-8"))
    out = []
    A = "{http://www.w3.org/2005/Atom}"
    for it in list(root.iter("item")) + list(root.iter(A + "entry")):
        def tx(*names):
            for n in names:
                e = it.find(n)
                if e is not None and (e.text or "").strip():
                    return e.text.strip()
            return ""
        title = strip_tags(tx("title", A + "title"))
        link = tx("link")
        if not link:
            le = it.find(A + "link")
            link = le.get("href", "") if le is not None else ""
        desc = strip_tags(tx("description", A + "summary", "{http://purl.org/rss/1.0/modules/content/}encoded"))[:TEXT_MAX]
        pub = parse_date(tx("pubDate", "published", A + "published", A + "updated", "{http://purl.org/dc/elements/1.1/}date"))
        src = it.find("source")
        sname = (src.text or "").strip() if src is not None and src.text else ""
        surl = src.get("url", "") if src is not None else ""
        if gn:
            if sname and title.endswith(" - " + sname):
                title = title[: -(len(sname) + 3)]
            dom = host(surl)
        else:
            dom = host(link)
        out.append({"title": title, "link": link, "desc": desc, "pub": pub, "outlet": html.unescape(sname) or dom, "dom": dom})
    return out

def parse_tg(body, handle):
    s = body.decode("utf-8", "replace")
    posts = []
    parts = s.split('tgme_widget_message_wrap')
    for p in parts[1:]:
        m = re.search(r'data-post="([^"]+)"', p)
        if not m:
            continue
        post = m.group(1)
        t = re.search(r'<div class="tgme_widget_message_text[^"]*"[^>]*>(.*?)</div>', p, re.S)
        text = strip_tags(t.group(1)) if t else ""
        tm = re.search(r'<time[^>]*datetime="([^"]+)"', p)
        posts.append({"post": post, "url": "https://t.me/" + post, "text": text, "pub": parse_date(tm.group(1)) if tm else None})
    return posts

def kw_regex(keywords):
    alts = []
    for k in keywords or []:
        k = norm(k).strip()
        if k:
            alts.append(r"\s+".join(re.escape(w) for w in k.split()))
    if not alts:
        return None
    return re.compile(r"(?<!\w)(?:" + "|".join(sorted(set(alts), key=len, reverse=True)) + r")")

STRICT = {  # «по делу» — то же правило, что в сравнении лент 14–21.12 (по заголовку после нормализации)
 "erdogan": r"(?<!emine )(?<!bilal )(?<!necmettin )(?<!esra )(?<!sumeyye )(?<!burak )(erdogan|эрдоган)",
 "fidan": r"hakan fidan|bakan fidan|disisleri bakani fidan|хакан фидан|фидан.{0,40}(мид|министр)|(мид|министр).{0,40}фидан|minister fidan|fidan said|fidan told",
 "guler": r"yasar guler|savunma bakani guler|milli savunma bakani|bakan guler|яшар гюлер|яшар гулер|министр обороны.{0,20}(гюлер|гулер)|defen[cs]e minister.{0,15}guler",
 "kalin": r"ibrahim kalin|mit baskani|калын.{0,40}(мит|разведк)|(мит|разведк).{0,40}калын|intelligence chief kalin",
 "bayraktaroglu": r"bayraktaroglu|байрактароглу",
 "yilmaz": r"cevdet yilmaz|cumhurbaskani yardimcisi yilmaz|джевдет йылмаз|вице-президент.{0,20}йылмаз",
}
def is_relevant(person, text, kwrx):
    n = norm(text)
    if person in STRICT:
        return bool(re.search(STRICT[person], n))
    return bool(kwrx and kwrx.search(n))

def gn_url(query, lang):
    lang = (lang or "tr").lower()
    loc = {"tr": ("tr", "TR", "TR:tr"), "ru": ("ru", "RU", "RU:ru"), "en": ("en-US", "US", "US:en")}.get(lang, ("tr", "TR", "TR:tr"))
    return "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": query, "hl": loc[0], "gl": loc[1], "ceid": loc[2]})

def site_article(u):
    """Текст новости с сайта ведомства (tccb.gov.tr: блок #divContentArea) и дата публикации — фиксируются в items.snippet."""
    status, body, err = http_get(u, timeout=25, retries=2)
    if status != 200:
        return "", None
    s = body.decode("utf-8", "replace")
    m = re.search(r'<div id="divContentArea">(.*?)(?:<p id="blog-browse-all-posts"|<div id="icons_bottom_area_print_share")', s, re.S)
    txt = strip_tags(m.group(1)) if m else ""
    pub = None
    d = re.search(r'<div id="news-detail">.*?<h6>\s*(\d{2})\.(\d{2})\.(\d{4})\s*</h6>', s, re.S)
    if d:
        try:
            pub = dt.datetime(int(d.group(3)), int(d.group(2)), int(d.group(1)), 0, 0, tzinfo=ANK)
        except ValueError:
            pub = None
    return txt[:TEXT_MAX], pub

def add_item(c, stream, person, it, source_id, source_name, run_id, seen, relevant):
    cu = canon_url(it["url"])
    try:
        c.execute("""INSERT INTO items (stream, person, source_id, source_name, url, canon_url, title, snippet, outlet, domain, published_at, first_seen_at, first_run_id, relevant, nt_hash)
                     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                  (stream, person, source_id, source_name, it["url"], cu, it["title"][:400], (it.get("snippet") or "")[:TEXT_MAX], it.get("outlet"), it.get("dom"),
                   iso(it.get("pub")), seen, run_id, int(bool(relevant)), nt_hash(it["title"])))
        return 1
    except sqlite3.IntegrityError:
        return 0

def flog(c, run_id, stream, sid, url, status, n, new, matched, err):
    c.execute("INSERT INTO fetch_log (run_id, stream, source_id, url, status, items_n, new_n, matched_n, error, fetched_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
              (run_id, stream, sid, url, status, n, new, matched, err, iso(now_utc())))

def collect(config_path, runner):
    cfg = json.load(open(config_path, encoding="utf-8"))
    c = db()
    started = now_utc(); seen = iso(started)
    track = [t for t in cfg.get("track", []) if t.get("enabled", True)]
    kwrx = {t["id"]: kw_regex(t.get("keywords")) for t in track}
    cur = c.execute("INSERT INTO runs (started_at, runner) VALUES (?,?)", (seen, runner)); run_id = cur.lastrowid
    c.commit()
    st = {k: [0, 0] for k in ("bp", "tg", "rss", "sites")}
    fetched = new_total = matched_total = 0

    gn_rows = [r for r in cfg.get("rss", []) if r.get("kind") == "google_news" and r.get("enabled", True)]
    bp_jobs = []
    for t in track:
        qs = t.get("gn_query") or []
        if isinstance(qs, str):
            qs = [qs]
        rows = [r for r in gn_rows if r.get("person") == t["id"]]
        if rows:
            for i, r in enumerate(rows):
                q = qs[i] if i < len(qs) else (qs[0] if qs else r.get("query"))
                if q:
                    bp_jobs.append((t, r["id"], r.get("lang", "tr"), q))
        else:
            for i, q in enumerate(qs):
                bp_jobs.append((t, "gn_%s_%d" % (t["id"], i), "tr", q))
    for t, sid, lang, q in bp_jobs:
        url = gn_url(q, lang)
        status, body, err = http_get(url)
        n = new = mt = 0
        if status == 200:
            try:
                items = parse_feed(body, gn=True); n = len(items); fetched += n
                for x in items:
                    rel = is_relevant(t["id"], x["title"], kwrx[t["id"]])
                    mt += rel
                    new += add_item(c, "bp", t["id"], {"url": x["link"], "title": x["title"], "snippet": x["desc"], "pub": x["pub"], "outlet": x["outlet"], "dom": x["dom"]},
                                    sid, "Google News: " + t.get("name_ru", t["id"]), run_id, seen, rel)
                st["bp"][0] += 1
            except Exception as e:
                err = "parse: " + str(e)[:100]; st["bp"][1] += 1
        else:
            st["bp"][1] += 1
        new_total += new; matched_total += mt
        flog(c, run_id, "bp", sid, url, status, n, new, mt, err); c.commit()
        time.sleep(PAUSE_GN)

    for ch in cfg.get("telegram", []):
        if not ch.get("enabled", True):
            continue
        handle = (ch.get("handle") or "").lstrip("@")
        url = "https://t.me/s/" + handle
        status, body, err = http_get(url)
        n = new = mt = 0
        if status == 200:
            try:
                posts = parse_tg(body, handle); n = len(posts)
                if n == 0:
                    err = "нет открытой веб-версии (канал закрыт или без постов)"
                for p in posts:
                    matched = []
                    text = p["text"]
                    for t in track:
                        rx = kwrx[t["id"]]
                        if rx and rx.search(norm(text)):
                            matched.append(t["id"])
                            title = text[:180] + ("…" if len(text) > 180 else "")
                            rel = is_relevant(t["id"], text[:400], rx)
                            mt += rel
                            new += add_item(c, "telegram", t["id"], {"url": p["url"], "title": title or "(без текста)", "snippet": text[:TEXT_MAX], "pub": p["pub"],
                                                                     "outlet": ch.get("name") or handle, "dom": "t.me/" + handle},
                                            ch.get("id") or handle, ch.get("name") or handle, run_id, seen, rel)
                    c.execute("INSERT OR IGNORE INTO tg_posts (post, channel, url, published_at, text, first_seen_at, matched) VALUES (?,?,?,?,?,?,?)",
                              (p["post"], handle, p["url"], iso(p["pub"]), text[:2000], seen, ",".join(matched)))
                st["tg"][0 if n else 1] += 1
            except Exception as e:
                err = "parse: " + str(e)[:100]; st["tg"][1] += 1
        else:
            st["tg"][1] += 1
        new_total += new; matched_total += mt
        flog(c, run_id, "telegram", ch.get("id") or handle, url, status, n, new, mt, err); c.commit()
        time.sleep(PAUSE_TG)

    for r in cfg.get("rss", []):
        if r.get("kind") == "google_news" or not r.get("enabled", True):
            continue
        status, body, err = http_get(r["url"])
        n = new = mt = 0
        if status == 200:
            try:
                items = parse_feed(body); n = len(items); fetched += n
                for x in items:
                    blob = norm(x["title"] + " " + x["desc"])
                    for t in track:
                        rx = kwrx[t["id"]]
                        if rx and rx.search(blob):
                            rel = is_relevant(t["id"], x["title"], rx)
                            mt += rel
                            new += add_item(c, "rss", t["id"], {"url": x["link"], "title": x["title"], "snippet": x["desc"], "pub": x["pub"],
                                                                "outlet": r.get("name"), "dom": host(x["link"]) or host(r["url"])},
                                            r["id"], r.get("name"), run_id, seen, rel)
                st["rss"][0] += 1
            except Exception as e:
                err = "parse: " + str(e)[:100]; st["rss"][1] += 1
        else:
            st["rss"][1] += 1
        new_total += new; matched_total += mt
        flog(c, run_id, "rss", r["id"], r["url"], status, n, new, mt, err); c.commit()
        time.sleep(PAUSE_RSS)

    for s in cfg.get("sites", []):
        if not s.get("enabled", True):
            continue
        if s.get("collect") and s.get("kind") == "html_list":
            status, body, err = http_get(s["url"], timeout=30)
            n = new = mt = 0
            if status == 200:
                links = {}
                for m in re.finditer(r'<a[^>]+href="(/(?:haberler|basin-aciklamalari|konusmalar|mesajlar)/\d+/\d+/[^"#?]+)"[^>]*>(.*?)</a>', body.decode("utf-8", "replace"), re.S):
                    tt = strip_tags(m.group(2))
                    if len(tt) > 15 and m.group(1) not in links:
                        links[m.group(1)] = tt
                n = len(links)
                pu = urllib.parse.urlparse(s["url"])
                base = "%s://%s" % (pu.scheme, pu.netloc)
                pd = s.get("person_default")
                ids = {t["id"] for t in track}
                for path, tt in links.items():
                    u = base + path
                    persons_hit = [t["id"] for t in track if kwrx[t["id"]] and kwrx[t["id"]].search(norm(tt))]
                    if pd in ids and pd not in persons_hit:
                        persons_hit.append(pd)
                    for pid in persons_hit:
                        mt += 1
                        known = c.execute("SELECT id FROM items WHERE stream='sites' AND person=? AND canon_url=?", (pid, canon_url(u))).fetchone()
                        if known is not None:
                            continue
                        body_txt, body_pub = site_article(u)
                        time.sleep(PAUSE_RSS)
                        new += add_item(c, "sites", pid, {"url": u, "title": tt, "snippet": body_txt, "pub": body_pub, "outlet": host(s["url"]), "dom": host(s["url"])},
                                        s["id"], s.get("name"), run_id, seen, True)
                st["sites"][0] += 1
                # дозаполнить зафиксированный текст у записей сайта, где его ещё нет (в т.ч. собранных ранее)
                for row in c.execute("SELECT id, url FROM items WHERE stream='sites' AND (snippet IS NULL OR snippet='')").fetchall():
                    body_txt, body_pub = site_article(row["url"])
                    if body_txt:
                        c.execute("UPDATE items SET snippet=?, published_at=COALESCE(published_at, ?) WHERE id=?", (body_txt, iso(body_pub), row["id"]))
                    time.sleep(PAUSE_RSS)
                c.commit()
            else:
                st["sites"][1] += 1
            new_total += new; matched_total += mt
            flog(c, run_id, "sites", s["id"], s["url"], status, n, new, mt, err); c.commit()
            time.sleep(PAUSE_RSS)
        else:
            last = c.execute("SELECT checked_at FROM probes WHERE site_id=? ORDER BY id DESC LIMIT 1", (s["id"],)).fetchone()
            if last and (now_utc() - parse_date(last[0])).total_seconds() < 20 * 3600:
                continue
            status, body, err = http_get(s["url"], timeout=20, retries=0)
            c.execute("INSERT INTO probes (site_id, url, status, checked_at) VALUES (?,?,?,?)", (s["id"], s["url"], status, iso(now_utc())))
            flog(c, run_id, "probe", s["id"], s["url"], status, 0, 0, 0, err); c.commit()
            time.sleep(PAUSE_RSS)

    fin = now_utc()
    c.execute("""UPDATE runs SET finished_at=?, bp_ok=?, bp_fail=?, tg_ok=?, tg_fail=?, rss_ok=?, rss_fail=?, sites_ok=?, sites_fail=?,
                 fetched_items=?, new_items=?, matched_items=?, note=? WHERE id=?""",
              (iso(fin), st["bp"][0], st["bp"][1], st["tg"][0], st["tg"][1], st["rss"][0], st["rss"][1], st["sites"][0], st["sites"][1],
               fetched, new_total, matched_total, None, run_id))
    c.commit()
    summary = {"run_id": run_id, "started": ank(started), "bp": st["bp"], "tg": st["tg"], "rss": st["rss"], "sites": st["sites"],
               "bp_jobs": len(bp_jobs), "new": new_total, "matched": matched_total}
    print(json.dumps(summary, ensure_ascii=False))
    return c, cfg

def inoreader_block(since_utc):
    """Сводка по Inoreader (A — метки, B — папка Google News) из базы сравнения лент, только чтение."""
    if not LEADERS_DB.exists():
        return {"available": False}
    try:
        lc = sqlite3.connect("file:%s?mode=ro" % LEADERS_DB, uri=True)
        lc.row_factory = sqlite3.Row
        rows = [dict(r) for r in lc.execute("SELECT variant, person, title, outlet, domain, url, published_at, first_seen_at, relevant FROM news_items WHERE variant IN ('A','B') AND first_seen_at >= ?", (since_utc,))]
        lastrun = lc.execute("SELECT MAX(first_seen_at) FROM news_items WHERE variant IN ('A','B')").fetchone()[0]
        lc.close()
        blk = {"available": True, "last_seen_ank": ank(parse_date(lastrun)) if lastrun else None, "variants": {}}
        for v in ("A", "B"):
            vr = [r for r in rows if r["variant"] == v]
            byp = {}
            for r in vr:
                byp[r["person"]] = byp.get(r["person"], 0) + 1
            latest = sorted(vr, key=lambda r: r["first_seen_at"], reverse=True)[:15]
            blk["variants"][v] = {"items": len(vr), "by_person": byp,
                                  "latest": [{"person": r["person"], "title": r["title"][:200], "outlet": r["outlet"] or r["domain"], "url": r["url"],
                                              "published_ank": ank(parse_date(r["published_at"])) if r["published_at"] else None,
                                              "seen_ank": ank(parse_date(r["first_seen_at"]))} for r in latest]}
        return blk
    except Exception as e:
        return {"available": False, "error": str(e)[:100]}

def comparison_block(cfg, d_from, d_to):
    """Таблица сравнения Контур 1 (Inoreader A+B) vs Контур 2 (автономный сборщик) — см. compare_loops.py."""
    try:
        sys.path.insert(0, str(HERE))
        import compare_loops
        order = [t["id"] for t in cfg.get("track", []) if t.get("enabled", True)]
        res = compare_loops.compare(dt.date.fromisoformat(d_from), dt.date.fromisoformat(d_to), order, auto_db=DB)
        names = {t["id"]: t for t in cfg.get("track", [])}
        for row in res["persons"]:
            row["name_ru"] = names.get(row["person"], {}).get("name_ru", row["person"])
            row["name_en"] = names.get(row["person"], {}).get("name_en", row["person"])
        il = res.pop("inoreader_last_seen", None); al = res.pop("auto_last_run", None)
        res["inoreader_last_ank"] = ank(parse_date(il)) if il else None
        res["auto_last_ank"] = ank(parse_date(al)) if al else None
        res["period"] = {"from": d_from, "to": d_to}
        res["available"] = True
        return res
    except Exception as e:
        return {"available": False, "error": str(e)[:160]}

def rating_block(cfg, d_from, d_to):
    """Рейтинг полезности источников Контура 2 (Сайты, RSS, Telegram, X) — см. compare_loops.source_rating."""
    try:
        sys.path.insert(0, str(HERE))
        import compare_loops
        res = compare_loops.source_rating(dt.date.fromisoformat(d_from), dt.date.fromisoformat(d_to), cfg, auto_db=DB)
        res["available"] = True
        return res
    except Exception as e:
        return {"available": False, "error": str(e)[:160]}

STREAM_OUT = {"bp": "bp", "rss": "rss", "telegram": "tg", "x": "x", "sites": "site"}

def person_feeds_block(c, cfg, since, limit=100):
    """Лента сборщика по каждой отслеживаемой персоне: до 100 последних записей с зафиксированным текстом."""
    tg_text = {}
    try:
        for r in c.execute("SELECT url, text FROM tg_posts"):
            tg_text[r["url"]] = r["text"] or ""
    except sqlite3.Error:
        pass
    x_text = {}
    try:
        for r in c.execute("SELECT url, text FROM x_posts"):
            x_text[r["url"]] = r["text"] or ""
    except sqlite3.Error:
        pass
    out = {}
    for t in cfg.get("track", []):
        pid = t["id"]
        q = ("SELECT id, stream, title, snippet, outlet, domain, url, published_at, first_seen_at, relevant FROM items WHERE person=? AND first_seen_at >= ? ")
        order = "ORDER BY COALESCE(published_at, first_seen_at) DESC, id DESC "
        rows = c.execute(q + order + "LIMIT ?", (pid, since, limit)).fetchall()
        # чтобы фильтр по типу источника не был пустым: до 20 последних записей каждого потока, если их нет в общей сотне
        have = {r["id"] for r in rows}
        extra = []
        for st in ("bp", "rss", "telegram", "x", "sites"):
            for r in c.execute(q + "AND stream=? " + order + "LIMIT 20", (pid, since, st)).fetchall():
                if r["id"] not in have:
                    have.add(r["id"]); extra.append(r)
        rows = sorted(list(rows) + extra, key=lambda r: (r["published_at"] or r["first_seen_at"] or "", r["id"]), reverse=True)
        feed = []
        for r in rows:
            txt = r["snippet"] or ""
            if r["stream"] == "telegram" and len(tg_text.get(r["url"], "")) > len(txt):
                txt = tg_text[r["url"]]
            if r["stream"] == "x" and len(x_text.get(r["url"], "")) > len(txt):
                txt = x_text[r["url"]]
            txt = strip_tags(txt)[:TEXT_MAX] if txt else ""
            title = strip_tags(r["title"] or "")
            if r["stream"] == "bp" and txt and norm(txt).startswith(norm(title)[:60]):
                # у Google News в описании только заголовок и название издания — отдельного текста нет
                rest = txt[len(title):].strip(" -–—|") if txt.startswith(title) else ""
                if not rest or norm(rest) == norm(r["outlet"] or "") or len(rest) < 40:
                    txt = ""
            feed.append({"id": r["id"], "title": title, "text": txt, "outlet": r["outlet"] or r["domain"] or "",
                         "stream": STREAM_OUT.get(r["stream"], r["stream"]),
                         "published_ank": ank(parse_date(r["published_at"])) if r["published_at"] else None,
                         "seen_ank": ank(parse_date(r["first_seen_at"])), "relevant": bool(r["relevant"]), "url": r["url"]})
        out[pid] = {"name_ru": t.get("name_ru", pid), "name_en": t.get("name_en", pid), "enabled": t.get("enabled", True),
                    "items": feed}
    return out

def write_stats(c, cfg, stats_path):
    trial = cfg.get("parallel_trial", {})
    d_from = trial.get("from", "2026-12-21")
    since = iso(dt.datetime.combine(dt.date.fromisoformat(d_from), dt.time(0), ANK))
    runs = [dict(r) for r in c.execute("SELECT * FROM runs WHERE finished_at IS NOT NULL ORDER BY id")]
    last = runs[-1] if runs else None
    persons = {t["id"]: t for t in cfg.get("track", [])}
    streams = ["bp", "telegram", "rss", "sites", "x"]
    by_person = {}
    for r in c.execute("SELECT stream, person, COUNT(*) n, SUM(relevant) rel FROM items WHERE first_seen_at >= ? GROUP BY stream, person", (since,)):
        by_person.setdefault(r["person"], {s: {"items": 0, "relevant": 0} for s in streams})
        by_person[r["person"]][r["stream"]] = {"items": r["n"], "relevant": r["rel"] or 0}
    by_stream = {s: {"items": 0, "relevant": 0} for s in streams}
    for r in c.execute("SELECT stream, COUNT(*) n, SUM(relevant) rel FROM items WHERE first_seen_at >= ? GROUP BY stream", (since,)):
        by_stream[r["stream"]] = {"items": r["n"], "relevant": r["rel"] or 0}
    srcs = []
    if last:
        for r in c.execute("SELECT stream, source_id, status, items_n, new_n, matched_n, error FROM fetch_log WHERE run_id=? ORDER BY stream, source_id", (last["id"],)):
            srcs.append(dict(r))
    tg_names = {t["id"]: t for t in cfg.get("telegram", [])}
    rss_names = {t["id"]: t for t in cfg.get("rss", [])}
    site_names = {t["id"]: t for t in cfg.get("sites", [])}
    for s in srcs:
        meta = tg_names.get(s["source_id"]) or rss_names.get(s["source_id"]) or site_names.get(s["source_id"]) or {}
        s["name"] = meta.get("name") or s["source_id"]
    tg_seen = c.execute("SELECT COUNT(*) FROM tg_posts").fetchone()[0]
    probes = [dict(r) for r in c.execute("SELECT site_id, url, status, checked_at FROM probes WHERE id IN (SELECT MAX(id) FROM probes GROUP BY site_id)")]
    for p in probes:
        p["checked_ank"] = ank(parse_date(p["checked_at"]))
    gen = now_utc()
    out = {
        "schema_version": 3,
        "generated_at": iso(gen), "generated_ank": ank(gen),
        "trial": {"from": d_from, "to": trial.get("to", "2026-12-28")},
        "runs_total": len(runs),
        "last_run": ({"id": last["id"], "started_ank": ank(parse_date(last["started_at"])), "finished_ank": ank(parse_date(last["finished_at"])), "runner": last["runner"],
                      "bp_ok": last["bp_ok"], "bp_fail": last["bp_fail"], "tg_ok": last["tg_ok"], "tg_fail": last["tg_fail"],
                      "rss_ok": last["rss_ok"], "rss_fail": last["rss_fail"], "sites_ok": last["sites_ok"], "sites_fail": last["sites_fail"],
                      "new_items": last["new_items"]} if last else None),
        "runs": [{"id": r["id"], "started_ank": ank(parse_date(r["started_at"])), "new_items": r["new_items"],
                  "ok": (r["bp_ok"] or 0) + (r["tg_ok"] or 0) + (r["rss_ok"] or 0) + (r["sites_ok"] or 0),
                  "fail": (r["bp_fail"] or 0) + (r["tg_fail"] or 0) + (r["rss_fail"] or 0) + (r["sites_fail"] or 0)} for r in runs[-48:]],
        "by_stream": by_stream,
        "by_person": {p: dict(v, name_ru=persons.get(p, {}).get("name_ru", p), name_en=persons.get(p, {}).get("name_en", p)) for p, v in by_person.items()},
        "telegram_posts_seen": tg_seen,
        "sources_last_run": srcs,
        "site_probes": probes,
        "comparison": comparison_block(cfg, d_from, trial.get("to", "2026-12-28")),
        "source_rating": rating_block(cfg, d_from, trial.get("to", "2026-12-28")),
        "person_feeds": person_feeds_block(c, cfg, since),
    }
    if not out["comparison"].get("available") and Path(stats_path).exists():
        # на GitHub Actions базы Inoreader нет: сохраняем последнее сравнение, записанное на боксе
        try:
            prev = json.load(open(stats_path, encoding="utf-8")).get("comparison")
            if prev and prev.get("available"):
                out["comparison"] = prev
        except Exception:
            pass
    targets = [Path(stats_path)]
    if Path(stats_path).resolve() == DEFAULT_STATS.resolve():
        # копии вне клона сайта: клон сбрасывается при каждой публикации
        targets += [HERE / "tr_autonomous_stats.json", Path("/workspace/dpgl_out/data/tr_autonomous_stats.json")]
    data = json.dumps(out, ensure_ascii=False, indent=1) + "\n"
    for tp in targets:
        try:
            tp.parent.mkdir(parents=True, exist_ok=True)
            tmp = Path(str(tp) + ".tmp")
            tmp.write_text(data, encoding="utf-8")
            os.replace(tmp, tp)
        except Exception as e:
            print("stats copy failed:", tp, str(e)[:80])
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default=str(DEFAULT_CONFIG))
    ap.add_argument("--stats", default=str(DEFAULT_STATS))
    ap.add_argument("--no-stats", action="store_true")
    ap.add_argument("--stats-only", action="store_true", help="только пересобрать сводку")
    ap.add_argument("--runner", default=os.environ.get("TR_AUTO_RUNNER", "box"))
    a = ap.parse_args()
    lock = open(HERE / "collect.lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        print("уже выполняется"); return 0
    if a.stats_only:
        c = db(); cfg = json.load(open(a.config, encoding="utf-8"))
    else:
        c, cfg = collect(a.config, a.runner)
    if not a.no_stats:
        out = write_stats(c, cfg, a.stats)
        print("stats:", a.stats, "runs", out["runs_total"], "by_stream", json.dumps(out["by_stream"]))
    return 0

if __name__ == "__main__":
    sys.exit(main())
