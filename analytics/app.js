/* DPGL NEWS analytics: sql.js over dpgl.sqlite (parallel JSON -> SQLite mode). No external requests except Yandex.Metrika on the page. */
(function () {
'use strict';
const SITE = 'https://dpgl77.github.io/dpgl_news/';
const PAGE = 50;
const perf = { t0: performance.now(), errors: [] };
window.__dpgl = { perf, ready: false };
window.addEventListener('error', e => perf.errors.push(String(e.message)));
window.addEventListener('unhandledrejection', e => perf.errors.push(String(e.reason)));

/* ---------- i18n ---------- */
const T = {
ru: {
 title:'Аналитика ВВТ и ВТС', focus_country:'Фокусная страна', loading:'Загрузка sql.js и базы данных…',
 tab_vvt:'Рейтинг и каталог ВВТ', tab_vts:'Матрица ВТС и контракты', tab_co:'Компании ВПК', tab_cmp:'Сравнение ВВТ по ТТХ',
 search:'Поиск', vvt_search_ph:'Название или псевдоним…', rubric:'Рубрика', maker:'Производитель', level:'Готовность', sort:'Сортировка',
 all:'Все', all_f:'Все',
 s_score:'Индекс рейтинга', s_contracts:'Число контрактов', s_mentions:'Число упоминаний', s_name:'Название',
 vvt_hint:'Индекс рейтинга (черновик v0) = 3 × стран-партнёров + 2 × контрактов + упоминаний в обзорах. Позже добавится статистика посещений.',
 direction:'Направление', dir_out:'Экспорт', dir_in:'Импорт', dir_all:'Все сделки', hide_dup:'Скрыть возможные дубли',
 hint_out:'Экспорт: поставки, лицензионное производство, передача технологий, сервис/MRO, помощь, тендеры, обучение. Меморандумы, переговоры и прочие «двусторонние» форматы — только во «Всех сделках».',
 hint_in:'Импорт: закупки Турцией у иностранных поставщиков (обратный поток, например F-16 США).',
 hint_all:'Все сделки: включая меморандумы, переговоры, кооперацию, внутренние заказы и импорт.',
 matrix_h:'Страны-партнёры', contracts_h:'Контракты и сделки',
 partner:'Страна-партнёр', company:'Компания', deal_type:'Тип сделки', year:'Год', subject:'Предмет', subject_ph:'Поиск по предмету…', only_usd:'Только с суммой USD',
 group:'Группа', only_page:'Только со справкой',
 cmp_add:'Добавить образец (2–4)', cmp_ph:'Начните вводить название…', cmp_hint:'Зелёным выделено лучшее значение в строке по справочнику параметров ТТХ (пересчёт в СИ, сравнимо ≥ 2 значений): «больше — лучше» — максимум (дальность, скорость, потолок…), «меньше — лучше» — минимум (КВО), нейтральные параметры (масса, длина, калибр…) не подсвечиваются. Кнопка ? — расшифровка параметра.',
 tab_gl:'Справочник', tab_countries:'Страны', gl_terms:'Термины', gl_abbr:'Аббревиатуры', gl_specs:'Параметры ТТХ', gl_ph:'Поиск (RU / EN / TR)…', gl_cat:'Категория', gl_country:'Страна', gl_common:'Общие', gl_rule:'Редакционное правило', gl_found:'Найдено', gl_dir:'Сравнение', dir_higher:'больше — лучше', dir_lower:'меньше — лучше', dir_neutral:'нейтральный', gl_unit:'Базовая единица', gl_rubrics:'Рубрики', gl_expansion:'Расшифровка', gl_orig:'Оригинал', gl_lang:'Язык', gl_term:'Термин', gl_def:'Определение', spec_help:'Что означает параметр', gl_hint:'Справочники хранятся в базе dpgl.sqlite (ref_glossary, ref_abbreviations, ref_spec_defs) и пополняются вместе с сайтом.',
 cat_vvt:'ВВТ', cat_vts:'ВТС', cat_finance:'Финансы', cat_editorial:'Редакционные', cat_radar_ew:'РЛС и РЭБ', cat_aviation:'Авиация', cat_naval:'Флот', cat_land:'Сухопутная техника',
 // table heads
 h_rank:'№', h_vvt:'ВВТ', h_rubric:'Рубрика', h_maker:'Производитель', h_level:'Готовность', h_contracts:'Контр.', h_countries:'Стран', h_mentions:'Упом.', h_score:'Индекс', h_cmp:'Сравнение',
 h_country:'Страна', h_deals:'Сделок', h_usd:'Сумма, USD', h_rubrics:'Топ-рубрики', h_binding:'Обяз.',
 h_year:'Год', h_subject:'Предмет', h_type:'Тип', h_amount:'Сумма', h_source:'Источник', h_vvt1:'ВВТ',
 h_company:'Компания', h_group:'Группа', h_vvtn:'ВВТ', h_rev:'Выручка', h_exp:'Экспорт', h_page:'Справка',
 add_cmp:'+ в сравнение', in_cmp:'✓ в сравнении', cmp_full:'Максимум 4', no_specs:'Нет ТТХ в базе',
 open_page:'Открыть', no_page:'нет справки', queued:'в очереди', src:'ист.',
 shown:'Показано', of:'из', found:'Найдено', deals_word:'сделок', with_usd:'с суммой', total_usd:'сумма', reset_country:'сбросить страну',
 more:'Показать ещё', empty:'Ничего не найдено', dup:'возм. дубль',
 cmp_bar:'Сравнение', cmp_open:'Открыть сравнение →', cmp_none:'Выберите 2–4 образца кнопкой «+ в сравнение».',
 cmp_need:'Выберите минимум 2 образца для сравнения.', cmp_param:'Параметр', cmp_no_match:'Не найдено (или ТТХ нет в базе)', cmp_selected:'Выбрано',
 // KPI
 k_vvt:'образцов ВВТ', k_vvt_s:'со справкой', k_co:'компаний', k_co_s:'со справкой', k_cp:'стран-партнёров ВТС', k_cp_s:'с контрактами',
 k_ct:'контрактов без дублей', k_ct_s:'скрыто возможных дублей', k_ex:'экспортные контракты, USD', k_ex_s:'контрактов с раскрытой суммой',
 // company card
 close:'Закрыть', ownership:'Собственность', founded:'Основана', site:'Сайт', fin_h:'Финансовые показатели (USD)', fin_none:'Нет финансовых данных в базе',
 metric:'Показатель', his_vvt:'ВВТ компании', his_contracts:'Контракты', his_countries:'Страны-партнёры', none:'—',
 co_s_contracts:'Контракты', co_s_countries:'Страны', co_s_vvt:'ВВТ', co_s_rev:'Выручка', co_s_name:'Название',
 footer:'Данные: dpgl.sqlite (обновляется вместе с публикациями сайта)', home:'← На главную', back:'← Назад', home_aria:'DPGL NEWS — на главную', loaded:'БД загружена за', ms:'мс', soon:'скоро', countries_data:'С данными', countries_soon:'Партнёры ВТС (далее)',
 co_search_ph:'Название компании…', partial:'ч.', approx:'≈', units_thousand:'тыс.', conf:'достоверность', no_amount:'не раскрыта',
 shown_contracts:'Показаны контракты без дублей', from_db:'из базы',
},
en: {
 title:'Defence equipment & military-technical cooperation analytics', focus_country:'Focus country', loading:'Loading sql.js and the database…',
 tab_vvt:'Equipment rating & catalogue', tab_vts:'MTC matrix & contracts', tab_co:'Defence companies', tab_cmp:'Compare specs',
 search:'Search', vvt_search_ph:'Name or alias…', rubric:'Category', maker:'Manufacturer', level:'Coverage', sort:'Sort by',
 all:'All', all_f:'All',
 s_score:'Rating index', s_contracts:'Contracts', s_mentions:'Mentions', s_name:'Name',
 vvt_hint:'Rating index (draft v0) = 3 × partner countries + 2 × contracts + mentions in reviews. Site traffic statistics will be added later.',
 direction:'Direction', dir_out:'Export', dir_in:'Import', dir_all:'All deals', hide_dup:'Hide possible duplicates',
 hint_out:'Export: supplies, licensed production, technology transfer, service/MRO, aid, tenders, training. Memoranda, negotiations and other "two-way" formats are only in All deals.',
 hint_in:'Import: purchases by the focus country from foreign suppliers (reverse flow, e.g. US F-16).',
 hint_all:'All deals: including memoranda, negotiations, cooperation, domestic orders and imports.',
 matrix_h:'Partner countries', contracts_h:'Contracts and deals',
 partner:'Partner country', company:'Company', deal_type:'Deal type', year:'Year', subject:'Subject', subject_ph:'Search by subject…', only_usd:'Only with USD amount',
 group:'Group', only_page:'Only with a reference page',
 cmp_add:'Add an item (2–4)', cmp_ph:'Start typing a name…', cmp_hint:'Green marks the best value in a row per the specification dictionary (SI-converted, ≥ 2 comparable values): “higher is better” — maximum (range, speed, ceiling…), “lower is better” — minimum (CEP); neutral parameters (mass, length, calibre…) are not highlighted. The ? button explains a parameter.',
 tab_gl:'Glossary', tab_countries:'Countries', gl_terms:'Terms', gl_abbr:'Abbreviations', gl_specs:'Spec parameters', gl_ph:'Search (RU / EN / TR)…', gl_cat:'Category', gl_country:'Country', gl_common:'General', gl_rule:'Editorial rule', gl_found:'Found', gl_dir:'Comparison', dir_higher:'higher is better', dir_lower:'lower is better', dir_neutral:'neutral', gl_unit:'Base unit', gl_rubrics:'Categories', gl_expansion:'Expansion', gl_orig:'Original', gl_lang:'Language', gl_term:'Term', gl_def:'Definition', spec_help:'What this parameter means', gl_hint:'Dictionaries live in the dpgl.sqlite database (ref_glossary, ref_abbreviations, ref_spec_defs) and grow with the site.',
 cat_vvt:'Equipment', cat_vts:'Cooperation', cat_finance:'Finance', cat_editorial:'Editorial', cat_radar_ew:'Radar & EW', cat_aviation:'Aviation', cat_naval:'Naval', cat_land:'Land systems',
 h_rank:'#', h_vvt:'Item', h_rubric:'Category', h_maker:'Manufacturer', h_level:'Coverage', h_contracts:'Contr.', h_countries:'Countries', h_mentions:'Ment.', h_score:'Index', h_cmp:'Compare',
 h_country:'Country', h_deals:'Deals', h_usd:'Amount, USD', h_rubrics:'Top categories', h_binding:'Binding',
 h_year:'Year', h_subject:'Subject', h_type:'Type', h_amount:'Amount', h_source:'Source', h_vvt1:'Item',
 h_company:'Company', h_group:'Group', h_vvtn:'Items', h_rev:'Revenue', h_exp:'Exports', h_page:'Reference',
 add_cmp:'+ compare', in_cmp:'✓ added', cmp_full:'Max 4', no_specs:'No specs in the database',
 open_page:'Open', no_page:'no page', queued:'queued', src:'src',
 shown:'Shown', of:'of', found:'Found', deals_word:'deals', with_usd:'with amount', total_usd:'total', reset_country:'clear country',
 more:'Show more', empty:'Nothing found', dup:'possible dup.',
 cmp_bar:'Comparison', cmp_open:'Open comparison →', cmp_none:'Pick 2–4 items with the "+ compare" button.',
 cmp_need:'Select at least 2 items to compare.', cmp_param:'Parameter', cmp_no_match:'No match (or no specs in the database)', cmp_selected:'Selected',
 k_vvt:'equipment items', k_vvt_s:'with a reference page', k_co:'companies', k_co_s:'with a reference page', k_cp:'MTC partner countries', k_cp_s:'with contracts',
 k_ct:'contracts excl. duplicates', k_ct_s:'possible duplicates hidden', k_ex:'export contracts, USD', k_ex_s:'contracts with a disclosed amount',
 close:'Close', ownership:'Ownership', founded:'Founded', site:'Website', fin_h:'Financials (USD)', fin_none:'No financial data in the database',
 metric:'Metric', his_vvt:'Company equipment', his_contracts:'Contracts', his_countries:'Partner countries', none:'—',
 co_s_contracts:'Contracts', co_s_countries:'Countries', co_s_vvt:'Items', co_s_rev:'Revenue', co_s_name:'Name',
 footer:'Data: dpgl.sqlite (updated with every site publication)', home:'← Home', back:'← Back', home_aria:'DPGL NEWS — home', loaded:'DB loaded in', ms:'ms', soon:'soon', countries_data:'With data', countries_soon:'MTC partners (next)',
 co_search_ph:'Company name…', partial:'part.', approx:'≈', units_thousand:'k', conf:'confidence', no_amount:'undisclosed',
 shown_contracts:'Contracts excl. duplicates', from_db:'from the database',
}
};
if (window.DPGLPlatforms) { Object.assign(T.ru, DPGLPlatforms.i18n.ru); Object.assign(T.en, DPGLPlatforms.i18n.en); }
let lang = 'ru';
try { const q = new URLSearchParams(location.search).get('lang'); lang = (q === 'en' || q === 'ru') ? q : (localStorage.getItem('dpgl_lang') || 'ru'); } catch (e) {}
if (lang !== 'en') lang = 'ru';
const t = k => (T[lang][k] != null ? T[lang][k] : (T.ru[k] != null ? T.ru[k] : k));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const $ = id => document.getElementById(id);
const nf = (v, d = 0) => Number(v).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
function fmtUSD(v) {
  if (v == null) return '—';
  const a = Math.abs(v);
  if (lang === 'ru') {
    if (a >= 1e9) return nf(v / 1e9, 2) + ' млрд $';
    if (a >= 1e6) return nf(v / 1e6, 1) + ' млн $';
    if (a >= 1e3) return nf(v / 1e3, 0) + ' тыс. $';
    return nf(v, 0) + ' $';
  }
  if (a >= 1e9) return '$' + nf(v / 1e9, 2) + 'B';
  if (a >= 1e6) return '$' + nf(v / 1e6, 1) + 'M';
  if (a >= 1e3) return '$' + nf(v / 1e3, 0) + 'K';
  return '$' + nf(v, 0);
}
const lc = s => (s == null ? '' : String(s).toLowerCase());
const pick = (o, base) => (o ? (lang === 'en' ? (o[base + '_en'] || o[base + '_ru']) : (o[base + '_ru'] || o[base + '_en'])) : '');

/* ---------- DB ---------- */
let db;
function all(sql, p) {
  const st = db.prepare(sql);
  try { if (p && p.length) st.bind(p); const out = []; while (st.step()) out.push(st.getAsObject()); return out; }
  finally { st.free(); }
}
const one = (sql, p) => (all(sql, p)[0] || {});
const ph = n => new Array(n).fill('?').join(',');

/* reference maps */
const R = { countries:{}, rubrics:{}, groups:{}, ctypes:{}, levels:{}, metrics:{}, conf:{}, companies:{}, units:{}, specdefs:{} };

const S = {
  focus: 'TR', tab: 'vvt', cmp: [],
  vvt: { q:'', rubric:'', company:'', level:'', sort:'score', limit:PAGE },
  vts: { dir:'out', hideDup:true, country:'', company:'', type:'', year:'', onlyUsd:false, q:'', limit:PAGE, msort:'usd', mdir:-1 },
  co: { q:'', group:'', onlyPage:false, sort:'contracts', limit:PAGE, sel:null },
  gl: { mode:'terms', q:'', cat:'', country:'' }, help: {},
};
const DIRSQL = { out:"t.direction='out'", in:"t.code='import'", all:'1=1' };

function loadRefs() {
  all('SELECT iso2,name_ru,name_en,region_code,is_focus_country,portal_status FROM ref_countries').forEach(r => R.countries[r.iso2] = r);
  all('SELECT code,num,name_ru,name_en FROM ref_rubrics ORDER BY sort_order').forEach(r => R.rubrics[r.code] = r);
  all('SELECT code,name_ru,name_en,sort_order FROM ref_company_groups ORDER BY sort_order').forEach(r => R.groups[r.code] = r);
  all('SELECT code,name_ru,name_en,is_binding,direction FROM ref_contract_types ORDER BY sort_order').forEach(r => R.ctypes[r.code] = r);
  all('SELECT code,name_ru,name_en,rank FROM ref_page_levels ORDER BY rank DESC').forEach(r => R.levels[r.code] = r);
  all('SELECT code,name_ru,name_en,kind FROM ref_metrics').forEach(r => R.metrics[r.code] = r);
  all('SELECT code,name_ru,name_en FROM ref_confidence_levels').forEach(r => R.conf[r.code] = r);
  all('SELECT code,name_ru,name_en,to_si_factor f,quantity FROM ref_units').forEach(r => R.units[r.code] = r);
  all('SELECT id,country_iso2,name_ru,name_en,group_code,page_url,page_level,org_type FROM companies').forEach(r => R.companies[r.id] = r);
  try { all('SELECT * FROM ref_spec_defs ORDER BY sort_order').forEach(r => R.specdefs[r.spec_key] = r); } catch (e) { /* schema < 0.2.0 */ }
}
const cname = iso => (R.countries[iso] ? pick(R.countries[iso], 'name') : (iso || '—'));
const coname = id => (R.companies[id] ? (lang === 'en' ? (R.companies[id].name_en || R.companies[id].name_ru) : R.companies[id].name_ru) : (id || '—'));
const rubname = c => (R.rubrics[c] ? pick(R.rubrics[c], 'name') : '');
const lvl = c => '<span class="pill ' + esc(c) + '">' + esc(R.levels[c] ? pick(R.levels[c], 'name') : c) + '</span>';

function fillSelect(sel, opts, value) {
  sel.innerHTML = opts.map(o => '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>').join('');
  sel.value = opts.some(o => String(o[0]) === String(value)) ? value : opts[0][0];
}
const byLabel = (a, b) => String(a[1]).localeCompare(String(b[1]), lang);

/* ---------- static i18n ---------- */
function applyStatic() {
  document.documentElement.lang = lang;
  document.title = 'DPGL NEWS · ' + t('title');
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const badge = el.querySelector('.badge');
    if (badge) { el.firstChild.textContent = t(el.dataset.i18n) + ' '; } else el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => el.placeholder = t(el.dataset.i18nPh));
  document.querySelectorAll('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
}

/* ---------- focus selector + KPI ---------- */
function renderFocus() {
  const withData = new Set(all('SELECT DISTINCT country_iso2 c FROM vvt_items UNION SELECT DISTINCT focus_country_iso2 FROM contracts').map(r => r.c));
  const sel = $('focusSel');
  const a = Object.values(R.countries).filter(c => withData.has(c.iso2)).sort((x, y) => (y.is_focus_country - x.is_focus_country) || pick(x, 'name').localeCompare(pick(y, 'name'), lang));
  const b = Object.values(R.countries).filter(c => !withData.has(c.iso2) && c.portal_status === 'vts_partner').sort((x, y) => pick(x, 'name').localeCompare(pick(y, 'name'), lang));
  sel.innerHTML = '<optgroup label="' + esc(t('countries_data')) + '">' + a.map(c => '<option value="' + c.iso2 + '">' + esc(pick(c, 'name')) + ' ▾</option>').join('') + '</optgroup>' +
    '<optgroup label="' + esc(t('countries_soon')) + '">' + b.map(c => '<option value="' + c.iso2 + '" disabled>' + esc(pick(c, 'name')) + ' · ' + esc(t('soon')) + '</option>').join('') + '</optgroup>';
  sel.value = S.focus;
}
function renderKpi() {
  const f = S.focus;
  const v = one("SELECT count(*) n, coalesce(sum(page_level IN ('full','extended','basic')),0) p FROM vvt_items WHERE country_iso2=?", [f]);
  const c = one("SELECT count(*) n, coalesce(sum(page_level IN ('full','extended','basic')),0) p FROM companies WHERE country_iso2=? AND org_type='company'", [f]);
  const cp = one('SELECT count(*) n, (SELECT count(DISTINCT partner_country_iso2) FROM contracts WHERE focus_country_iso2=? AND partner_country_iso2<>focus_country_iso2) w FROM vts_relations WHERE focus_country_iso2=?', [f, f]);
  const k = one('SELECT coalesce(sum(duplicate_of_id IS NULL),0) n, coalesce(sum(duplicate_of_id IS NOT NULL),0) d FROM contracts WHERE focus_country_iso2=?', [f]);
  const e = one("SELECT coalesce(sum(k.amount_usd),0) s, count(k.amount_usd) n FROM contracts k JOIN ref_contract_types t ON t.code=k.contract_type_code WHERE k.focus_country_iso2=? AND k.duplicate_of_id IS NULL AND t.direction='out'", [f]);
  const cards = [
    [nf(v.n), t('k_vvt'), nf(v.p) + ' ' + t('k_vvt_s')],
    [nf(c.n), t('k_co'), nf(c.p) + ' ' + t('k_co_s')],
    [nf(cp.n), t('k_cp'), nf(cp.w) + ' ' + t('k_cp_s')],
    [nf(k.n), t('k_ct'), nf(k.d) + ' ' + t('k_ct_s')],
    [fmtUSD(e.s), t('k_ex'), nf(e.n) + ' ' + t('k_ex_s')],
  ];
  $('kpis').innerHTML = cards.map(x => '<div class="kpi"><div class="v">' + esc(x[0]) + '</div><div class="l">' + esc(x[1]) + '</div><div class="s">' + esc(x[2]) + '</div></div>').join('');
}

/* ---------- compare set ---------- */
function toggleCmp(id) {
  const i = S.cmp.indexOf(id);
  if (i >= 0) S.cmp.splice(i, 1); else if (S.cmp.length < 4) S.cmp.push(id);
  $('cmpCount').textContent = S.cmp.length;
  renderCmpBar(); renderVvt(); if (S.tab === 'compare') renderCompare();
}
const vvtName = id => (one('SELECT name FROM vvt_items WHERE id=?', [id]).name || id);
function renderCmpBar() {
  const bar = $('cmpBar');
  if (!S.cmp.length) { bar.innerHTML = '<span class="muted">' + esc(t('cmp_none')) + '</span>'; return; }
  bar.innerHTML = '<b>' + esc(t('cmp_bar')) + ' (' + S.cmp.length + '/4):</b> ' +
    S.cmp.map(id => '<span class="chip">' + esc(vvtName(id)) + '<button type="button" data-act="cmp-rm" data-id="' + esc(id) + '" aria-label="remove">×</button></span>').join('') +
    ' <button type="button" class="btn sm" data-act="goto" data-tab="compare">' + esc(t('cmp_open')) + '</button>';
}

/* ---------- TAB 1: VVT ---------- */
function vvtFilters() {
  const f = S.focus;
  const rub = all('SELECT DISTINCT rubric_code c FROM vvt_items WHERE country_iso2=? AND rubric_code IS NOT NULL', [f]).map(r => r.c).filter(c => R.rubrics[c]);
  fillSelect($('vvtRubric'), [['', t('all_f')]].concat(rub.map(c => [c, rubname(c)]).sort(byLabel)), S.vvt.rubric);
  const cos = all('SELECT DISTINCT manufacturer_company_id c FROM vvt_items WHERE country_iso2=? AND manufacturer_company_id IS NOT NULL', [f]).map(r => r.c);
  fillSelect($('vvtCompany'), [['', t('all')]].concat(cos.map(c => [c, coname(c)]).sort(byLabel)), S.vvt.company);
  const lv = all('SELECT DISTINCT page_level c FROM vvt_items WHERE country_iso2=?', [f]).map(r => r.c);
  fillSelect($('vvtLevel'), [['', t('all')]].concat(Object.keys(R.levels).filter(c => lv.includes(c)).map(c => [c, pick(R.levels[c], 'name')])), S.vvt.level);
  fillSelect($('vvtSort'), [['score', t('s_score')], ['contracts', t('s_contracts')], ['mentions', t('s_mentions')], ['name', t('s_name')]], S.vvt.sort);
}
function renderVvt() {
  const s = S.vvt, w = ['c.country_iso2=?'], p = [S.focus];
  if (s.q.trim()) { const q = '%' + lc(s.q.trim()) + '%'; w.push('(lc(c.name) LIKE ? OR lc(c.name_ru) LIKE ? OR lc(c.id) LIKE ? OR EXISTS (SELECT 1 FROM vvt_aliases a WHERE a.vvt_id=c.id AND (lc(a.alias) LIKE ? OR a.alias_norm LIKE ?)))'); p.push(q, q, q, q, q); }
  if (s.rubric) { w.push('c.rubric_code=?'); p.push(s.rubric); }
  if (s.company) { w.push('(c.manufacturer_company_id=? OR EXISTS (SELECT 1 FROM vvt_companies vc WHERE vc.vvt_id=c.id AND vc.company_id=?))'); p.push(s.company, s.company); }
  if (s.level) { w.push('c.page_level=?'); p.push(s.level); }
  const ord = { score:'r.score_v0 DESC, c.contracts_n DESC', contracts:'c.contracts_n DESC, r.score_v0 DESC', mentions:'c.article_mentions DESC, r.score_v0 DESC', name:'lc(c.name) ASC' }[s.sort] + ', lc(c.name) ASC';
  const rows = all('SELECT c.id,c.name,c.name_ru,c.subtitle_ru,c.rubric_code,c.manufacturer_company_id mk,c.manufacturer_raw,c.page_level,c.page_url,c.contracts_n,c.partner_countries_n pc,c.article_mentions am,c.specs_n,r.score_v0 score FROM v_vvt_catalog c JOIN v_vvt_rating r ON r.id=c.id WHERE ' + w.join(' AND ') + ' ORDER BY ' + ord, p);
  const maxScore = one('SELECT max(score_v0) m FROM v_vvt_rating').m || 1;
  const shown = rows.slice(0, s.limit);
  $('vvtSummary').textContent = t('found') + ': ' + rows.length + ' · ' + t('shown') + ' ' + shown.length;
  const head = '<thead><tr><th class="num">' + t('h_rank') + '</th><th>' + t('h_vvt') + '</th><th>' + t('h_rubric') + '</th><th>' + t('h_maker') + '</th><th>' + t('h_level') + '</th><th class="num">' + t('h_contracts') + '</th><th class="num">' + t('h_countries') + '</th><th class="num">' + t('h_mentions') + '</th><th class="num">' + t('h_score') + '</th><th>' + t('h_cmp') + '</th></tr></thead>';
  const body = shown.map((r, i) => {
    const hasPage = r.page_url && r.page_level !== 'planned';
    const nm = hasPage ? '<a class="nm" href="' + esc(r.page_url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.name) + '</a>' : '<span class="nm">' + esc(r.name) + '</span>';
    const sub = lang === 'ru' && r.subtitle_ru ? '<span class="sub">' + esc(r.subtitle_ru) + '</span>' : '';
    const inC = S.cmp.includes(r.id);
    const dis = (!inC && S.cmp.length >= 4) || !r.specs_n;
    const title = !r.specs_n ? t('no_specs') : (dis ? t('cmp_full') : '');
    const mk = r.mk ? esc(coname(r.mk)) : (r.manufacturer_raw ? '<span class="muted">' + esc(r.manufacturer_raw) + '</span>' : '<span class="muted">—</span>');
    const barW = Math.round(40 * r.score / maxScore);
    return '<tr><td class="num muted">' + (i + 1) + '</td><td>' + nm + sub + '</td><td class="rub">' + esc(rubname(r.rubric_code)) + '</td><td>' + mk + '</td><td>' + lvl(r.page_level) + '</td>' +
      '<td class="num">' + r.contracts_n + '</td><td class="num">' + r.pc + '</td><td class="num">' + r.am + '</td>' +
      '<td class="num"><span class="bar" style="width:' + barW + 'px"></span>' + r.score + '</td>' +
      '<td><button type="button" class="btn sm' + (inC ? ' on' : '') + '" data-act="cmp" data-id="' + esc(r.id) + '"' + (dis ? ' disabled' : '') + ' title="' + esc(title) + '">' + esc(inC ? t('in_cmp') : t('add_cmp')) + '</button></td></tr>';
  }).join('');
  $('vvtTbl').innerHTML = head + '<tbody>' + (body || '<tr><td class="empty" colspan="10">' + t('empty') + '</td></tr>') + '</tbody>';
  const more = $('vvtMore'); more.hidden = rows.length <= s.limit; more.textContent = t('more') + ' (' + (rows.length - s.limit) + ')';
}

/* ---------- TAB 2: VTS ---------- */
function vtsBase(extra) {
  const s = S.vts, w = ['k.focus_country_iso2=?', DIRSQL[s.dir]], p = [S.focus];
  if (s.hideDup) w.push('k.duplicate_of_id IS NULL');
  return { w, p };
}
function vtsFilters() {
  const f = S.focus;
  const cs = all('SELECT DISTINCT partner_country_iso2 c FROM contracts WHERE focus_country_iso2=? AND partner_country_iso2 IS NOT NULL AND partner_country_iso2<>focus_country_iso2', [f]).map(r => r.c);
  fillSelect($('cCountry'), [['', t('all_f')]].concat(cs.map(c => [c, cname(c)]).sort(byLabel)), S.vts.country);
  const co = all('SELECT DISTINCT company_id c FROM contracts WHERE focus_country_iso2=? AND company_id IS NOT NULL', [f]).map(r => r.c);
  fillSelect($('cCompany'), [['', t('all')]].concat(co.map(c => [c, coname(c)]).sort(byLabel)), S.vts.company);
  const ty = all('SELECT DISTINCT contract_type_code c FROM contracts WHERE focus_country_iso2=?', [f]).map(r => r.c);
  fillSelect($('cType'), [['', t('all')]].concat(Object.keys(R.ctypes).filter(c => ty.includes(c)).map(c => [c, pick(R.ctypes[c], 'name')])), S.vts.type);
  const yr = all('SELECT DISTINCT sign_year y FROM contracts WHERE focus_country_iso2=? AND sign_year IS NOT NULL ORDER BY 1 DESC', [f]).map(r => r.y);
  fillSelect($('cYear'), [['', t('all')]].concat(yr.map(y => [String(y), String(y)])), S.vts.year);
}
function renderMatrix() {
  const s = S.vts, b = vtsBase();
  const base = ' FROM contracts k JOIN ref_contract_types t ON t.code=k.contract_type_code WHERE ' + b.w.join(' AND ') + ' AND k.partner_country_iso2 IS NOT NULL AND k.partner_country_iso2<>k.focus_country_iso2';
  const rows = all('SELECT k.partner_country_iso2 iso, count(*) n, count(k.amount_usd) nu, coalesce(sum(k.amount_usd),0) usd, sum(t.is_binding) bind' + base + ' GROUP BY 1', b.p);
  const rr = all('SELECT k.partner_country_iso2 iso, v.rubric_code rc, count(DISTINCT k.id) n' + base.replace('WHERE', 'JOIN contract_vvt cv ON cv.contract_id=k.id JOIN vvt_items v ON v.id=cv.vvt_id WHERE') + ' AND v.rubric_code IS NOT NULL GROUP BY 1,2', b.p);
  const top = {};
  rr.forEach(r => (top[r.iso] = top[r.iso] || []).push(r));
  rows.forEach(r => { r.name = cname(r.iso); r.top = (top[r.iso] || []).sort((a, b2) => b2.n - a.n).slice(0, 3); });
  const key = s.msort, dir = s.mdir;
  rows.sort((a, b2) => { const c = key === 'name' ? a.name.localeCompare(b2.name, lang) : (a[key] - b2[key]); return (c * dir) || a.name.localeCompare(b2.name, lang); });
  const arrow = k => (s.msort === k ? (s.mdir < 0 ? ' ▼' : ' ▲') : '');
  const head = '<thead><tr><th class="sortable" data-msort="name">' + t('h_country') + arrow('name') + '</th><th class="num sortable" data-msort="n">' + t('h_deals') + arrow('n') + '</th><th class="num">' + t('h_binding') + '</th><th class="num sortable" data-msort="usd">' + t('h_usd') + arrow('usd') + '</th><th>' + t('h_rubrics') + '</th></tr></thead>';
  const body = rows.map(r => '<tr class="clickable' + (s.country === r.iso ? ' sel' : '') + '" data-act="country" data-iso="' + r.iso + '"><td class="nm">' + esc(r.name) + '</td><td class="num">' + r.n + '</td><td class="num">' + r.bind + '</td>' +
    '<td class="num" title="' + esc(r.nu + ' / ' + r.n + ' ' + t('with_usd')) + '">' + (r.usd ? esc(fmtUSD(r.usd)) : '<span class="muted">—</span>') + '</td>' +
    '<td class="rub">' + (r.top.length ? r.top.map(x => esc(rubname(x.rc)) + ' (' + x.n + ')').join(' · ') : '—') + '</td></tr>').join('');
  $('matrixTbl').innerHTML = head + '<tbody>' + (body || '<tr><td class="empty" colspan="5">' + t('empty') + '</td></tr>') + '</tbody>';
  window.__dpgl.matrixRows = rows.length;
}
function renderContracts() {
  const s = S.vts, b = vtsBase();
  const w = b.w.slice(), p = b.p.slice();
  if (s.country) { w.push('k.partner_country_iso2=?'); p.push(s.country); }
  if (s.company) { w.push('k.company_id=?'); p.push(s.company); }
  if (s.type) { w.push('k.contract_type_code=?'); p.push(s.type); }
  if (s.year) { w.push('k.sign_year=?'); p.push(Number(s.year)); }
  if (s.onlyUsd) w.push('k.amount_usd IS NOT NULL');
  if (s.q.trim()) { w.push('(lc(k.title) LIKE ? OR lc(k.raw_vvt) LIKE ? OR lc(k.notes) LIKE ?)'); const q = '%' + lc(s.q.trim()) + '%'; p.push(q, q, q); }
  const from = ' FROM contracts k JOIN ref_contract_types t ON t.code=k.contract_type_code LEFT JOIN vvt_items v ON v.id=k.vvt_id WHERE ' + w.join(' AND ');
  const agg = one('SELECT count(*) n, count(k.amount_usd) nu, coalesce(sum(k.amount_usd),0) usd' + from, p);
  const rows = all('SELECT k.id,k.partner_country_iso2 iso,k.company_id,k.raw_company,k.contract_type_code ty,k.title,k.sign_year y,k.amount_usd usd,k.raw_amount,k.vvt_id,v.name vname,k.source_url,k.status,k.confidence_code cf,(k.duplicate_of_id IS NOT NULL) dup' + from + ' ORDER BY coalesce(k.sign_year,0) DESC, coalesce(k.amount_usd,0) DESC, k.id DESC LIMIT ' + s.limit, p);
  $('cSummary').innerHTML = t('found') + ': <b>' + nf(agg.n) + '</b> ' + t('deals_word') + ' · ' + t('with_usd') + ': ' + nf(agg.nu) + ' · ' + t('total_usd') + ': <b>' + esc(fmtUSD(agg.usd)) + '</b>' +
    (s.country ? ' · <button type="button" class="btn sm" data-act="country" data-iso="">' + esc(cname(s.country)) + ' ✕ ' + esc(t('reset_country')) + '</button>' : '');
  const head = '<thead><tr><th class="num">' + t('h_year') + '</th><th>' + t('h_country') + '</th><th>' + t('h_company') + '</th><th>' + t('h_type') + '</th><th>' + t('h_subject') + '</th><th>' + t('h_vvt1') + '</th><th class="num">' + t('h_amount') + '</th><th>' + t('h_source') + '</th></tr></thead>';
  const body = rows.map(r => {
    const tp = R.ctypes[r.ty] ? pick(R.ctypes[r.ty], 'name') : r.ty;
    const v = r.vvt_id ? '<span class="nm">' + esc(r.vname || r.vvt_id) + '</span>' : '<span class="muted">—</span>';
    const co = r.company_id ? esc(coname(r.company_id)) : '<span class="muted">' + esc(r.raw_company || '—') + '</span>';
    const amt = r.usd != null ? '<b>' + esc(fmtUSD(r.usd)) + '</b>' : '<span class="muted">—</span>';
    const cf = r.cf && R.conf[r.cf] ? pick(R.conf[r.cf], 'name') : '';
    return '<tr><td class="num">' + (r.y || '—') + '</td><td class="nowrap">' + esc(cname(r.iso)) + '</td><td>' + co + '</td><td><span class="pill type">' + esc(tp) + '</span>' + (r.dup ? ' <span class="pill dup">' + esc(t('dup')) + '</span>' : '') + '</td>' +
      '<td>' + esc(r.title) + (r.status ? '<span class="sub">' + esc(r.status) + '</span>' : '') + '</td><td>' + v + '</td><td class="num" title="' + esc(r.raw_amount || '') + '">' + amt + '</td>' +
      '<td>' + (r.source_url ? '<a href="' + esc(r.source_url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(cf) + '">' + esc(t('src')) + ' ↗</a>' : '') + '</td></tr>';
  }).join('');
  $('cTbl').innerHTML = head + '<tbody>' + (body || '<tr><td class="empty" colspan="8">' + t('empty') + '</td></tr>') + '</tbody>';
  const more = $('cMore'); more.hidden = agg.n <= s.limit; more.textContent = t('more') + ' (' + (agg.n - s.limit) + ')';
  window.__dpgl.contractsRows = agg.n;
}
function renderVts() {
  document.querySelectorAll('#vtsDir button').forEach(b => b.classList.toggle('on', b.dataset.dir === S.vts.dir));
  $('dirHint').textContent = t('hint_' + S.vts.dir);
  $('vtsHideDup').checked = S.vts.hideDup;
  renderMatrix(); renderContracts();
}

/* ---------- TAB 3: companies ---------- */
function coFilters() {
  const gs = all('SELECT DISTINCT group_code c FROM companies WHERE country_iso2=? AND group_code IS NOT NULL', [S.focus]).map(r => r.c).filter(c => R.groups[c]);
  fillSelect($('coGroup'), [['', t('all_f')]].concat(Object.keys(R.groups).filter(c => gs.includes(c)).map(c => [c, pick(R.groups[c], 'name')])), S.co.group);
  fillSelect($('coSort'), [['contracts', t('co_s_contracts')], ['countries', t('co_s_countries')], ['vvt', t('co_s_vvt')], ['rev', t('co_s_rev')], ['name', t('co_s_name')]], S.co.sort);
}
function renderCompanies() {
  const s = S.co, w = ['s.country_iso2=?', "s.org_type='company'"], p = [S.focus];
  if (s.q.trim()) { const q = '%' + lc(s.q.trim()) + '%'; w.push('(lc(s.name_ru) LIKE ? OR lc(s.id) LIKE ? OR lc(c.name_en) LIKE ? OR EXISTS (SELECT 1 FROM company_aliases a WHERE a.company_id=s.id AND lc(a.alias) LIKE ?))'); p.push(q, q, q, q); }
  if (s.group) { w.push('s.group_code=?'); p.push(s.group); }
  if (s.onlyPage) w.push("s.page_level IN ('full','extended','basic')");
  const ord = { contracts:'s.contracts_n DESC, s.partner_countries_n DESC', countries:'s.partner_countries_n DESC, s.contracts_n DESC', vvt:'s.vvt_n DESC, s.contracts_n DESC', rev:'coalesce(s.last_revenue_usd,0) DESC', name:'lc(s.name_ru) ASC' }[s.sort] + ', lc(s.name_ru) ASC';
  const rows = all("SELECT s.id,s.name_ru,c.name_en,s.group_code,s.page_level,s.vvt_n,s.contracts_n,s.partner_countries_n pc,s.last_revenue_usd rev,c.page_url," +
    "(SELECT fiscal_year FROM company_financials f WHERE f.company_id=s.id AND f.metric_code='revenue' AND f.is_partial=0 AND f.value_usd IS NOT NULL ORDER BY fiscal_year DESC LIMIT 1) rev_y," +
    "(SELECT value_usd FROM company_financials f WHERE f.company_id=s.id AND f.metric_code='export' AND f.is_partial=0 AND f.value_usd IS NOT NULL ORDER BY fiscal_year DESC LIMIT 1) exp," +
    "(SELECT fiscal_year FROM company_financials f WHERE f.company_id=s.id AND f.metric_code='export' AND f.is_partial=0 AND f.value_usd IS NOT NULL ORDER BY fiscal_year DESC LIMIT 1) exp_y " +
    'FROM v_company_summary s JOIN companies c ON c.id=s.id WHERE ' + w.join(' AND ') + ' ORDER BY ' + ord, p);
  const shown = rows.slice(0, s.limit);
  $('coSummary').textContent = t('found') + ': ' + rows.length + ' · ' + t('shown') + ' ' + shown.length;
  const head = '<thead><tr><th>' + t('h_company') + '</th><th>' + t('h_group') + '</th><th>' + t('h_level') + '</th><th class="num">' + t('h_contracts') + '</th><th class="num">' + t('h_countries') + '</th><th class="num">' + t('h_vvtn') + '</th><th class="num">' + t('h_rev') + '</th><th class="num">' + t('h_exp') + '</th><th>' + t('h_page') + '</th></tr></thead>';
  const body = shown.map(r => {
    const nm = lang === 'en' ? (r.name_en || r.name_ru) : r.name_ru;
    const link = r.page_url && r.page_level !== 'planned' ? '<a href="' + esc(r.page_url) + '" target="_blank" rel="noopener noreferrer">' + esc(t('open_page')) + ' ↗</a>' : '<span class="muted">' + esc(r.page_level === 'planned' ? t('queued') : t('no_page')) + '</span>';
    return '<tr class="clickable' + (s.sel === r.id ? ' sel' : '') + '" data-act="company" data-id="' + esc(r.id) + '"><td class="nm">' + esc(nm) + '</td><td class="rub">' + esc(R.groups[r.group_code] ? pick(R.groups[r.group_code], 'name') : '') + '</td><td>' + lvl(r.page_level) + '</td>' +
      '<td class="num">' + r.contracts_n + '</td><td class="num">' + r.pc + '</td><td class="num">' + r.vvt_n + '</td>' +
      '<td class="num">' + (r.rev != null ? esc(fmtUSD(r.rev)) + '<span class="sub">' + r.rev_y + '</span>' : '<span class="muted">—</span>') + '</td>' +
      '<td class="num">' + (r.exp != null ? esc(fmtUSD(r.exp)) + '<span class="sub">' + r.exp_y + '</span>' : '<span class="muted">—</span>') + '</td><td>' + link + '</td></tr>';
  }).join('');
  $('coTbl').innerHTML = head + '<tbody>' + (body || '<tr><td class="empty" colspan="9">' + t('empty') + '</td></tr>') + '</tbody>';
  const more = $('coMore'); more.hidden = rows.length <= s.limit; more.textContent = t('more') + ' (' + (rows.length - s.limit) + ')';
  window.__dpgl.companyRows = rows.length;
}
function fmtMetric(m, f) {
  const kind = m && m.kind;
  if (kind === 'pct') return f.value_num != null ? nf(f.value_num, 1) + ' %' : null;
  if (kind === 'count') return f.value_num != null ? nf(f.value_num, 0) : null;
  if (f.value_usd != null) return fmtUSD(f.value_usd);
  if (f.value_num != null && !f.currency_code) return nf(f.value_num, 1);
  return null;
}
function renderCompanyCard() {
  const id = S.co.sel, card = $('coCard');
  if (!id) { card.hidden = true; card.innerHTML = ''; return; }
  const c = one('SELECT * FROM companies WHERE id=?', [id]);
  if (!c.id) { card.hidden = true; return; }
  const fin = all('SELECT fiscal_year y,metric_code m,value_num,currency_code,value_usd,value_text,is_partial,period_label FROM company_financials WHERE company_id=? AND fiscal_year IS NOT NULL ORDER BY fiscal_year DESC, id', [id]);
  const years = [...new Set(fin.map(f => f.y))].slice(0, 6);
  const metrics = Object.keys(R.metrics).filter(m => fin.some(f => f.m === m && years.includes(f.y) && fmtMetric(R.metrics[m], f) != null));
  let finHtml;
  if (!metrics.length) finHtml = '<p class="muted">' + esc(t('fin_none')) + '</p>';
  else {
    finHtml = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + t('metric') + '</th>' + years.map(y => '<th class="num">' + y + '</th>').join('') + '</tr></thead><tbody>' +
      metrics.map(m => '<tr><td class="nm">' + esc(pick(R.metrics[m], 'name')) + '</td>' + years.map(y => {
        const cell = fin.filter(f => f.m === m && f.y === y && fmtMetric(R.metrics[m], f) != null);
        if (!cell.length) return '<td class="num muted">—</td>';
        const f = cell[0];
        return '<td class="num" title="' + esc(cell.map(x => x.value_text || '').join(' | ')) + '">' + esc(fmtMetric(R.metrics[m], f)) + (f.is_partial ? ' <span class="muted">(' + esc(f.period_label || t('partial')) + ')</span>' : '') + '</td>';
      }).join('') + '</tr>').join('') + '</tbody></table></div>';
  }
  const vv = all('SELECT v.id,v.name,v.page_url,v.page_level,v.rubric_code FROM vvt_companies vc JOIN vvt_items v ON v.id=vc.vvt_id WHERE vc.company_id=? UNION SELECT v.id,v.name,v.page_url,v.page_level,v.rubric_code FROM vvt_items v WHERE v.manufacturer_company_id=? ORDER BY 2', [id, id]);
  const ct = all('SELECT k.id,k.partner_country_iso2 iso,k.sign_year y,k.title,k.amount_usd usd,k.contract_type_code ty FROM contracts k WHERE k.duplicate_of_id IS NULL AND (k.company_id=? OR EXISTS (SELECT 1 FROM contract_companies cc WHERE cc.contract_id=k.id AND cc.company_id=?)) ORDER BY coalesce(k.sign_year,0) DESC, coalesce(k.amount_usd,0) DESC', [id, id]);
  const pcs = {};
  ct.forEach(k => { if (k.iso && k.iso !== S.focus) pcs[k.iso] = (pcs[k.iso] || 0) + 1; });
  const nm = lang === 'en' ? (c.name_en || c.name_ru) : c.name_ru;
  const facts = [];
  if (R.groups[c.group_code]) facts.push(pick(R.groups[c.group_code], 'name'));
  if (c.founded_year) facts.push(t('founded') + ': ' + c.founded_year);
  if (c.ownership_raw && lang === 'ru') facts.push(t('ownership') + ': ' + c.ownership_raw);
  if (c.website) facts.push(t('site') + ': ' + c.website);
  card.hidden = false;
  card.innerHTML = '<header><div><h3>' + esc(nm) + '</h3><div class="facts">' + facts.map(x => '<span>' + esc(x) + '</span>').join('') + '<span>' + lvl(c.page_level) + '</span>' +
    (c.page_url && c.page_level !== 'planned' ? '<a href="' + esc(c.page_url) + '" target="_blank" rel="noopener noreferrer">' + esc(t('open_page')) + ' ↗</a>' : '') + '</div></div><button type="button" class="btn sm" data-act="company-close">' + esc(t('close')) + ' ✕</button></header>' +
    (c.summary_ru && lang === 'ru' ? '<p>' + esc(c.summary_ru.length > 420 ? c.summary_ru.slice(0, 420) + '…' : c.summary_ru) + '</p>' : '') +
    '<h4>' + esc(t('fin_h')) + '</h4>' + finHtml +
    '<div class="grid2"><div><h4>' + esc(t('his_vvt')) + ' (' + vv.length + ')</h4>' + (vv.length ? '<div class="cchips">' + vv.map(v => (v.page_url && v.page_level !== 'planned' ? '<a class="chip link" href="' + esc(v.page_url) + '" target="_blank" rel="noopener noreferrer">' + esc(v.name) + '</a>' : '<span class="chip link">' + esc(v.name) + '</span>')).join('') + '</div>' : '<span class="muted">—</span>') +
    '<h4>' + esc(t('his_countries')) + ' (' + Object.keys(pcs).length + ')</h4>' + (Object.keys(pcs).length ? '<div class="cchips">' + Object.keys(pcs).sort((a, b) => pcs[b] - pcs[a]).map(i => '<button type="button" class="chip link" data-act="to-country" data-iso="' + i + '" data-co="' + esc(id) + '">' + esc(cname(i)) + ' · ' + pcs[i] + '</button>').join('') + '</div>' : '<span class="muted">—</span>') + '</div>' +
    '<div><h4>' + esc(t('his_contracts')) + ' (' + ct.length + ')</h4><div class="tbl-wrap" style="max-height:340px;overflow:auto"><table class="tbl"><tbody>' +
    (ct.slice(0, 30).map(k => '<tr><td class="num">' + (k.y || '—') + '</td><td class="nowrap">' + esc(cname(k.iso)) + '</td><td>' + esc(k.title) + '</td><td class="num">' + (k.usd != null ? esc(fmtUSD(k.usd)) : '') + '</td></tr>').join('') || '<tr><td class="empty">—</td></tr>') +
    '</tbody></table></div></div></div>';
}

/* ---------- TAB 4: compare ---------- */
const KEY_LABELS = {
 type:['Класс / тип','Type / class'], purpose:['Назначение','Purpose'], dimensions:['Габариты','Dimensions'], length:['Длина','Length'], wingspan:['Размах крыла','Wingspan'], diameter:['Диаметр','Diameter'], caliber:['Калибр','Calibre'],
 mass:['Масса','Mass'], mtow:['Макс. взлётная масса','MTOW'], payload:['Полезная нагрузка','Payload'], displacement:['Водоизмещение','Displacement'], crew:['Экипаж','Crew'],
 speed:['Скорость','Speed'], max_speed:['Макс. скорость','Max speed'], cruise_speed:['Крейсерская скорость','Cruise speed'], range:['Дальность','Range'], effective_range:['Эффективная дальность','Effective range'], radius:['Радиус действия','Radius of action'],
 endurance:['Продолжительность полёта','Endurance'], ceiling:['Потолок / высота','Ceiling / altitude'], engine:['Двигатель','Engine'], power:['Мощность','Power'], thrust:['Тяга','Thrust'],
 armament:['Вооружение','Armament'], warhead:['Боевая часть','Warhead'], sensors_payload:['Сенсоры / боевая нагрузка','Sensors / payload'], guidance:['Наведение','Guidance'], datalink:['Связь / передача данных','Communications'],
 accuracy:['Точность','Accuracy'], rate_of_fire:['Темп стрельбы','Rate of fire'], muzzle_velocity:['Начальная скорость','Muzzle velocity'], magazine:['Боекомплект','Magazine'], carriers:['Носители','Carriers'], orbit:['Орбита','Orbit'],
 developer_status:['Разработчик / статус','Developer / status'], export:['Экспорт','Export'], history:['История','History'], variants:['Модификации','Variants'],
};
const KEY_ORDER = Object.keys(KEY_LABELS);
const specLabel = k => (R.specdefs[k] ? pick(R.specdefs[k], 'name') : (KEY_LABELS[k] ? KEY_LABELS[k][lang === 'en' ? 1 : 0] : ''));
const specOrder = k => (R.specdefs[k] && R.specdefs[k].sort_order != null ? R.specdefs[k].sort_order : (KEY_ORDER.indexOf(k) < 0 ? 99 : KEY_ORDER.indexOf(k)));
const specDir = k => (R.specdefs[k] ? R.specdefs[k].better_direction : 'neutral');
const strip = s => String(s || '').replace(/\s+\d+$/, '').trim();
function renderPicker() {
  const q = lc($('cmpQ').value.trim()), box = $('pickList');
  if (!q && document.activeElement !== $('cmpQ')) { box.hidden = true; return; }
  const rows = all('SELECT c.id,c.name,c.specs_n,c.page_level FROM v_vvt_catalog c WHERE c.country_iso2=? AND c.specs_n>0 AND (lc(c.name) LIKE ? OR lc(c.id) LIKE ? OR EXISTS (SELECT 1 FROM vvt_aliases a WHERE a.vvt_id=c.id AND lc(a.alias) LIKE ?)) ORDER BY c.specs_n DESC, lc(c.name) LIMIT 30', [S.focus, '%' + q + '%', '%' + q + '%', '%' + q + '%']);
  box.hidden = false;
  box.innerHTML = rows.length ? rows.map(r => '<button type="button" data-act="cmp-add" data-id="' + esc(r.id) + '"' + (S.cmp.includes(r.id) ? ' disabled' : '') + '><span>' + esc(r.name) + '</span><span class="muted">' + r.specs_n + ' ' + (lang === 'ru' ? 'парам.' : 'specs') + '</span></button>').join('') : '<div class="none">' + esc(t('empty')) + '</div>';
}
function specCell(rows, bestKey) {
  if (!rows.length) return '<span class="muted">—</span>';
  return rows.map(r => {
    const unit = r.unit_code ? (R.units[r.unit_code] ? pick(R.units[r.unit_code], 'name') : r.unit_code) : '';
    const txt = String(r.value_text || '').trim();
    let h = '';
    if (r.value_num != null) {
      const isBest = bestKey && r.si != null && r.si === bestKey.v;
      h += '<span class="numchip' + (isBest ? ' best' : '') + '"><b>' + esc(nf(r.value_num, 2)) + '</b>' + (unit ? '<i>' + esc(unit) + '</i>' : '') + '</span>';
      if (txt.length > 24) h += '<span class="vtxt" title="' + esc(txt) + '">' + esc(txt.length > 150 ? txt.slice(0, 150) + '…' : txt) + '</span>';
    } else h += '<span title="' + esc(txt) + '">' + esc(txt.length > 220 ? txt.slice(0, 220) + '…' : txt) + '</span>';
    return '<div class="val">' + (r.sub ? '<span class="vlabel">' + esc(r.sub) + '</span>' : '') + h + '</div>';
  }).join('');
}
function renderCompare() {
  $('cmpCount').textContent = S.cmp.length;
  $('cmpChips').innerHTML = S.cmp.map(id => '<span class="chip">' + esc(vvtName(id)) + '<button type="button" data-act="cmp-rm" data-id="' + esc(id) + '" aria-label="remove">×</button></span>').join('');
  const tbl = $('cmpTbl');
  if (S.cmp.length < 2) { $('cmpSummary').textContent = ''; tbl.innerHTML = '<tbody><tr><td class="empty">' + esc(t('cmp_need')) + '</td></tr></tbody>'; return; }
  const ids = S.cmp.slice();
  const specs = all('SELECT s.id,s.vvt_id,s.spec_key,s.spec_name_ru,s.spec_name_en,s.value_num,s.value_text,s.unit_code,s.sort_order FROM vvt_specs s WHERE s.vvt_id IN (' + ph(ids.length) + ') ORDER BY s.sort_order,s.id', ids);
  const groups = new Map();
  specs.forEach(r => {
    const nmRu = strip(r.spec_name_ru), nmEn = strip(r.spec_name_en);
    const gk = r.spec_key === 'misc' ? 'misc:' + lc(nmRu) : r.spec_key;
    if (!groups.has(gk)) groups.set(gk, { gk, key: r.spec_key, label: r.spec_key === 'misc' ? (lang === 'en' && nmEn ? nmEn : nmRu) : (specLabel(r.spec_key) || (lang === 'en' && nmEn ? nmEn : nmRu)), by: {} });
    const g = groups.get(gk);
    const f = r.unit_code && R.units[r.unit_code] ? R.units[r.unit_code].f : null;
    r.si = r.value_num != null && f ? r.value_num * f : null;
    r.qty = r.unit_code && R.units[r.unit_code] ? R.units[r.unit_code].quantity : null;
    const base = specLabel(r.spec_key);
    const mine = lang === 'en' && nmEn ? nmEn : nmRu;
    r.sub = r.spec_key !== 'misc' && mine && base && lc(mine) !== lc(base) ? mine : '';
    (g.by[r.vvt_id] = g.by[r.vvt_id] || []).push(r);
  });
  const arr = [...groups.values()].map(g => ({ ...g, cover: ids.filter(i => g.by[i]).length }));
  arr.sort((a, b) => (b.cover - a.cover) || (specOrder(a.key) - specOrder(b.key)) || a.label.localeCompare(b.label, lang));
  const meta = {}; all('SELECT id,name,page_url,page_level FROM vvt_items WHERE id IN (' + ph(ids.length) + ')', ids).forEach(r => meta[r.id] = r);
  const head = '<thead><tr><th>' + t('cmp_param') + '</th>' + ids.map(i => '<th>' + (meta[i] && meta[i].page_url && meta[i].page_level !== 'planned' ? '<a href="' + esc(meta[i].page_url) + '" target="_blank" rel="noopener noreferrer">' + esc(meta[i].name) + '</a>' : esc(i)) + '</th>').join('') + '</tr></thead>';
  const body = arr.map(g => {
    const all2 = ids.flatMap(i => g.by[i] || []).filter(r => r.si != null);
    let bestKey = null;
    const qtys = new Set(all2.map(r => r.qty));
    const dir = specDir(g.key);
    if (dir !== 'neutral' && all2.length >= 2 && qtys.size === 1 && new Set(all2.map(r => r.vvt_id)).size >= 2) bestKey = { v: dir === 'lower' ? Math.min(...all2.map(r => r.si)) : Math.max(...all2.map(r => r.si)) };
    const d = R.specdefs[g.key];
    const desc = d ? pick(d, 'description') : '';
    const dirTag = d ? '<span class="dir dir-' + esc(dir) + '">' + esc(t('dir_' + dir)) + '</span>' : '';
    const helpBtn = desc ? ' <button type="button" class="qhelp" data-act="spec-help" data-gk="' + esc(g.gk) + '" title="' + esc(desc) + '" aria-label="' + esc(t('spec_help')) + '" aria-expanded="' + (S.help[g.gk] ? 'true' : 'false') + '">?</button>' : '';
    const helpBox = desc && S.help[g.gk] ? '<div class="spec-desc">' + esc(desc) + ' ' + dirTag + '</div>' : '';
    return '<tr data-dir="' + esc(dir) + '"><td><span class="plabel">' + esc(g.label) + '</span>' + helpBtn + helpBox + '</td>' + ids.map(i => '<td>' + specCell(g.by[i] || [], bestKey) + '</td>').join('') + '</tr>';
  }).join('');
  tbl.innerHTML = head + '<tbody>' + (body || '<tr><td class="empty" colspan="' + (ids.length + 1) + '">' + t('cmp_no_match') + '</td></tr>') + '</tbody>';
  $('cmpSummary').textContent = t('cmp_selected') + ': ' + ids.length + ' · ' + (lang === 'ru' ? 'параметров: ' : 'parameters: ') + arr.length + ' · ' + (lang === 'ru' ? 'общих для всех: ' : 'common to all: ') + arr.filter(g => g.cover === ids.length).length;
  window.__dpgl.cmpRows = arr.length;
}

/* ---------- TAB 5: glossary ---------- */
function glFilters() {
  const m = S.gl.mode;
  document.querySelectorAll('#glMode button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  let cats = [], ctry = [];
  if (m === 'terms') { cats = all('SELECT DISTINCT category c FROM ref_glossary ORDER BY 1').map(r => [r.c, t('cat_' + r.c)]); ctry = all('SELECT DISTINCT country_iso2 c FROM ref_glossary WHERE country_iso2 IS NOT NULL').map(r => r.c); }
  else if (m === 'abbr') { cats = all('SELECT DISTINCT lang c FROM ref_abbreviations ORDER BY 1').map(r => [r.c, r.c.toUpperCase()]); ctry = all('SELECT DISTINCT country_iso2 c FROM ref_abbreviations WHERE country_iso2 IS NOT NULL').map(r => r.c); }
  else { cats = [['higher', t('dir_higher')], ['lower', t('dir_lower')], ['neutral', t('dir_neutral')]]; }
  $('glCatLbl').textContent = m === 'abbr' ? t('gl_lang') : (m === 'specs' ? t('gl_dir') : t('gl_cat'));
  fillSelect($('glCat'), [['', t('all_f')]].concat(cats), S.gl.cat);
  S.gl.cat = $('glCat').value;
  $('glCountryWrap').hidden = m === 'specs';
  fillSelect($('glCountry'), [['', t('all_f')], ['_common', t('gl_common')]].concat(ctry.map(c => [c, cname(c)]).sort(byLabel)), S.gl.country);
  S.gl.country = $('glCountry').value;
  $('glQ').value = S.gl.q;
}
function glMatch(q, fields) { if (!q) return true; return fields.some(f => lc(f).includes(q)); }
function renderGlossary() {
  const m = S.gl.mode, q = lc(S.gl.q.trim()), cat = S.gl.cat, ctry = S.gl.country, box = $('glList');
  const ctryOk = r => !ctry || (ctry === '_common' ? !r.country_iso2 : r.country_iso2 === ctry);
  let html = '', n = 0;
  if (m === 'terms') {
    const rows = all('SELECT * FROM ref_glossary ORDER BY term_ru').filter(r => (!cat || r.category === cat) && ctryOk(r) && glMatch(q, [r.code, r.term_ru, r.term_en, r.term_local, r.definition_ru, r.definition_en, r.editorial_rule]));
    rows.sort((a, b) => pick(a, 'term').localeCompare(pick(b, 'term'), lang));
    n = rows.length;
    html = rows.map(r => '<article class="gl-card"><header><b>' + esc(pick(r, 'term')) + '</b>' + (lang === 'ru' && r.term_en ? ' <span class="muted">· ' + esc(r.term_en) + '</span>' : (lang === 'en' && r.term_ru ? ' <span class="muted">· ' + esc(r.term_ru) + '</span>' : '')) +
      (r.term_local ? ' <span class="tag tr">' + esc(r.term_local) + '</span>' : '') + ' <span class="tag">' + esc(t('cat_' + r.category)) + '</span>' + (r.country_iso2 ? ' <span class="tag">' + esc(cname(r.country_iso2)) + '</span>' : '') + '</header>' +
      '<p>' + esc(pick(r, 'definition')) + '</p>' + (r.editorial_rule ? '<div class="rule"><b>' + esc(t('gl_rule')) + ':</b> ' + esc(r.editorial_rule) + '</div>' : '') + '</article>').join('');
  } else if (m === 'abbr') {
    const rows = all('SELECT a.*, g.term_ru g_ru, g.term_en g_en FROM ref_abbreviations a LEFT JOIN ref_glossary g ON g.code=a.glossary_code ORDER BY a.abbr').filter(r => (!cat || r.lang === cat) && ctryOk(r) && glMatch(q, [r.abbr, r.expansion_orig, r.expansion_ru, r.expansion_en, r.notes_ru]));
    n = rows.length;
    html = '<div class="tbl-wrap"><table class="tbl gl-tbl"><thead><tr><th>' + esc(lang === 'ru' ? 'Сокращение' : 'Abbreviation') + '</th><th>' + esc(t('gl_expansion')) + '</th><th>' + esc(t('gl_orig')) + '</th><th>' + esc(t('gl_lang')) + '</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td><b>' + esc(r.abbr) + '</b>' + (r.country_iso2 ? ' <span class="tag">' + esc(r.country_iso2) + '</span>' : '') + '</td><td>' + esc(pick(r, 'expansion')) +
        (r.company_id && R.companies[r.company_id] && R.companies[r.company_id].page_url && R.companies[r.company_id].page_level !== 'planned' ? ' <a href="' + esc(R.companies[r.company_id].page_url) + '" target="_blank" rel="noopener noreferrer">' + esc(t('open_page')) + ' ↗</a>' : '') +
        (r.g_ru ? '<div class="muted sm">→ ' + esc(lang === 'en' ? (r.g_en || r.g_ru) : r.g_ru) + '</div>' : '') + (r.notes_ru && lang === 'ru' ? '<div class="rule sm">' + esc(r.notes_ru) + '</div>' : '') + '</td><td class="muted">' + esc(r.expansion_orig || '') + '</td><td>' + esc(String(r.lang).toUpperCase()) + '</td></tr>').join('') + '</tbody></table></div>';
  } else {
    const used = {}; all('SELECT spec_key k, count(*) n FROM vvt_specs GROUP BY 1').forEach(r => used[r.k] = r.n);
    const rows = Object.values(R.specdefs).filter(r => (!cat || r.better_direction === cat) && glMatch(q, [r.spec_key, r.name_ru, r.name_en, r.description_ru, r.description_en]));
    n = rows.length;
    html = rows.map(r => { let rubs = []; try { rubs = JSON.parse(r.applicable_rubrics || '[]'); } catch (e) {}
      return '<article class="gl-card"><header><b>' + esc(pick(r, 'name')) + '</b> <span class="muted">· ' + esc(lang === 'ru' ? r.name_en : r.name_ru) + '</span> <code>' + esc(r.spec_key) + '</code> <span class="dir dir-' + esc(r.better_direction) + '">' + esc(t('dir_' + r.better_direction)) + '</span></header>' +
        '<p>' + esc(pick(r, 'description')) + '</p><p class="muted sm">' + (r.base_unit_code ? esc(t('gl_unit')) + ': ' + esc(R.units[r.base_unit_code] ? pick(R.units[r.base_unit_code], 'name') : r.base_unit_code) + ' · ' : '') +
        (lang === 'ru' ? 'строк ТТХ в базе: ' : 'spec rows in DB: ') + (used[r.spec_key] || 0) + (rubs.length ? ' · ' + esc(t('gl_rubrics')) + ': ' + esc(rubs.map(rubname).filter(Boolean).join(', ')) : '') + '</p></article>'; }).join('');
  }
  $('glSummary').textContent = t('gl_found') + ': ' + n;
  box.innerHTML = html || '<p class="empty">' + esc(t('empty')) + '</p>';
  window.__dpgl.glRows = n;
}

/* ---------- shell ---------- */
function showTab(tab) {
  S.tab = tab;
  document.querySelectorAll('.tab-btn').forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
  document.querySelectorAll('.tab-panel').forEach(p => { const on = p.id === 'tab-' + tab; p.hidden = !on; p.classList.toggle('active', on); });
  if (location.hash.slice(1) !== tab) history.replaceState(null, '', '#' + tab);
  if (tab === 'vvt') { renderCmpBar(); renderVvt(); }
  if (tab === 'vts') renderVts();
  if (tab === 'companies') { renderCompanies(); renderCompanyCard(); }
  if (tab === 'compare') renderCompare();
  if (tab === 'glossary') { glFilters(); renderGlossary(); }
  if (tab === 'platforms' && window.DPGLPlatforms) DPGLPlatforms.render();
}
function renderFoot() {
  const m = {}; all('SELECT key,value FROM db_meta').forEach(r => m[r.key] = r.value);
  const ver = (window.__dpgl.sqljsVersion || '');
  $('foot').textContent = t('footer') + ' · ' + (m.built_at || '') + ' · ' + (m.site_ref_commit || '') + ' · sql.js ' + ver + ' · ' + t('loaded') + ' ' + Math.round(perf.dbReady - perf.t0) + ' ' + t('ms');
}
function renderMeta() {
  const n = one('SELECT count(*) c FROM sqlite_master').c;
  $('metaLine').textContent = (lang === 'ru' ? 'SQLite в браузере · живые запросы · ' : 'SQLite in the browser · live queries · ') + cname(S.focus);
}
function fullRender() {
  applyStatic(); renderFocus(); renderKpi(); renderMeta();
  vvtFilters(); vtsFilters(); coFilters();
  $('vvtQ').value = S.vvt.q; $('cQ').value = S.vts.q; $('coQ').value = S.co.q; $('cOnlyUsd').checked = S.vts.onlyUsd; $('coOnlyPage').checked = S.co.onlyPage;
  $('cmpCount').textContent = S.cmp.length;
  showTab(S.tab); renderFoot();
}
function resetForFocus() { if (window.DPGLPlatforms) DPGLPlatforms.reset(); S.vvt = { q:'', rubric:'', company:'', level:'', sort:'score', limit:PAGE }; S.vts = { ...S.vts, country:'', company:'', type:'', year:'', onlyUsd:false, q:'', limit:PAGE }; S.co = { q:'', group:'', onlyPage:false, sort:'contracts', limit:PAGE, sel:null }; S.cmp = defaultCmp(); }
function defaultCmp() {
  const want = ['akinci', 'tb2', 'anka'];
  const have = want.filter(id => one('SELECT count(*) c FROM vvt_specs WHERE vvt_id=?', [id]).c > 0);
  if (have.length >= 3) return have;
  return all('SELECT vvt_id id FROM vvt_specs s JOIN vvt_items v ON v.id=s.vvt_id WHERE v.country_iso2=? GROUP BY 1 ORDER BY count(DISTINCT spec_key) DESC LIMIT 3', [S.focus]).map(r => r.id);
}
const debounce = (fn, ms) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; };

function bind() {
  document.querySelectorAll('.tab-btn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (['vvt', 'vts', 'companies', 'compare', 'glossary', 'platforms'].includes(h) && h !== S.tab) showTab(h); });
  document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => { lang = b.dataset.lang; try { localStorage.setItem('dpgl_lang', lang); } catch (e) {} fullRender(); }));
  $('focusSel').addEventListener('change', e => { S.focus = e.target.value; resetForFocus(); fullRender(); });
  // VVT
  $('vvtQ').addEventListener('input', debounce(e => { S.vvt.q = e.target.value; S.vvt.limit = PAGE; renderVvt(); }, 120));
  [['vvtRubric', 'rubric'], ['vvtCompany', 'company'], ['vvtLevel', 'level'], ['vvtSort', 'sort']].forEach(([id, k]) => $(id).addEventListener('change', e => { S.vvt[k] = e.target.value; S.vvt.limit = PAGE; renderVvt(); }));
  $('vvtMore').addEventListener('click', () => { S.vvt.limit += PAGE; renderVvt(); });
  // VTS
  document.querySelectorAll('#vtsDir button').forEach(b => b.addEventListener('click', () => { S.vts.dir = b.dataset.dir; S.vts.limit = PAGE; renderVts(); }));
  $('vtsHideDup').addEventListener('change', e => { S.vts.hideDup = e.target.checked; S.vts.limit = PAGE; renderVts(); });
  [['cCountry', 'country'], ['cCompany', 'company'], ['cType', 'type'], ['cYear', 'year']].forEach(([id, k]) => $(id).addEventListener('change', e => { S.vts[k] = e.target.value; S.vts.limit = PAGE; renderVts(); }));
  $('cOnlyUsd').addEventListener('change', e => { S.vts.onlyUsd = e.target.checked; S.vts.limit = PAGE; renderContracts(); });
  $('cQ').addEventListener('input', debounce(e => { S.vts.q = e.target.value; S.vts.limit = PAGE; renderContracts(); }, 120));
  $('cMore').addEventListener('click', () => { S.vts.limit += PAGE; renderContracts(); });
  $('matrixTbl').addEventListener('click', e => { const th = e.target.closest('th[data-msort]'); if (th) { const k = th.dataset.msort; if (S.vts.msort === k) S.vts.mdir *= -1; else { S.vts.msort = k; S.vts.mdir = k === 'name' ? 1 : -1; } renderMatrix(); } });
  // companies
  $('coQ').addEventListener('input', debounce(e => { S.co.q = e.target.value; S.co.limit = PAGE; renderCompanies(); }, 120));
  [['coGroup', 'group'], ['coSort', 'sort']].forEach(([id, k]) => $(id).addEventListener('change', e => { S.co[k] = e.target.value; S.co.limit = PAGE; renderCompanies(); }));
  $('coOnlyPage').addEventListener('change', e => { S.co.onlyPage = e.target.checked; S.co.limit = PAGE; renderCompanies(); });
  $('coMore').addEventListener('click', () => { S.co.limit += PAGE; renderCompanies(); });
  // glossary
  document.querySelectorAll('#glMode button').forEach(b => b.addEventListener('click', () => { S.gl.mode = b.dataset.mode; S.gl.cat = ''; S.gl.country = ''; glFilters(); renderGlossary(); }));
  $('glQ').addEventListener('input', debounce(e => { S.gl.q = e.target.value; renderGlossary(); }, 100));
  $('glCat').addEventListener('change', e => { S.gl.cat = e.target.value; renderGlossary(); });
  $('glCountry').addEventListener('change', e => { S.gl.country = e.target.value; renderGlossary(); });
  // compare picker
  $('cmpQ').addEventListener('input', debounce(renderPicker, 80));
  $('cmpQ').addEventListener('focus', renderPicker);
  document.addEventListener('click', e => { if (!e.target.closest('.picker')) $('pickList').hidden = true; });
  // delegated actions
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act;
    if (act === 'cmp') toggleCmp(el.dataset.id);
    else if (act === 'cmp-rm') { S.cmp = S.cmp.filter(i => i !== el.dataset.id); $('cmpCount').textContent = S.cmp.length; renderCmpBar(); if (S.tab === 'vvt') renderVvt(); if (S.tab === 'compare') { renderCompare(); renderPicker(); } }
    else if (act === 'cmp-add') { if (S.cmp.length < 4 && !S.cmp.includes(el.dataset.id)) S.cmp.push(el.dataset.id); $('cmpQ').value = ''; $('pickList').hidden = true; renderCompare(); renderCmpBar(); }
    else if (act === 'goto') showTab(el.dataset.tab);
    else if (act === 'spec-help') { const k = el.dataset.gk; S.help[k] = !S.help[k]; renderCompare(); }
    else if (act === 'country') {
      if (e.target.closest('a')) return;
      const iso = el.dataset.iso; S.vts.country = (iso && S.vts.country === iso) ? '' : iso; S.vts.limit = PAGE; $('cCountry').value = S.vts.country; renderVts();
      if (S.vts.country) $('contractsH').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    else if (act === 'company') { if (e.target.closest('a')) return; S.co.sel = el.dataset.id; renderCompanies(); renderCompanyCard(); $('coCard').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    else if (act === 'company-close') { S.co.sel = null; renderCompanies(); renderCompanyCard(); }
    else if (act === 'to-country') { S.vts.dir = 'all'; S.vts.country = el.dataset.iso; S.vts.company = el.dataset.co; S.vts.limit = PAGE; showTab('vts'); $('cCompany').value = S.vts.company; $('cCountry').value = S.vts.country; renderVts(); }
  });
}

/* ---------- boot ---------- */
async function boot() {
  try {
    perf.t1 = performance.now();
    const SQL = await initSqlJs({ locateFile: f => './vendor/' + f });
    perf.sqlReady = performance.now();
    window.__dpgl.sqljsVersion = '1.17.0';
    const resp = await fetch('./data/dpgl.sqlite', { cache: 'no-cache' });
    if (!resp.ok) throw new Error('dpgl.sqlite HTTP ' + resp.status);
    const buf = new Uint8Array(await resp.arrayBuffer());
    perf.dbBytes = buf.length; perf.fetched = performance.now();
    db = new SQL.Database(buf);
    db.create_function('lc', s => (s == null ? '' : String(s).toLowerCase()));
    perf.dbReady = performance.now();
    loadRefs();
    S.cmp = defaultCmp();
    const h = location.hash.slice(1); if (['vvt', 'vts', 'companies', 'compare', 'glossary', 'platforms'].includes(h)) S.tab = h;
    else if (/^platforms[=\/:]/.test(h) || (!h && new URLSearchParams(location.search).has('platform'))) S.tab = 'platforms';   // 30.12.2026: deep link to a platform
    if (window.DPGLPlatforms) {
      DPGLPlatforms.init({ all, one, esc, $, S, R, SITE, nf, pick, cname, coname, rubname, specLabel, lang: () => lang });
      await DPGLPlatforms.preload();
    }
    bind();
    fullRender();
    $('loading').hidden = true;
    perf.firstRender = performance.now();
    window.__dpgl.ready = true;
    window.__dpgl.S = S;
    window.__dpgl.db = db;
  } catch (e) {
    perf.errors.push(String(e && e.stack || e));
    $('loading').hidden = true; const f = $('fatal'); f.hidden = false; f.textContent = 'Error: ' + (e && e.message || e);
  }
}
boot();
})();

/* «Назад»: previous page via browser history when we came from the same site, else fallback href (as assets/site.js; 12.12.2026) */
(function () {
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('header.top a.back-btn') : null;
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var same = false;
    try { same = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (x) {}
    if (same && history.length > 1) { e.preventDefault(); history.back(); }
  }, false);
})();
