/* Shared tiny script for country hub stubs and countries/index.html: language (?lang > remembered > ru) + texts from i18n.js.
   Elements: data-i18n="key", data-i18n-vars='{"country":{"ru":"..","en":".."}}', data-names='{"ru":..,"en":..}' (text = name). */
(function () {
    const I = window.dpglI18n; if (!I) return;
    let store = null; try { store = window.localStorage; } catch (e) {}
    let l = null;
    try { l = new URL(location.href).searchParams.get('lang'); } catch (e) {}
    if (!l || !I.dict[l]) { try { l = store && store.getItem('dpgl-lang'); } catch (e) {} }
    I.lang = (l && I.dict[l]) ? l : 'ru';
    document.documentElement.lang = I.lang;
    document.querySelectorAll('[data-names]').forEach(el => { el.textContent = I.pick(JSON.parse(el.getAttribute('data-names'))); });
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const vars = {};
        const raw = el.getAttribute('data-i18n-vars');
        if (raw) { const o = JSON.parse(raw); Object.keys(o).forEach(k => { vars[k] = I.pick(o[k]); }); }
        el.textContent = I.T(el.getAttribute('data-i18n'), vars);
    });
    const t = document.querySelector('[data-title-key]');
    if (t) {
        const vars = {}; const o = JSON.parse(t.getAttribute('data-i18n-vars') || '{}');
        Object.keys(o).forEach(k => { vars[k] = I.pick(o[k]); });
        document.title = I.T(t.getAttribute('data-title-key'), vars);
    }
})();
