// Safe storage: in-app browsers (Telegram, Instagram...), private mode and blocked cookies can THROW
// on any localStorage access. Before 28.11.2026 that stopped the whole script: no timer, no motto, empty first tab.
const dpglStore = (function () {
    let ls = null;
    try { ls = window.localStorage; ls.getItem('dpgl-probe'); } catch (e) { ls = null; }
    const mem = {};
    return {
        get(k) {
            try { if (ls) return ls.getItem(k); } catch (e) {}
            return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null;
        },
        set(k, v) {
            mem[k] = String(v);
            try { if (ls) ls.setItem(k, v); } catch (e) {}
        }
    };
})();

// UI language (RU default, EN ready; dictionary in i18n.js). ?lang= wins over the remembered choice.
const dpglI18n = window.dpglI18n || { lang: 'ru', T: k => k, pick: o => o && (o.ru || o) };
function T(key, vars) { return dpglI18n.T(key, vars); }

(function resolveLang() {
    let langs = ['ru'], def = 'ru';
    try { const d = JSON.parse(document.getElementById('dpgl-countries').textContent); langs = d.languages || langs; def = d.default_lang || def; } catch (e) {}
    let wanted = null;
    try { wanted = new URL(window.location.href).searchParams.get('lang'); } catch (e) {}
    if (wanted && langs.indexOf(wanted) >= 0) dpglStore.set('dpgl-lang', wanted);   // an explicit ?lang= link is remembered
    else wanted = dpglStore.get('dpgl-lang');
    dpglI18n.lang = (wanted && langs.indexOf(wanted) >= 0) ? wanted : def;
    dpglI18n.languages = langs;
    dpglI18n.defaultLang = def;
})();

const REFRESH_INTERVAL = 30 * 60;
// Wall-clock deadline instead of "one tick = one second": phones freeze timers when the screen is off
// or the tab is in the background, a tick counter then stays frozen/stale.
let refreshDeadline = Date.now() + REFRESH_INTERVAL * 1000;

const IFRAME_WATCHDOG_MS = 15000;

function loadIframe(iframe) {
    if (!iframe) return;
    if (!iframe.getAttribute('src') && iframe.dataset.src) {
        iframe.removeAttribute('data-loaded');
        iframe.dataset.tries = '0';
        iframe.src = iframe.dataset.src;
        watchIframe(iframe);
    }
}

// If an embedded feed has not reported "load" within 15 s (flaky mobile network), retry once with a cache-buster.
function watchIframe(iframe) {
    window.setTimeout(() => {
        if (iframe.getAttribute('data-loaded') === '1') return;
        retryIframe(iframe);
    }, IFRAME_WATCHDOG_MS);
}

function retryIframe(iframe) {
    const tries = parseInt(iframe.dataset.tries || '0', 10);
    if (tries >= 2 || !iframe.getAttribute('src')) return;
    iframe.dataset.tries = String(tries + 1);
    iframe.removeAttribute('data-loaded');
    bustIframe(iframe);
    watchIframe(iframe);
}

function bustIframe(iframe) {
    // Reload without extra URL params: Inoreader shows unknown params (e.g. t=timestamp) in the feed title.
    const clean = (iframe.dataset.src || iframe.src || '').replace(/[&?]t=\d+/, '');
    if (!clean) return;
    iframe.src = 'about:blank';
    setTimeout(() => { iframe.src = clean; }, 60);
}

function renderCountdown(sec) {
    const el = document.getElementById('countdown');
    if (!el) return;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    el.textContent = `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
}

function updateTimer() {
    let left = Math.ceil((refreshDeadline - Date.now()) / 1000);
    if (left > REFRESH_INTERVAL) {          // device clock moved backwards
        refreshDeadline = Date.now() + REFRESH_INTERVAL * 1000;
        left = REFRESH_INTERVAL;
    }
    if (left <= 0) {
        refreshAllIframes();
        refreshDeadline = Date.now() + REFRESH_INTERVAL * 1000;
        left = REFRESH_INTERVAL;
    }
    renderCountdown(left);
}

function refreshAllIframes() {
    document.querySelectorAll('iframe[src]').forEach(iframe => {
        iframe.removeAttribute('data-loaded');
        iframe.dataset.tries = '0';
        bustIframe(iframe);
        watchIframe(iframe);
    });
}

function openTab(evt, tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));

    const tab = document.getElementById(tabId);
    tab.classList.add('active');
    const btn = (evt && (evt.currentTarget || evt.target)) || null;
    if (btn && btn.classList) btn.classList.add('active');

    const iframe = tab.querySelector('iframe');
    if (iframe) {
        loadIframe(iframe);
        // a tab whose feed never finished loading gets another try when opened
        if (iframe.getAttribute('src') && iframe.getAttribute('data-loaded') !== '1') retryIframe(iframe);
    }
    document.dispatchEvent(new CustomEvent('dpgl-tab-opened', { detail: { id: tabId } }));
}

// Initial load FIRST: nothing below may prevent the default tab and the timer from starting.
(function bootFeedAndTimer() {
    document.querySelectorAll('iframe').forEach(f => {
        f.addEventListener('load', () => { if (f.getAttribute('src')) f.setAttribute('data-loaded', '1'); });
    });
    const first = document.querySelector('.tab-content.active iframe');
    if (first && first.getAttribute('src')) {
        // src is already in the HTML (starts loading before JS): only watch it
        first.dataset.tries = '0';
        watchIframe(first);
    } else {
        loadIframe(first);
    }
    renderCountdown(REFRESH_INTERVAL);
    setInterval(updateTimer, 1000);
    const resync = () => {
        updateTimer();
        const act = document.querySelector('.tab-content.active iframe');
        if (act && !act.getAttribute('src')) loadIframe(act);
        else if (act && act.getAttribute('data-loaded') !== '1') retryIframe(act);
    };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resync(); });
    window.addEventListener('pageshow', resync);
    window.addEventListener('online', resync);
    window.addEventListener('focus', updateTimer);
})();

// Theme toggle
try {
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
        if (dpglStore.get('theme') === 'dark') {
            document.body.classList.add('dark');
            themeBtn.textContent = '☀️';
        }
        themeBtn.addEventListener('click', () => {
            document.body.classList.toggle('dark');
            const isDark = document.body.classList.contains('dark');
            themeBtn.textContent = isDark ? '☀️' : '🌙';
            dpglStore.set('theme', isDark ? 'dark' : 'light');
        });
    }
} catch (e) {}

let reloadingForUpdate = false;
let sessionStamp = null;

function reloadForUpdate() {
    if (reloadingForUpdate) return;
    reloadingForUpdate = true;
    window.location.reload();
}

async function shellStamp() {
    const files = ['./index.html', './style.css', './script.js'];
    const parts = [];
    for (const file of files) {
        const response = await fetch(file, { cache: 'no-store' });
        if (!response.ok) return null;
        parts.push(await response.text());
    }
    const text = parts.join('\n');
    if (!crypto.subtle) return String(text.length);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function reloadIfShellChanged() {
    if (reloadingForUpdate) return;
    try {
        const stamp = await shellStamp();
        if (!stamp) return;
        if (sessionStamp === null) {
            sessionStamp = stamp;
            return;
        }
        if (stamp !== sessionStamp) reloadForUpdate();
    } catch (e) {}
}

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
        if (!event.data || event.data.type !== 'dpgl-reload') return;
        reloadForUpdate();
    });

    navigator.serviceWorker.register('./sw.js').then(registration => {
        const checkForUpdate = () => {
            registration.update().catch(() => {});
            reloadIfShellChanged();
        };
        checkForUpdate();
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') checkForUpdate();
        });
        setInterval(checkForUpdate, 30 * 60 * 1000);
    }).catch(() => {});
}

// Slowly drifting, horizontal-only collision-bouncing buttons (single-row height preserved)
try { (function initFloatingButtons() {
    const MIN_WIDTH = 700;
    const PAD = 6;
    const GAP = 6;
    const MIN_SPEED = 14; // px/sec
    const MAX_SPEED = 22; // px/sec

    const navs = Array.from(document.querySelectorAll('.tabs-nav'));
    if (!navs.length) return;

    const toggleBtn = document.getElementById('float-toggle');
    let enabled = dpglStore.get('dpgl-float-buttons') !== 'off';
    let active = false;
    let rafId = null;
    let lastTime = 0;
    let arenas = [];

    function updateToggleUi() {
        if (!toggleBtn) return;
        toggleBtn.textContent = enabled ? '⏸' : '▶';
        toggleBtn.title = enabled ? T('float_off') : T('float_on');
        toggleBtn.setAttribute('aria-label', toggleBtn.title);
    }

    function teardown() {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        arenas.forEach(arena => {
            arena.nav.classList.remove('floating-arena');
            arena.nav.style.height = '';
            arena.items.forEach(item => {
                item.el.classList.remove('floating-btn');
                item.el.style.transform = '';
                item.el.style.top = '';
            });
        });
        arenas = [];
        active = false;
    }

    function buildArena(nav) {
        const els = Array.from(nav.querySelectorAll('.tab-btn')).filter(el => !el.hidden); // hidden «Рейтинг источников» (country without ranking) does not drift
        if (!els.length) return null;

        // Measure natural single-row height and button positions before absolute positioning
        const navRect = nav.getBoundingClientRect();
        const rects = els.map(el => el.getBoundingClientRect());
        const naturalHeight = Math.ceil(navRect.height);
        const W = nav.clientWidth;

        // If buttons already fill almost the entire row width, skip floating in this bar
        const totalButtonsW = rects.reduce((sum, r) => sum + Math.ceil(r.width), 0) + GAP * (els.length - 1) + PAD * 2;
        if (totalButtonsW >= W - 12) return null;

        nav.classList.add('floating-arena');
        nav.style.height = naturalHeight + 'px';

        // Place buttons left-to-right with even breathing room across the row
        const freeSpace = W - totalButtonsW;
        const extraStep = freeSpace / (els.length + 1);
        let cursor = PAD + extraStep;

        const items = [];
        els.forEach((el, idx) => {
            const w = Math.ceil(rects[idx].width);
            const h = Math.ceil(rects[idx].height);
            const topPx = Math.round((naturalHeight - h) / 2);

            el.classList.add('floating-btn');
            el.style.top = topPx + 'px';

            const x = cursor;
            cursor += w + GAP + extraStep;

            const dir = idx % 2 === 0 ? 1 : -1;
            const speed = MIN_SPEED + Math.random() * (MAX_SPEED - MIN_SPEED);
            const item = {
                el, w, x,
                vx: dir * speed,
                paused: false
            };

            el._floatItem = item;
            if (!el._floatBound) {
                el._floatBound = true;
                el.addEventListener('mouseenter', () => { if (el._floatItem) el._floatItem.paused = true; });
                el.addEventListener('mouseleave', () => { if (el._floatItem) el._floatItem.paused = false; });
                el.addEventListener('focus', () => { if (el._floatItem) el._floatItem.paused = true; });
                el.addEventListener('blur', () => { if (el._floatItem) el._floatItem.paused = false; });
            }

            items.push(item);
        });

        items.forEach(it => {
            it.el.style.transform = `translate3d(${it.x.toFixed(2)}px, 0, 0)`;
        });

        return { nav, items };
    }

    function step(now) {
        if (!active) return;
        const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
        lastTime = now;

        for (const arena of arenas) {
            const W = arena.nav.clientWidth;
            const items = arena.items;

            // Move horizontally only and bounce off left/right edges
            for (const it of items) {
                if (it.paused) continue;
                it.x += it.vx * dt;
                if (it.x <= PAD) {
                    it.x = PAD;
                    it.vx = Math.abs(it.vx);
                } else if (it.x + it.w >= W - PAD) {
                    it.x = Math.max(PAD, W - PAD - it.w);
                    it.vx = -Math.abs(it.vx);
                }
            }

            // Adjacent 1D elastic collisions (buttons stay ordered left-to-right, never overlap)
            for (let i = 0; i < items.length - 1; i++) {
                const a = items[i];
                const b = items[i + 1];
                const overlap = (a.x + a.w + GAP) - b.x;
                if (overlap > 0) {
                    if (a.paused && !b.paused) {
                        b.x = Math.min(W - PAD - b.w, a.x + a.w + GAP);
                        b.vx = Math.abs(b.vx);
                    } else if (b.paused && !a.paused) {
                        a.x = Math.max(PAD, b.x - GAP - a.w);
                        a.vx = -Math.abs(a.vx);
                    } else if (!a.paused && !b.paused) {
                        a.x = Math.max(PAD, a.x - overlap * 0.5);
                        b.x = Math.min(W - PAD - b.w, b.x + overlap * 0.5);
                        const tmp = a.vx;
                        a.vx = b.vx;
                        b.vx = tmp;
                        if (a.vx > b.vx) {
                            a.vx = -Math.abs(a.vx);
                            b.vx = Math.abs(b.vx);
                        }
                    }
                }
            }

            for (const it of items) {
                it.el.style.transform = `translate3d(${it.x.toFixed(2)}px, 0, 0)`;
            }
        }

        rafId = requestAnimationFrame(step);
    }

    function start() {
        teardown();
        if (!enabled || window.innerWidth < MIN_WIDTH) return;
        arenas = navs.map(buildArena).filter(Boolean);
        if (!arenas.length) return;
        active = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
    }

    updateToggleUi();
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            enabled = !enabled;
            dpglStore.set('dpgl-float-buttons', enabled ? 'on' : 'off');
            updateToggleUi();
            document.dispatchEvent(new CustomEvent('dpgl-motion-toggle', { detail: { enabled } }));
            if (enabled) start(); else teardown();
        });
    }

    // multi-country home: the feed tabs were replaced for another country -> rebuild the drifting arena at once
    document.addEventListener('dpgl-feeds-changed', () => { if (enabled) start(); else teardown(); });
    document.addEventListener('dpgl-lang-changed', () => { updateToggleUi(); if (enabled) start(); else teardown(); });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (enabled) start(); else teardown();
        }, 180);
    });

    // Start right away as soon as DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})(); } catch (e) { if (window.console) console.warn("dpgl init failed", e); }

// Multi-country home (11.12.2026): the country list, feeds, «Рейтинг источников» and the RU/EN texts come from the registry
// countries.json (inlined by build_home.py as #dpgl-countries) and from i18n.js. The script never builds feed URLs itself,
// so a future own collector (Go) is just another feed_provider with ready embed_url values. No t= params, ever.
const dpglCountries = (function initCountries() {
    let data = null;
    try { data = JSON.parse(document.getElementById('dpgl-countries').textContent); } catch (e) { data = null; }
    const api = { data, current: null, select: null, setCountry: function () { return false; }, menu: function () { return []; } };
    if (!data || !data.countries || !data.countries.length) return api;

    const select = document.getElementById('country-select');
    const tabsNav = document.getElementById('feed-tabs');
    const pill = document.getElementById('country-tab');
    const main = document.getElementById('country-tab-main');
    const area = document.querySelector('.content-area');
    const rank = document.getElementById('ranking-link');
    if (!select || !tabsNav || !pill || !main || !area) return api;
    api.select = select;

    const pick = o => dpglI18n.pick(o);
    const byCode = code => data.countries.find(c => c.code === code) || null;
    const primaryOf = c => c.feeds.find(f => f.primary && f.group !== 'persons') || c.feeds.find(f => f.group !== 'persons') || null;
    const inMenu = c => c.status === 'active' || c.status === 'vts_partner' || c.feeds.length > 0 || (data.include_queued && c.status === 'queued');
    const EMPTY_ID = 'country-empty';

    // menu: the default country first, the rest alphabetical in the interface language (re-sorted on language change)
    api.menu = function () {
        const coll = new Intl.Collator(dpglI18n.lang, { sensitivity: 'base' });
        const items = data.countries.filter(inMenu);
        return items.filter(c => c.code === data.default)
            .concat(items.filter(c => c.code !== data.default).sort((a, b) => coll.compare(pick(a.names), pick(b.names))));
    };

    function renderMenu() {
        select.textContent = '';
        api.menu().forEach(c => {
            const o = document.createElement('option');
            o.value = c.code;
            o.textContent = pick(c.names);
            select.appendChild(o);
        });
        if (api.current) select.value = api.current;
    }

    function pillLabel(country) { return pick(country.label || country.names); }

    // the label part of the split pill works like the old «Turkiye» tab: one click shows the country's primary feed
    function showPrimary(evt) {
        const id = main.dataset.feed;
        if (!id) return;
        openTab(evt, id);
        pill.classList.add('active');
    }
    main.addEventListener('click', showPrimary);

    function buildPlaceholder(country, pane) {
        pane.textContent = '';
        const box = document.createElement('div');
        box.className = 'country-empty';
        const h = document.createElement('h2');
        h.textContent = T('ph_title', { country: pick(country.names) });
        const p = document.createElement('p');
        p.textContent = T('ph_text');
        box.appendChild(h);
        box.appendChild(p);
        const actions = document.createElement('div');
        actions.className = 'country-empty-actions';
        if (country.vts_url) {
            const a = document.createElement('a');
            a.className = 'ph-link ph-link-main';
            a.href = country.vts_url;
            a.textContent = T('ph_vts', { country: pick(country.names) });
            actions.appendChild(a);
        } else {
            const n = document.createElement('p');
            n.className = 'country-empty-note';
            n.textContent = T('ph_vts_none');
            box.appendChild(n);
        }
        if (country.hub_url) {
            const a = document.createElement('a');
            a.className = 'ph-link';
            a.href = country.hub_url;
            a.textContent = T('ph_hub');
            actions.appendChild(a);
        }
        if (actions.children.length) box.appendChild(actions);
        pane.appendChild(box);
    }

    function renderFeeds(country) {
        const prim = primaryOf(country);
        Array.from(tabsNav.children).forEach(el => { if (el !== pill && el !== rank && !el.hasAttribute('data-keep')) el.remove(); });
        Array.from(area.children).forEach(el => { if (!el.hasAttribute('data-keep')) el.remove(); });   // «Что нового» pane stays
        main.textContent = pillLabel(country);
        main.dataset.feed = prim ? prim.id : EMPTY_ID;
        document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
        pill.classList.add('active');
        if (!prim) {
            // no feeds yet (VTS partner): a helpful card instead of a blank iframe
            const pane = document.createElement('div');
            pane.id = EMPTY_ID;
            pane.className = 'tab-content active';
            buildPlaceholder(country, pane);
            area.appendChild(pane);
            return;
        }
        country.feeds.filter(f => f !== prim && f.group !== 'persons').forEach(f => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tab-btn';
            btn.textContent = f.label;
            btn.addEventListener('click', evt => openTab(evt, f.id));
            tabsNav.insertBefore(btn, rank || null);
        });
        country.feeds.forEach(f => {
            const pane = document.createElement('div');
            pane.id = f.id;
            pane.className = 'tab-content' + (f === prim ? ' active' : '');
            const frame = document.createElement('iframe');
            frame.title = pick(f.title);
            frame.dataset.src = f.url;
            if (f === prim) frame.src = f.url;   // URL comes ready from the registry; never add t=
            frame.addEventListener('load', () => { if (frame.getAttribute('src')) frame.setAttribute('data-loaded', '1'); });
            pane.appendChild(frame);
            area.appendChild(pane);
        });
        // phones: the feed row scrolls sideways, so the partner's «ВТС Турции: <страна>» link is repeated above its feed
        if (countryVts && country.vts_url && country.code !== data.default) {
            const pp = document.getElementById(prim.id);
            if (pp) {
                const bar = document.createElement('div');
                bar.className = 'country-vts-inline';
                const a = document.createElement('a');
                a.className = 'tab-btn ranking-link';
                a.href = country.vts_url;
                a.textContent = T('ph_vts', { country: pick(country.names) });
                bar.appendChild(a);
                pp.insertBefore(bar, pp.firstChild);
            }
        }
        const first = area.querySelector('.tab-content.active iframe');
        if (first && first.getAttribute('src')) { first.dataset.tries = '0'; watchIframe(first); }
    }

    // partner country that has its own feed: its «ВТС Турции: <страна>» link (formerly on the placeholder card) is a button in the feed row
    const countryVts = document.getElementById('country-vts-link');
    function renderCountryVts(country) {
        if (!countryVts) return;
        const hasFeed = country.feeds.some(f => f.group !== 'persons');
        if (hasFeed && country.vts_url && country.code !== data.default) {
            countryVts.href = country.vts_url;
            countryVts.textContent = T('ph_vts', { country: pick(country.names) });
            countryVts.hidden = false;
        } else {
            countryVts.removeAttribute('href');
            countryVts.hidden = true;
        }
    }


    const countryEnc = document.getElementById('country-encyclopedia-link');
    const ENCYCLOPEDIA_READY = { tr: 'news_letter/COUNTRIES/TR.html' };
    function renderCountryEncyclopedia(country) {
        if (!countryEnc) return;
        countryEnc.href = ENCYCLOPEDIA_READY[country.code] || 'news_letter/COUNTRIES/index.html';
    }

    // «Силовой блок»: вход только со страницы страны; кнопка видна лишь для стран с готовой страницей
    const countrySec = document.getElementById('country-security-link');
    const SECURITY_READY = { tr: 'news_letter/SECURITY/TR.html' };
    const trSourcesLink = document.getElementById('tr-sources-link');
    function renderTrSourcesLink(country) { if (trSourcesLink) trSourcesLink.hidden = country.code !== 'tr'; }

    function renderCountrySecurity(country) {
        if (!countrySec) return;
        if (SECURITY_READY[country.code]) {
            countrySec.href = SECURITY_READY[country.code];
            countrySec.hidden = false;
        } else {
            countrySec.removeAttribute('href');
            countrySec.hidden = true;
        }
    }

    // «Интересы» (19.12.2026): dropdown in the sections row next to «О стране» / «Силовой блок». Data per country
    // (data.interests, from interests_nav.json via build_home.py): the overview page and every direction (#slug).
    // A country without an interests page has no dropdown (same as «Силовой блок»).
    const interestsTab = document.getElementById('interests-tab');
    const interestsSel = document.getElementById('interests-select');
    const interestsLabel = document.getElementById('interests-label');
    const interestsData = data.interests || {};
    function renderInterests(country) {
        if (!interestsTab || !interestsSel) return;
        const nd = country && interestsData[country.code];
        if (interestsLabel) interestsLabel.textContent = T('interests_label');
        interestsSel.textContent = '';
        if (!nd || !nd.page || !(nd.items || []).length) { interestsTab.hidden = true; return; }
        const add = (value, text, extra) => { const o = document.createElement('option'); o.value = value; o.textContent = text; if (extra) extra(o); interestsSel.appendChild(o); };
        add('', T('interests_label'), o => { o.disabled = true; o.hidden = true; });
        add(nd.page, T('interests_all'));
        nd.items.forEach(it => add(it.href, pick(it.label)));
        interestsSel.value = '';
        interestsSel.setAttribute('aria-label', T('interests_aria'));
        interestsTab.setAttribute('aria-label', T('interests_aria'));
        interestsTab.hidden = false;
    }
    if (interestsSel) {
        interestsSel.addEventListener('change', () => {
            const v = interestsSel.value;
            if (v) window.location.href = v;
        });
        window.addEventListener('pageshow', () => { interestsSel.value = ''; });
    }

    function renderRanking(country) {
        if (!rank) return;
        if (country.ranking_url) {
            rank.href = country.ranking_url;
            rank.hidden = false;
        } else {
            rank.removeAttribute('href');
            rank.hidden = true;
        }
    }

    // «Первые лица» / Key officials: one dropdown in the feed row instead of per-person buttons. The list comes from
    // persons.json (inlined by build_home.py as data.persons). A person with a feed opens that feed; without one a card
    // with the name, the post and news-search links opens (no per-person feeds are created for other countries).
    const personsTab = document.getElementById('persons-tab');
    const personsSel = document.getElementById('persons-select');
    const personsLabel = document.getElementById('persons-label');
    const personsData = data.persons || {};
    let personsPane = null;
    function personsOf(country) { return personsData[country.code] || null; }
    // «Источники» → «Отслеживать» (21.12.2026, Турция): активные лица из track в data/tr_sources.json
    // (или из правок пользователя на tr/sources.html, сохранённых в localStorage) определяют состав списка «Первые лица».
    // Ленты Inoreader лиц не меняются: лицо с прежней лентой открывает ту же вкладку; у нового лица с меткой Inoreader
    // лента строится по метке; без метки — карточка с поиском новостей. Если конфиг недоступен — прежний список из persons.json.
    const TR_SRC_KEY = 'dpgl-tr-sources-v1';
    let trTrack = null;
    function trLocalCfg() {
        try { const s = localStorage.getItem(TR_SRC_KEY); if (!s) return null; const o = JSON.parse(s); return o && Array.isArray(o.track) ? o : null; } catch (e) { return null; }
    }
    function trTagPane(t) {
        const id = 'pf-tr-src-' + String(t.id).replace(/[^a-z0-9_-]/gi, '');
        if (!document.getElementById(id)) {
            const url = 'https://www.inoreader.com/stream/user/1003999326/tag/' + encodeURIComponent(t.inoreader_tag) + '/view/html?l=https%3A%2F%2Fdpgl77.github.io%2Fdpgl_news%2Fimg%2Fdpgl77-white-bg-1024.jpg&cs=m';
            const pane = document.createElement('div'); pane.id = id; pane.className = 'tab-content';
            const fr = document.createElement('iframe'); fr.title = 'Inoreader: ' + t.inoreader_tag; fr.setAttribute('data-src', url);
            pane.appendChild(fr); area.appendChild(pane);
        }
        return id;
    }
    function trApplyTrack(pd) {
        const cfg = trLocalCfg() || trTrack;
        if (!cfg || !Array.isArray(cfg.track)) return pd;
        const base = (pd && pd.items) || [];
        const byId = {}; base.forEach(p => { byId[p.id] = p; });
        const items = [];
        cfg.track.forEach(t => {
            if (!t || !t.id || t.enabled === false) return;
            const b = byId[t.id];
            const it = b ? Object.assign({}, b) : { id: t.id, role: t.role || 'other' };
            it.name = { ru: t.name_ru || (b && b.name && b.name.ru) || t.id, en: t.name_en || (b && b.name && b.name.en) || t.name_ru || t.id };
            it.title = { ru: t.role_ru != null ? t.role_ru : ((b && b.title && b.title.ru) || ''), en: t.role_en != null ? t.role_en : ((b && b.title && b.title.en) || '') };
            if (!it.feed && t.feed_id && document.getElementById(t.feed_id)) it.feed = t.feed_id;
            if (!it.feed && t.inoreader_tag) it.feed = trTagPane(t);
            items.push(it);
        });
        return { items: items, all: pd ? pd.all : null };
    }
    personsOf = function (country) {
        const pd = personsData[country.code] || null;
        return country.code === 'tr' ? trApplyTrack(pd) : pd;
    };
    function trRefreshPersons() {
        const c = byCode(api.current);
        if (!c || c.code !== 'tr') return;
        const keep = personsSel ? personsSel.value : '';
        renderPersons(c, keep);
    }
    fetch('data/tr_sources.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(o => { if (o && Array.isArray(o.track)) { trTrack = o; trRefreshPersons(); } }).catch(() => {});
    window.addEventListener('storage', ev => { if (ev.key === TR_SRC_KEY || ev.key === null) trRefreshPersons(); });
    try { if (window.BroadcastChannel) { const bc = new BroadcastChannel('dpgl-tr-sources'); bc.onmessage = () => trRefreshPersons(); } } catch (e) {}
    window.addEventListener('pageshow', () => trRefreshPersons());
    function newsQuery(p) { return encodeURIComponent('"' + (p.name.en || pick(p.name)) + '"'); }
    function buildPersonCard(pane, p) {
        pane.textContent = '';
        const box = document.createElement('div');
        box.className = 'country-empty person-card';
        const h = document.createElement('h2'); h.textContent = pick(p.name);
        const t = document.createElement('p'); t.textContent = pick(p.title);
        const actions = document.createElement('div'); actions.className = 'country-empty-actions';
        [['pc_google', 'https://news.google.com/search?q=' + newsQuery(p) + '&hl=' + dpglI18n.lang],
         ['pc_yandex', 'https://yandex.ru/news/search?text=' + newsQuery(p)]].forEach(x => {
            const a = document.createElement('a');
            a.className = 'ph-link ph-link-main';
            a.href = x[1]; a.target = '_blank'; a.rel = 'noopener noreferrer';
            a.textContent = T(x[0]);
            actions.appendChild(a);
        });
        box.appendChild(h); box.appendChild(t); box.appendChild(actions);
        pane.appendChild(box);
    }
    function personPane(country, p) {
        if (p.feed) return p.feed;
        const id = 'pc-' + country.code + '-' + p.id;
        let pane = document.getElementById(id);
        if (!pane) {
            pane = document.createElement('div');
            pane.id = id;
            pane.className = 'tab-content person-card-pane';
            area.appendChild(pane);
        }
        buildPersonCard(pane, p);
        return id;
    }
    function renderPersons(country, keep) {
        if (!personsTab || !personsSel) return;
        const pd = personsOf(country);
        personsSel.textContent = '';
        if (personsLabel) personsLabel.textContent = T('persons_label');
        if (!pd || !(pd.items || []).length) { personsTab.hidden = true; personsTab.classList.remove('active'); personsPane = null; return; }
        const add = (value, text, extra) => { const o = document.createElement('option'); o.value = value; o.textContent = text; if (extra) extra(o); personsSel.appendChild(o); };
        add('', T('persons_label'), o => { o.disabled = true; o.hidden = true; });
        pd.items.forEach(p => add(p.id, pick(p.name) + ' — ' + pick(p.title)));
        if (pd.all) add('__all', T('persons_all'));
        personsSel.setAttribute('aria-label', T('persons_aria'));
        personsTab.setAttribute('aria-label', T('persons_aria'));
        personsTab.hidden = false;
        if (keep && Array.from(personsSel.options).some(o => o.value === keep)) personsSel.value = keep; else { personsSel.value = ''; personsPane = null; personsTab.classList.remove('active'); }
    }
    if (personsSel) {
        personsSel.addEventListener('change', evt => {
            const country = byCode(api.current), pd = country && personsOf(country), v = personsSel.value;
            if (!pd || !v) return;
            let id = null;
            if (v === '__all') id = pd.all && pd.all.feed;
            else { const p = pd.items.find(x => x.id === v); if (p) id = personPane(country, p); }
            if (!id || !document.getElementById(id)) return;
            personsPane = id;
            openTab({ currentTarget: personsTab }, id);
        });
        document.addEventListener('dpgl-tab-opened', evt => {
            if (personsPane && evt.detail && evt.detail.id !== personsPane) { personsPane = null; personsSel.value = ''; personsTab.classList.remove('active'); }
        });
    }

    api.setCountry = function (code, opts) {
        const country = byCode(code);
        if (!country) return false;
        const o = opts || {};
        const changed = api.current !== country.code;
        api.current = country.code;
        if (!Array.from(select.options).some(op => op.value === country.code)) renderMenu();
        select.value = country.code;
        renderRanking(country);
        renderCountryVts(country);
        renderCountryEncyclopedia(country);
        renderCountrySecurity(country);
        renderTrSourcesLink(country);
        renderInterests(country);
        if (changed && !o.initial) {
            renderFeeds(country);
            renderPersons(country);
            document.dispatchEvent(new CustomEvent('dpgl-feeds-changed', { detail: { country: country.code } }));
        }
        if (o.persist !== false) {
            dpglStore.set('dpgl-country', country.code);
            try {
                const url = new URL(window.location.href);
                if (country.code === data.default) url.searchParams.delete('c'); else url.searchParams.set('c', country.code);
                window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
            } catch (e) {}
        }
        return true;
    };

    // language switched: re-sort the menu, relabel the pill, feed titles and the placeholder card (feeds themselves stay)
    api.relabel = function () {
        renderMenu();
        const country = byCode(api.current);
        if (!country) return;
        const keepPerson = personsSel ? personsSel.value : '';
        const cardWasOpen = personsPane && personsPane.indexOf('pc-') === 0;
        renderPersons(country, keepPerson);
        renderInterests(country);
        if (cardWasOpen) {
            const pd = personsOf(country), p = pd && pd.items.find(x => x.id === keepPerson);
            if (p) { const pane = document.getElementById(personsPane); if (pane) buildPersonCard(pane, p); }
        }
        main.textContent = pillLabel(country);
        country.feeds.forEach(f => {
            const pane = document.getElementById(f.id);
            const fr = pane && pane.querySelector('iframe');
            if (fr) fr.title = pick(f.title);
        });
        const empty = document.getElementById(EMPTY_ID);
        if (empty) buildPlaceholder(country, empty);
        renderCountryVts(country);
        document.querySelectorAll('.country-vts-inline a').forEach(a => { a.textContent = T('ph_vts', { country: pick(country.names) }); });
    };
    document.addEventListener('dpgl-lang-changed', api.relabel);

    select.addEventListener('change', () => api.setCountry(select.value));

    // the HTML already shows the default country; a ?c= link or the remembered choice switches after load
    api.current = data.default;
    renderCountryVts(byCode(data.default));
    renderMenu();
    renderPersons(byCode(data.default));
    renderTrSourcesLink(byCode(data.default));
    renderInterests(byCode(data.default));
    let wanted = null;
    try { wanted = new URL(window.location.href).searchParams.get('c'); } catch (e) {}
    wanted = (wanted && byCode(wanted) && inMenu(byCode(wanted))) ? wanted : dpglStore.get('dpgl-country');
    if (wanted && wanted !== data.default && byCode(wanted) && inMenu(byCode(wanted))) api.setCountry(wanted, { persist: false });
    return api;
})();

// Language switcher RU | EN: texts marked data-i18n / data-i18n-aria / data-i18n-title, <html lang>, document title,
// country menu (sorted per language), the pill label, placeholder card; then the drifting row is rebuilt (widths change).
const dpglLang = (function initLanguage() {
    const box = document.getElementById('lang-switch');
    const api = { set: null };
    const staticTexts = () => {
        document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = T(el.getAttribute('data-i18n')); });
        document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', T(el.getAttribute('data-i18n-aria'))); });
        document.querySelectorAll('[data-i18n-title]').forEach(el => { el.setAttribute('title', T(el.getAttribute('data-i18n-title'))); });
        const h1 = document.querySelector('header.top h1.motto');
        if (h1) h1.setAttribute('aria-label', T('site_motto_aria'));
        document.documentElement.lang = dpglI18n.lang;
        document.title = T('doc_title');
    };
    function paintButtons() {
        if (!box) return;
        box.querySelectorAll('.lang-btn').forEach(b => {
            const on = b.getAttribute('data-lang') === dpglI18n.lang;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }
    api.set = function (lang, opts) {
        if (!dpglI18n.languages || dpglI18n.languages.indexOf(lang) < 0) return false;
        const o = opts || {};
        const changed = dpglI18n.lang !== lang;
        dpglI18n.lang = lang;
        staticTexts();
        paintButtons();
        if (changed || o.force) document.dispatchEvent(new CustomEvent('dpgl-lang-changed', { detail: { lang } }));
        if (o.persist !== false) {
            dpglStore.set('dpgl-lang', lang);
            try {
                const url = new URL(window.location.href);
                if (lang === dpglI18n.defaultLang) url.searchParams.delete('lang'); else url.searchParams.set('lang', lang);
                window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
            } catch (e) {}
        }
        return true;
    };
    if (box) box.addEventListener('click', evt => {
        const b = evt.target.closest ? evt.target.closest('.lang-btn') : null;
        if (b) api.set(b.getAttribute('data-lang'));
    });
    // the HTML is Russian; apply a non-default language right away (also relabels the country menu / pill)
    if (dpglI18n.lang !== dpglI18n.defaultLang) api.set(dpglI18n.lang, { persist: false, force: true });
    return api;
})();
window.dpglLang = dpglLang;
window.dpglCountries = dpglCountries;

// «Что нового» / What's New (13.12.2026, t363u): new and updated site materials of the selected country from
// data/whats_new.json (written by turk_def/tools/update_whats_new.py on every publish: 1 file = 1 entry, max 40 per
// country). The tab sits in the first row right after the country pill and drifts with the other tabs.
try { (function initWhatsNew() {
    const btn = document.getElementById('whats-new-tab');
    const area = document.querySelector('.content-area');
    if (!btn || !area) return;
    const DATA_URL = 'data/whats_new.json';
    let doc = null, loading = null, failed = false, filter = 'all';
    let pane = document.getElementById('whats-new');
    if (!pane) {
        pane = document.createElement('div');
        pane.id = 'whats-new';
        pane.className = 'tab-content whats-new-pane';
        pane.setAttribute('role', 'region');
        pane.setAttribute('data-keep', '');
        area.appendChild(pane);
    }
    const isOpen = () => pane.classList.contains('active');
    const countryCode = () => (window.dpglCountries && dpglCountries.current) || 'tr';
    const countryObj = () => { const d = window.dpglCountries && dpglCountries.data; return d ? d.countries.find(c => c.code === countryCode()) : null; };
    function fmtDate(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
    function load() {
        if (doc || loading) return loading;
        failed = false;
        loading = fetch(DATA_URL, { cache: 'no-cache' })
            .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(d => { doc = d; })
            .catch(() => { failed = true; })
            .then(() => { loading = null; if (isOpen()) render(); });
        return loading;
    }
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function render() {
        pane.textContent = '';
        pane.setAttribute('aria-label', T('whats_new'));
        const c = countryObj();
        const cname = c ? dpglI18n.pick(c.names) : '';
        const wrap = el('div', 'wn-wrap');
        const head = el('div', 'wn-head');
        head.appendChild(el('h2', 'wn-title', T('whats_new') + (cname ? ' — ' + cname : '')));
        const chips = el('div', 'wn-filter');
        chips.setAttribute('role', 'group');
        [['all', 'wn_all'], ['new', 'wn_new_pl'], ['updated', 'wn_upd_pl']].forEach(([v, k]) => {
            const b = el('button', 'wn-chip' + (filter === v ? ' active' : ''), T(k));
            b.type = 'button';
            b.setAttribute('aria-pressed', filter === v ? 'true' : 'false');
            b.addEventListener('click', () => { filter = v; render(); });
            chips.appendChild(b);
        });
        head.appendChild(chips);
        wrap.appendChild(head);
        if (!doc) {
            wrap.appendChild(el('p', 'wn-empty', failed ? T('wn_error') : T('wn_loading')));
            pane.appendChild(wrap);
            if (!failed) load();
            return;
        }
        const all = (doc.countries && doc.countries[countryCode()]) || [];
        const rows = all.filter(e => filter === 'all' || e.status === filter);
        if (!rows.length) {
            wrap.appendChild(el('p', 'wn-empty', all.length ? T('wn_none_filter') : T('wn_none', { country: cname })));
        } else {
            const ul = el('ul', 'wn-list');
            rows.forEach(e => {
                const li = el('li', 'wn-item');
                const meta = el('span', 'wn-meta');
                const d = el('time', 'wn-date', fmtDate(e.date));
                d.setAttribute('datetime', e.date || '');
                meta.appendChild(d);
                meta.appendChild(el('span', 'wn-badge wn-' + (e.status === 'new' ? 'new' : 'upd'), T(e.status === 'new' ? 'wn_new' : 'wn_upd')));
                meta.appendChild(el('span', 'wn-sec', T('wn_sec_' + (e.section || 'other'))));
                li.appendChild(meta);
                const a = el('a', 'wn-link', e.title || e.url);
                a.href = encodeURI(e.url).replace(/#/g, '%23');
                li.appendChild(a);
                ul.appendChild(li);
            });
            wrap.appendChild(ul);
            wrap.appendChild(el('p', 'wn-note', T('wn_note', { n: String((doc && doc.limit) || 40) })));
        }
        pane.appendChild(wrap);
    }
    function open(evt) {
        openTab(evt && evt.currentTarget ? evt : { currentTarget: btn }, 'whats-new');
        render();
        if (!doc) load();
    }
    btn.addEventListener('click', open);
    // another country: the feeds row is rebuilt (primary feed shown); if the list was open, keep it open for the new country
    let wasOpen = false;
    document.addEventListener('change', e => { if (e.target && e.target.id === 'country-select') wasOpen = isOpen(); }, true);
    document.addEventListener('dpgl-feeds-changed', () => { if (wasOpen) { wasOpen = false; open(null); } });
    document.addEventListener('dpgl-lang-changed', () => { if (isOpen()) render(); });
})(); } catch (e) { if (window.console) console.warn('dpgl whats-new init failed', e); }

// «Итоги дня» / Daily Summary (13.12.2026, t379u/t380u/t381u): short daily summary of the selected country. Data:
// data/itogi/index.json (countries -> available days), one small JSON per day data/itogi/<iso2>/YYYY-MM-DD.json and the
// search file data/itogi/<iso2>/search.json (loaded only on the first search); all written by turk_def/db/build_itogi.py.
// Search bar on top (query, «с»/«по» from the available days, reset, «?» help popup); below: summary text on the left,
// a vertical week calendar on the right (Mon..Sun, ‹ › weeks); on phones the week is a row above the text.
try { (function initItogi() {
    const btn = document.getElementById('itogi-tab');
    const area = document.querySelector('.content-area');
    if (!btn || !area) return;
    const BASE = 'data/itogi/';
    const PAGE = 20;
    let idx = null, idxLoading = null, idxFailed = false;
    const dayCache = {};
    const searchCache = {};
    let sel = null, weekStart = null;
    let q = '', from = '', to = '', mode = 'day', limit = PAGE, hl = '';
    let pane = document.getElementById('itogi');
    if (!pane) {
        pane = document.createElement('div');
        pane.id = 'itogi';
        pane.className = 'tab-content itogi-pane';
        pane.setAttribute('role', 'region');
        pane.setAttribute('data-keep', '');
        area.appendChild(pane);
    }
    const isOpen = () => pane.classList.contains('active');
    const countryCode = () => (window.dpglCountries && dpglCountries.current) || 'tr';
    const countryObj = () => { const d = window.dpglCountries && dpglCountries.data; return d ? d.countries.find(c => c.code === countryCode()) : null; };
    const info = () => (idx && idx.countries && idx.countries[countryCode()]) || null;
    function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function parseISO(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; }
    function iso(d) { return d.toISOString().slice(0, 10); }
    function addDays(s, n) { const d = parseISO(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
    function monday(s) { const d = parseISO(s); const wd = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - wd); return iso(d); }
    function fmt(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
    function fmtShort(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? m[3] + '.' + m[2] : ''; }

    // text normalisation: lower case, ё=е, no diacritics (ı ş ç ğ ö ü …); one output char per input char (keeps offsets)
    const normCache = new Map();
    function normChar(c) {
        let n = normCache.get(c);
        if (n === undefined) {
            n = c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            if (n === 'ı') n = 'i';
            if (n.length !== 1) n = n.charAt(0) || ' ';
            normCache.set(c, n);
        }
        return n;
    }
    function norm(s) { let o = ''; for (let i = 0; i < s.length; i++) o += normChar(s[i]); return o; }
    function esc(s) { return s.replace(/[.*+?^$\{}()|[\]\\]/g, '\\$&'); }
    // query -> RegExps over normalised text (all must match): "phrase" exact, words by word start (prefix)
    function parseQuery(s) {
        const res = [];
        const str = norm(String(s || '').replace(/[«»„“”]/g, '"'));
        const re = /"([^"]+)"|(\S+)/g; let m;
        while ((m = re.exec(str))) {
            if (m[1] != null) { const ph = m[1].trim().replace(/\s+/g, ' '); if (ph) res.push(new RegExp(esc(ph).replace(/ /g, '\\s+'), 'g')); }
            else { const w = m[2].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); if (w) res.push(new RegExp('(?<![\\p{L}\\p{N}])' + esc(w), 'gu')); }
        }
        return res;
    }
    function ranges(ntext, regs) {
        const out = [];
        regs.forEach(r => { r.lastIndex = 0; let m; while ((m = r.exec(ntext))) { if (!m[0].length) { r.lastIndex++; continue; } out.push([m.index, m.index + m[0].length]); } });
        out.sort((a, b) => a[0] - b[0]);
        const merged = [];
        out.forEach(x => { const l = merged[merged.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else merged.push(x.slice()); });
        return merged;
    }
    function appendMarked(parent, text, rs, offset) {
        let pos = 0;
        rs.forEach(([a, b]) => {
            a -= offset; b -= offset;
            if (b <= 0 || a >= text.length) return;
            a = Math.max(0, a); b = Math.min(text.length, b);
            if (a > pos) parent.appendChild(document.createTextNode(text.slice(pos, a)));
            parent.appendChild(el('mark', 'it-hl', text.slice(a, b)));
            pos = b;
        });
        if (pos < text.length) parent.appendChild(document.createTextNode(text.slice(pos)));
    }
    function highlightIn(root, query) {
        const regs = parseQuery(query);
        if (!regs.length) return null;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const nodes = []; let n;
        while ((n = walker.nextNode())) nodes.push(n);
        let first = null;
        nodes.forEach(t => {
            const rs = ranges(norm(t.nodeValue), regs);
            if (!rs.length) return;
            const frag = document.createDocumentFragment();
            appendMarked(frag, t.nodeValue, rs, 0);
            if (!first) first = frag.querySelector('mark');
            t.parentNode.replaceChild(frag, t);
        });
        return first;
    }

    function loadIndex() {
        if (idx || idxLoading) return idxLoading;
        idxFailed = false;
        idxLoading = fetch(BASE + 'index.json', { cache: 'no-cache' })
            .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(d => { idx = d; })
            .catch(() => { idxFailed = true; })
            .then(() => { idxLoading = null; if (isOpen()) { pickDefault(); syncBar(); render(); } });
        return idxLoading;
    }
    function loadDay(cc, d) {
        const key = cc + '/' + d;
        if (dayCache[key]) return;
        dayCache[key] = 'loading';
        fetch(BASE + cc + '/' + d + '.json', { cache: 'no-cache' })
            .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(doc => { dayCache[key] = doc; })
            .catch(() => { dayCache[key] = 'error'; })
            .then(() => { if (isOpen() && sel === d && countryCode() === cc && mode === 'day') render(); });
    }
    function loadSearch(cc) {
        if (searchCache[cc]) return;
        searchCache[cc] = 'loading';
        fetch(BASE + cc + '/search.json', { cache: 'no-cache' })
            .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(d => { searchCache[cc] = d.map(x => ({ d: x[0], t: x[1], n: norm(x[1]) })); })
            .catch(() => { searchCache[cc] = 'error'; })
            .then(() => { if (isOpen() && mode === 'results' && countryCode() === cc) render(); });
    }
    function pickDefault() {
        const c = info();
        if (!c) { sel = null; weekStart = null; return; }
        const have = new Set(c.days.map(x => x.d));
        if (!sel || !have.has(sel)) sel = c.latest;
        weekStart = monday(sel);
    }

    // persistent search bar (not rebuilt on render, so typing keeps focus)
    const bar = el('div', 'it-search');
    bar.setAttribute('role', 'search');
    const input = el('input', 'it-q'); input.type = 'search'; input.autocomplete = 'off'; input.spellcheck = false;
    const qWrap = el('div', 'it-q-wrap');
    const helpBtn = el('button', 'it-help-btn', '?'); helpBtn.type = 'button'; helpBtn.setAttribute('aria-expanded', 'false'); helpBtn.setAttribute('aria-controls', 'itogi-help');
    const help = el('div', 'it-help'); help.id = 'itogi-help'; help.setAttribute('role', 'tooltip'); help.hidden = true;
    qWrap.appendChild(input); qWrap.appendChild(helpBtn); qWrap.appendChild(help);
    const fromLbl = el('label', 'it-range'); const fromTxt = el('span'); const fromSel = el('select', 'it-from'); fromLbl.appendChild(fromTxt); fromLbl.appendChild(fromSel);
    const toLbl = el('label', 'it-range'); const toTxt = el('span'); const toSel = el('select', 'it-to'); toLbl.appendChild(toTxt); toLbl.appendChild(toSel);
    const reset = el('button', 'it-reset'); reset.type = 'button';
    const dates = el('div', 'it-dates'); dates.appendChild(fromLbl); dates.appendChild(toLbl); dates.appendChild(reset);
    bar.appendChild(qWrap); bar.appendChild(dates);
    bar.hidden = true;
    pane.appendChild(bar);
    let body = el('div', 'it-wrap'); pane.appendChild(body);

    function labelBar() {
        input.placeholder = T('it_search_ph'); input.setAttribute('aria-label', T('it_search_ph'));
        helpBtn.title = T('it_help_title'); helpBtn.setAttribute('aria-label', T('it_help_title'));
        help.textContent = '';
        help.appendChild(el('p', 'it-help-h', T('it_help_title')));
        const ul = el('ul');
        T('it_help').split('|').forEach(s => ul.appendChild(el('li', null, s)));
        help.appendChild(ul);
        fromTxt.textContent = T('it_from'); toTxt.textContent = T('it_to');
        reset.textContent = T('it_reset'); reset.title = T('it_reset_title');
    }
    function syncBar() {
        const c = info();
        const days = c ? c.days.map(x => x.d) : [];
        [fromSel, toSel].forEach(s => { s.textContent = ''; days.forEach(d => { const o = el('option', null, fmt(d)); o.value = d; s.appendChild(o); }); s.disabled = !days.length; });
        input.disabled = !days.length; reset.disabled = !days.length;
        if (!days.length) return;
        if (!from || days.indexOf(from) < 0) from = days[0];
        if (!to || days.indexOf(to) < 0) to = days[days.length - 1];
        if (from > to) { const t = from; from = to; to = t; }
        fromSel.value = from; toSel.value = to;
        Array.from(fromSel.options).forEach(o => { o.disabled = o.value > to; });
        Array.from(toSel.options).forEach(o => { o.disabled = o.value < from; });
    }
    // help popup: hover / focus / tap; Esc and an outside click close it
    let helpPinned = false;
    function showHelp(on, pin) {
        if (pin != null) helpPinned = pin;
        help.hidden = !on; helpBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
    helpBtn.addEventListener('click', e => { e.preventDefault(); const opening = help.hidden || !helpPinned; showHelp(opening, opening); });
    helpBtn.addEventListener('mouseenter', () => { if (!helpPinned) showHelp(true); });
    helpBtn.addEventListener('mouseleave', () => { if (!helpPinned) showHelp(false); });
    helpBtn.addEventListener('focus', () => { if (!helpPinned) showHelp(true); });
    helpBtn.addEventListener('blur', () => { if (!helpPinned) showHelp(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !help.hidden) showHelp(false, false); });
    document.addEventListener('pointerdown', e => { if (!help.hidden && !qWrap.contains(e.target)) showHelp(false, false); }, true);

    let tmr = null;
    function runSearch() {
        q = input.value.trim(); limit = PAGE;
        if (q && parseQuery(q).length) { mode = 'results'; loadSearch(countryCode()); }
        else { mode = 'day'; hl = ''; }
        render();
    }
    input.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(runSearch, 250); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(tmr); runSearch(); } });
    fromSel.addEventListener('change', () => { from = fromSel.value; if (from > to) to = from; syncBar(); if (q) { limit = PAGE; mode = 'results'; render(); } });
    toSel.addEventListener('change', () => { to = toSel.value; if (to < from) from = to; syncBar(); if (q) { limit = PAGE; mode = 'results'; render(); } });
    reset.addEventListener('click', () => { input.value = ''; q = ''; hl = ''; from = ''; to = ''; mode = 'day'; syncBar(); render(); });

    function renderCalendar(c) {
        const aside = el('aside', 'it-cal');
        aside.setAttribute('aria-label', T('it_week'));
        const have = new Map(c.days.map(x => [x.d, x]));
        const nav = el('div', 'it-week-nav');
        const prev = el('button', 'it-wk-btn', '‹'); prev.type = 'button';
        const next = el('button', 'it-wk-btn', '›'); next.type = 'button';
        prev.title = T('it_prev_week'); prev.setAttribute('aria-label', prev.title);
        next.title = T('it_next_week'); next.setAttribute('aria-label', next.title);
        prev.disabled = weekStart <= monday(c.first);
        next.disabled = weekStart >= monday(c.latest);
        prev.addEventListener('click', () => { weekStart = addDays(weekStart, -7); render(); });
        next.addEventListener('click', () => { weekStart = addDays(weekStart, 7); render(); });
        nav.appendChild(prev); nav.appendChild(el('span', 'it-week-label', fmtShort(weekStart) + ' – ' + fmtShort(addDays(weekStart, 6)))); nav.appendChild(next);
        aside.appendChild(nav);
        const list = el('ol', 'it-days');
        const wd = T('it_wd').split(',');
        for (let i = 0; i < 7; i++) {
            const d = addDays(weekStart, i);
            const li = el('li');
            const b = el('button', 'it-day' + (d === sel && mode === 'day' ? ' active' : '') + (i >= 5 ? ' it-we' : ''));
            b.type = 'button'; b.dataset.d = d;
            b.appendChild(el('span', 'it-wd', wd[i] || ''));
            b.appendChild(el('span', 'it-dn', String(+d.slice(8, 10))));
            b.appendChild(el('span', 'it-mo', d.slice(5, 7) + '.' + d.slice(2, 4)));
            if (!have.has(d)) { b.disabled = true; b.title = T('it_no_day'); }
            else {
                b.title = T('itogi') + ' · ' + fmt(d);
                if (d === sel) b.setAttribute('aria-current', 'date');
                b.addEventListener('click', () => { openDay(d, mode === 'results' ? '' : hl); });
            }
            li.appendChild(b); list.appendChild(li);
        }
        aside.appendChild(list);
        return aside;
    }
    function openDay(d, highlight) {
        sel = d; weekStart = monday(d); mode = 'day'; hl = highlight || '';
        render(); if (!hl) pane.scrollTop = 0;
    }

    function renderResults(main) {
        const cc = countryCode();
        const data = searchCache[cc];
        main.appendChild(el('h2', 'it-title', T('it_results')));
        if (!data || data === 'loading') { main.appendChild(el('p', 'wn-empty', T('wn_loading'))); return; }
        if (data === 'error') { main.appendChild(el('p', 'wn-empty', T('it_error'))); delete searchCache[cc]; return; }
        const regs = parseQuery(q);
        const hits = data.filter(x => x.d >= from && x.d <= to && regs.every(r => { r.lastIndex = 0; return r.test(x.n); }));
        main.appendChild(el('p', 'it-count', hits.length ? T('it_found', { n: String(hits.length), from: fmt(from), to: fmt(to) }) : T('it_nothing', { from: fmt(from), to: fmt(to) })));
        const ul = el('ol', 'it-results');
        hits.slice(0, limit).forEach(x => {
            const rs = ranges(x.n, regs);
            const li = el('li', 'it-res');
            const a = el('button', 'it-res-btn'); a.type = 'button'; a.dataset.d = x.d;
            a.appendChild(el('span', 'it-res-date', fmt(x.d)));
            const snip = el('span', 'it-res-snip');
            const c0 = rs.length ? rs[0][0] : 0;
            let s0 = Math.max(0, c0 - 80); const s1 = Math.min(x.t.length, c0 + 170);
            const ls = x.t.lastIndexOf('\n', c0); if (ls >= s0) s0 = ls + 1;
            if (s0 > 0) snip.appendChild(document.createTextNode('… '));
            let off = s0;   // line by line, so the ' · ' separators do not shift the highlight offsets
            x.t.slice(s0, s1).split('\n').forEach((line, i) => { if (i) snip.appendChild(document.createTextNode(' · ')); appendMarked(snip, line, rs, off); off += line.length + 1; });
            if (s1 < x.t.length) snip.appendChild(document.createTextNode(' …'));
            a.appendChild(snip);
            a.appendChild(el('span', 'it-res-n', T('it_matches', { n: String(rs.length) })));
            a.addEventListener('click', () => openDay(x.d, q));
            li.appendChild(a); ul.appendChild(li);
        });
        if (hits.length) main.appendChild(ul);
        if (hits.length > limit) {
            const more = el('button', 'it-more', T('it_more', { n: String(Math.min(PAGE, hits.length - limit)) })); more.type = 'button';
            more.addEventListener('click', () => { limit += PAGE; render(); });
            main.appendChild(more);
        }
    }

    function render() {
        labelBar();
        const co = countryObj();
        const cname = co ? dpglI18n.pick(co.names) : '';
        pane.setAttribute('aria-label', T('itogi'));
        const wrap = el('div', 'it-wrap');
        pane.replaceChild(wrap, body); body = wrap;
        if (!idx) { bar.hidden = true; wrap.appendChild(el('p', 'wn-empty', idxFailed ? T('it_error') : T('wn_loading'))); return; }
        const c = info();
        if (!c || !c.days || !c.days.length) {
            bar.hidden = true;
            const main = el('div', 'it-main');
            main.appendChild(el('h2', 'it-title', T('itogi')));
            main.appendChild(el('p', 'wn-empty', T('it_none', { country: cname })));
            wrap.appendChild(main); return;
        }
        bar.hidden = false;
        if (!sel || !weekStart) pickDefault();
        const main = el('div', 'it-main');
        if (mode === 'results') renderResults(main);
        else {
            const head = el('div', 'it-head');
            head.appendChild(el('h2', 'it-title', T('itogi') + ' · ' + fmt(sel)));
            if (hl && q) { const back = el('button', 'it-back', T('it_back')); back.type = 'button'; back.addEventListener('click', () => { mode = 'results'; render(); }); head.appendChild(back); }
            main.appendChild(head);
            const key = countryCode() + '/' + sel;
            const doc = dayCache[key];
            if (!doc || doc === 'loading') { main.appendChild(el('p', 'wn-empty', T('wn_loading'))); loadDay(countryCode(), sel); }
            else if (doc === 'error') { main.appendChild(el('p', 'wn-empty', T('it_error'))); delete dayCache[key]; }
            else {
                const meta = el('p', 'it-meta');
                if (doc.period) meta.appendChild(el('span', null, T('it_period') + ': ' + doc.period));
                if (doc.focus) meta.appendChild(el('span', null, T('it_focus') + ': ' + doc.focus));
                if (meta.children.length) main.appendChild(meta);
                if (T('it_lang_note')) main.appendChild(el('p', 'it-lang', T('it_lang_note')));
                const bd = el('div', 'it-body');
                bd.innerHTML = doc.html;    // built and escaped by the generator (links: http/https only)
                bd.querySelectorAll('a[href]').forEach(a => { if (!/^https?:\/\//i.test(a.getAttribute('href'))) a.removeAttribute('href'); else { a.target = '_blank'; a.rel = 'noopener noreferrer'; } });
                main.appendChild(bd);
                if (hl) { const m = highlightIn(bd, hl); if (m) setTimeout(() => { try { m.scrollIntoView({ block: 'center' }); } catch (e) {} }, 30); }
            }
        }
        wrap.appendChild(main);
        wrap.appendChild(renderCalendar(c));
    }
    function open(evt) {
        openTab(evt && evt.currentTarget ? evt : { currentTarget: btn }, 'itogi');
        if (idx) { pickDefault(); syncBar(); }
        render();
        pane.scrollTop = 0;
        if (!idx) loadIndex();
    }
    btn.addEventListener('click', open);
    let wasOpen = false;
    document.addEventListener('change', e => { if (e.target && e.target.id === 'country-select') wasOpen = isOpen(); }, true);
    document.addEventListener('dpgl-feeds-changed', () => { sel = null; weekStart = null; mode = 'day'; hl = ''; q = ''; input.value = ''; from = ''; to = ''; syncBar(); if (wasOpen) { wasOpen = false; open(null); } });
    document.addEventListener('dpgl-lang-changed', () => { if (isOpen()) render(); else labelBar(); });
})(); } catch (e) { if (window.console) console.warn('dpgl itogi init failed', e); }

// Idle screensaver: dims screen and floats DPGL77 emblem while smoothly changing its size
try { (function initIdleScreensaver() {
    const IDLE_MS = 90 * 1000; // 90 seconds of inactivity
    const BASE_H = 180;        // base emblem height (px)
    const ASPECT = 1;          // animated monogram GIF is square (10.12.2026, was 656 / 894 shield)
    const MIN_SCALE = 0.55;
    const MAX_SCALE = 1.65;

    let overlay = null;
    let img = null;
    let idleTimer = null;
    let active = false;
    let rafId = null;
    let lastTime = 0;
    let x = 100, y = 100, vx = 42, vy = 32, phase = 0;

    function ensureOverlay() {
        if (overlay) return;
        overlay = document.createElement('div');
        overlay.id = 'dpgl-screensaver';
        overlay.setAttribute('aria-hidden', 'true');
        img = document.createElement('img');
        img.src = 'img/dpgl77-mono-spark.gif';  // animated GL/DP monogram (10.12.2026, was img/dpgl77-shield-large.png)
        img.alt = '';
        img.decoding = 'async';
        overlay.appendChild(img);
        document.body.appendChild(overlay);

        // Any click or touch on the screensaver dismisses it immediately
        overlay.addEventListener('pointerdown', stopSaver);
    }

    function tick(now) {
        if (!active) return;
        const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
        lastTime = now;

        phase += dt * 0.55; // slow breathing size cycle (~11.4s full cycle)
        const scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * (0.5 + 0.5 * Math.sin(phase));
        const h = Math.min(BASE_H * scale, window.innerHeight * 0.65);
        const w = h * ASPECT;

        x += vx * dt;
        y += vy * dt;

        const maxX = Math.max(0, window.innerWidth - w);
        const maxY = Math.max(0, window.innerHeight - h);

        if (x <= 0) { x = 0; vx = Math.abs(vx); }
        else if (x >= maxX) { x = maxX; vx = -Math.abs(vx); }

        if (y <= 0) { y = 0; vy = Math.abs(vy); }
        else if (y >= maxY) { y = maxY; vy = -Math.abs(vy); }

        img.style.width = w.toFixed(1) + 'px';
        img.style.height = h.toFixed(1) + 'px';
        img.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;

        rafId = requestAnimationFrame(tick);
    }

    function startSaver() {
        if (active || document.hidden) return;
        ensureOverlay();
        active = true;
        const startH = Math.min(BASE_H, window.innerHeight * 0.45);
        const startW = startH * ASPECT;
        x = Math.max(0, (window.innerWidth - startW) / 2);
        y = Math.max(0, (window.innerHeight - startH) / 2);
        const angle = (0.35 + Math.random() * 0.8) * (Math.random() < 0.5 ? 1 : -1);
        const speed = 46;
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed;
        phase = 0;
        overlay.classList.add('active');
        document.documentElement.classList.add('dpgl-screensaver-on');
        document.dispatchEvent(new CustomEvent('dpgl-screensaver', { detail: { active: true } }));
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
    }

    function stopSaver() {
        if (active) {
            active = false;
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            if (overlay) overlay.classList.remove('active');
            document.documentElement.classList.remove('dpgl-screensaver-on');
            document.dispatchEvent(new CustomEvent('dpgl-screensaver', { detail: { active: false } }));
        }
        resetTimer();
    }

    // Idle = no page-level input for IDLE_MS. Timestamp + 1 s check instead of one long setTimeout:
    // mobile browsers delay/freeze long timers in the background.
    let lastActivity = Date.now();
    let lastActiveEl = null;

    function resetTimer() {
        lastActivity = Date.now();
    }

    function checkIdle() {
        // Touches inside a cross-origin iframe (the feeds) never reach this page, but focus moves into the iframe:
        // count that as activity once, then the normal 90 s countdown continues (never blocks forever).
        const ae = document.activeElement;
        if (ae && ae.tagName === 'IFRAME' && ae !== lastActiveEl) {
            lastActiveEl = ae;
            lastActivity = Date.now();
        } else if (!ae || ae.tagName !== 'IFRAME') {
            lastActiveEl = null;
        }
        if (!active && !document.hidden && Date.now() - lastActivity >= IDLE_MS) startSaver();
    }

    ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointermove'].forEach(evt => {
        window.addEventListener(evt, stopSaver, { passive: true });
    });
    // scroll of the page or of the tab rows (scroll does not bubble: capture)
    window.addEventListener('scroll', resetTimer, { passive: true, capture: true });
    // focus moving into an iframe fires window blur
    window.addEventListener('blur', () => { window.setTimeout(checkIdle, 0); });
    window.addEventListener('pageshow', stopSaver);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) stopSaver();
    });

    resetTimer();
    idleTimer = window.setInterval(checkIdle, 1000);
})(); } catch (e) { if (window.console) console.warn("dpgl init failed", e); }

// Animated motto: letter ignition, muzzle flashes, spark bursts (28.11.2026)
try { (function initMotto() {
    const h1 = document.querySelector('header.top h1.motto') || document.querySelector('header.top h1');
    if (!h1) return;

    const MOTTO = (h1.getAttribute('aria-label') || h1.textContent || '').replace(/\s+/g, ' ').trim() || 'Информация — тоже оружие';
    h1.classList.add('motto');
    if (!h1.getAttribute('aria-label')) h1.setAttribute('aria-label', MOTTO);

    // Reduced motion: the OS asks for it (iOS "Reduce Motion", Android "Remove animations"/battery saver).
    // Then no flashes/shake/sparks: only a calm static gradient with a soft glow (CSS .motto-calm).
    // Visitors can force the full animation once with ?motion=full (remembered).
    let osReduce = false;
    try { osReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    try {
        const q = new URLSearchParams(window.location.search).get('motion');
        if (q === 'full') dpglStore.set('dpgl-motion', 'full');
        else if (q === 'auto') dpglStore.set('dpgl-motion', 'auto');
    } catch (e) {}
    const motionPref = dpglStore.get('dpgl-motion');
    const forceFull = motionPref === 'full';
    if (forceFull) document.documentElement.classList.add('dpgl-motion-full');
    const reduceMotion = osReduce && !forceFull;
    h1.classList.add('motto-ready');
    if (reduceMotion) {
        h1.classList.add('motto-static', 'motto-calm', 'is-settled');
        return;
    }

    const SPARK_COLORS = ['#fff8e0', '#ffe9a8', '#ffd27a', '#c69b4b', '#ffb347'];
    const BURST_COLORS = ['#ff7a2a', '#e85d2a', '#c41e12', '#ff9a3a', '#c69b4b', '#8b1a14'];
    const DEBRIS_COLORS = ['#c69b4b', '#a32a1c', '#e07a3d', '#8b1a14', '#f3d78a'];

    let userPaused = dpglStore.get('dpgl-float-buttons') === 'off';
    let letters = [];
    let words = [];
    let canvas = null;
    let ctx = null;
    let particles = [];
    let flashes = [];
    let rafId = null;
    let lastTime = 0;
    let pulseTimer = null;
    let introTimer = null;
    let introIndex = 0;
    let introDone = userPaused;
    let settled = userPaused;
    let running = false;
    let cssW = 0;
    let cssH = 0;

    function isMobile() {
        return window.matchMedia('(max-width: 640px)').matches || window.innerWidth < 700;
    }

    function isHeld() {
        if (userPaused) return true;
        if (document.hidden) return true;
        if (document.documentElement.classList.contains('dpgl-screensaver-on')) return true;
        const ss = document.getElementById('dpgl-screensaver');
        return !!(ss && ss.classList.contains('active'));
    }

    function wrapText() {
        const raw = h1.textContent.replace(/\s+/g, ' ').trim();
        h1.textContent = '';
        const stage = document.createElement('span');
        stage.className = 'motto-stage';
        raw.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
                stage.appendChild(document.createTextNode(part));
                return;
            }
            const word = document.createElement('span');
            word.className = 'motto-word';
            word.setAttribute('data-word', part);
            const wordLetters = [];
            Array.from(part).forEach(ch => {
                const el = document.createElement('span');
                el.className = 'motto-letter';
                el.textContent = ch;
                word.appendChild(el);
                letters.push(el);
                wordLetters.push(el);
            });
            words.push({ el: word, letters: wordLetters });
            stage.appendChild(word);
        });
        canvas = document.createElement('canvas');
        canvas.className = 'motto-fx';
        canvas.setAttribute('aria-hidden', 'true');
        h1.appendChild(stage);
        h1.appendChild(canvas);
        ctx = canvas.getContext('2d');
        if (settled) {
            letters.forEach(el => el.classList.add('is-on'));
            h1.classList.add('is-settled');
        }
    }

    function sizeCanvas() {
        if (!canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        cssW = Math.max(1, Math.round(rect.width));
        cssH = Math.max(1, Math.round(rect.height));
        const w = Math.max(1, Math.round(cssW * dpr));
        const h = Math.max(1, Math.round(cssH * dpr));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function localPoint(el) {
        const r = el.getBoundingClientRect();
        const c = canvas.getBoundingClientRect();
        return { x: r.left + r.width / 2 - c.left, y: r.top + r.height / 2 - c.top };
    }

    function pick(arr) {
        return arr[(Math.random() * arr.length) | 0];
    }

    function spawnBurst(x, y, power) {
        const mobile = isMobile();
        const base = mobile ? 14 : 32;
        const count = Math.max(8, Math.round(base * power));
        for (let i = 0; i < count; i++) {
            const debris = Math.random() < 0.28;
            const angle = Math.random() * Math.PI * 2;
            const speed = (debris ? 70 : 110) * power * (0.35 + Math.random());
            const upward = (mobile ? 18 : 32) * power;
            particles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - upward,
                life: 1,
                decay: (debris ? 0.9 : 1.15) * (0.85 + Math.random() * 0.5),
                size: debris ? 2 + Math.random() * 2.6 : 1 + Math.random() * 2.1,
                color: debris ? pick(DEBRIS_COLORS) : (Math.random() < 0.55 ? pick(SPARK_COLORS) : pick(BURST_COLORS)),
                type: debris ? 'debris' : 'spark',
                rot: Math.random() * Math.PI,
                vr: (Math.random() - 0.5) * 10,
                g: debris ? 220 : 120,
                drag: debris ? 0.978 : 0.986
            });
        }
        flashes.push({
            x, y,
            r: 3,
            maxR: (mobile ? 24 : 42) * (0.7 + 0.5 * power),
            a: 0.95 * Math.min(1, 0.55 + power * 0.5),
            decay: 3.6
        });
    }

    function shake(strong) {
        h1.classList.remove('is-shake');
        void h1.offsetWidth;
        h1.style.animationDuration = strong ? '.32s' : '.22s';
        h1.classList.add('is-shake');
        window.setTimeout(() => {
            h1.classList.remove('is-shake');
            h1.style.animationDuration = '';
        }, 340);
    }

    function igniteLetter(el, power) {
        if (!el) return;
        el.classList.add('is-flash');
        el.classList.remove('is-on');
        const p = localPoint(el);
        spawnBurst(p.x, p.y, power);
        window.setTimeout(() => {
            el.classList.remove('is-flash');
            el.classList.add('is-on');
        }, 130);
    }

    function ensureLoop() {
        if (running || isHeld()) return;
        running = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
    }

    function step(now) {
        if (isHeld()) {
            running = false;
            rafId = null;
            return;
        }
        // rAF timestamp can be slightly BEFORE performance.now() taken at start: negative dt used to give a negative
        // gradient radius -> exception -> loop never re-armed (no sparks on phones)
        const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000 || 0.016));
        lastTime = now;

        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.vx *= Math.pow(p.drag, dt * 60);
            p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.g * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rot += p.vr * dt;
            p.life -= p.decay * dt;
            if (p.life <= 0) particles.splice(i, 1);
        }
        for (let i = flashes.length - 1; i >= 0; i--) {
            const f = flashes[i];
            f.r += (f.maxR - f.r) * Math.min(1, 10 * dt);
            f.a -= f.decay * dt;
            if (f.a <= 0) flashes.splice(i, 1);
        }

        try { draw(); } catch (e) { particles.length = 0; flashes.length = 0; }

        if (particles.length || flashes.length) {
            rafId = requestAnimationFrame(step);
        } else {
            running = false;
            rafId = null;
        }
    }

    function draw() {
        if (!ctx) return;
        ctx.clearRect(0, 0, cssW, cssH);
        for (const f of flashes) {
            const fr = Math.max(0.5, f.r);
            const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, fr);
            g.addColorStop(0, `rgba(255, 248, 224, ${0.95 * f.a})`);
            g.addColorStop(0.35, `rgba(255, 210, 122, ${0.55 * f.a})`);
            g.addColorStop(0.7, `rgba(255, 122, 42, ${0.28 * f.a})`);
            g.addColorStop(1, 'rgba(196, 30, 18, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(f.x, f.y, fr, 0, Math.PI * 2);
            ctx.fill();
        }
        for (const p of particles) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            if (p.type === 'debris') {
                ctx.fillRect(-p.size, -p.size * 0.35, p.size * 2.1, p.size * 0.7);
            } else {
                const len = Math.min(9, Math.hypot(p.vx, p.vy) * 0.04);
                ctx.beginPath();
                ctx.ellipse(0, 0, p.size + len, p.size * 0.55, Math.atan2(p.vy, p.vx), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
        ctx.globalAlpha = 1;
    }

    function schedulePulse() {
        window.clearTimeout(pulseTimer);
        if (!introDone || isHeld()) return;
        const wait = isMobile() ? 5000 + Math.random() * 3000 : 8000 + Math.random() * 4000;
        pulseTimer = window.setTimeout(runPulse, wait);
    }

    function runPulse() {
        if (isHeld() || !introDone || !words.length) {
            schedulePulse();
            return;
        }
        sizeCanvas();
        const word = words[(Math.random() * words.length) | 0];
        const power = 0.55;
        word.letters.forEach((el, i) => {
            window.setTimeout(() => igniteLetter(el, power), i * 45);
        });
        const mid = word.letters[Math.floor(word.letters.length / 2)] || word.el;
        const p = localPoint(mid);
        spawnBurst(p.x, p.y, 0.7);
        shake(false);
        ensureLoop();
        schedulePulse();
    }

    function playIntro() {
        if (introDone || isHeld() || !letters.length) {
            if (!introDone && letters.length && !isHeld()) {
                // continue after a pause mid-intro
            } else {
                return;
            }
        }
        sizeCanvas();
        const stepMs = 78;
        const startDelay = introIndex === 0 ? 180 : 0;

        function next() {
            if (isHeld()) return;
            if (introIndex >= letters.length) {
                introDone = true;
                settled = true;
                h1.classList.add('is-settled');
                shake(true);
                schedulePulse();
                return;
            }
            const el = letters[introIndex];
            const isWordEnd = introIndex === letters.length - 1 || !el.parentElement || el.parentElement !== letters[introIndex + 1].parentElement;
            igniteLetter(el, isWordEnd ? 1.05 : 0.85);
            if (isWordEnd) shake(introIndex === letters.length - 1);
            introIndex += 1;
            introTimer = window.setTimeout(next, stepMs);
            ensureLoop();
        }

        introTimer = window.setTimeout(next, startDelay);
    }

    function onPauseChange() {
        if (isHeld()) {
            window.clearTimeout(introTimer);
            window.clearTimeout(pulseTimer);
            pulseTimer = null;
            introTimer = null;
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            running = false;
            return;
        }
        sizeCanvas();
        if (!introDone) {
            playIntro();
            ensureLoop();
            return;
        }
        ensureLoop();
        schedulePulse();
    }

    wrapText();
    sizeCanvas();

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(sizeCanvas, 120);
    });
    if (window.ResizeObserver && canvas) {
        new ResizeObserver(() => sizeCanvas()).observe(h1);
    }

    document.addEventListener('dpgl-motion-toggle', ev => {
        userPaused = !(ev && ev.detail && ev.detail.enabled);
        onPauseChange();
    });
    document.addEventListener('dpgl-screensaver', onPauseChange);
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hiddenAt = Date.now();
        onPauseChange();
        // coming back to the phone after a while: replay a pulse so the motto visibly "wakes up"
        if (!document.hidden && introDone && hiddenAt && Date.now() - hiddenAt > 15000) {
            hiddenAt = 0;
            window.setTimeout(runPulse, 500);
        }
    });
    // tap / click on the motto fires a burst (touch screens have no hover)
    let lastTap = 0;
    h1.addEventListener('pointerup', () => {
        if (!introDone || isHeld() || Date.now() - lastTap < 1200) return;
        lastTap = Date.now();
        runPulse();
    });

    if (!userPaused) playIntro();
    else {
        letters.forEach(el => el.classList.add('is-on'));
        h1.classList.add('is-settled');
    }

    window.__dpglMotto = {
        get introDone() { return introDone; },
        get paused() { return isHeld(); },
        get particleCount() { return particles.length; }
    };
})(); } catch (e) { if (window.console) console.warn("dpgl init failed", e); }
