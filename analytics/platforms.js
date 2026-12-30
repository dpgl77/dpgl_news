/* DPGL NEWS analytics: tab «Платформы» / «Platforms» («Рентген платформ»).
   Reusable, country-independent module: class silhouettes (SVG) + slot_zone pins over vvt_relations of dpgl.sqlite.
   Loaded before app.js; app.js calls DPGLPlatforms.init(api) after the DB is ready. No external requests.
   Individual outlines: platforms/svg/<vvt_id>.svg (+ id in platforms/svg/index.json "overrides"); inside the SVG mark zones with
   data-zone="<slot_zone>" data-pts="x,y;x,y" (viewBox 0 0 1000 540). */
(function () {
'use strict';
const W = 1000, H = 540, CY = 270;

/* ---------- i18n ---------- */
const I18N = {
ru: {
 tab_pl:'Платформы', pl_ext:'внешний компонент · без справки ВВТ', pl_ext_hint:'Внешний компонент: собственной справки ВВТ на портале нет; страна, производитель и роль — из базы (ext_components).', pl_ext_link:'Внешний источник', pl_title:'Рентген платформ', pl_intro:'Схема комплектации: связи «платформа ↔ подсистема / вооружение» из базы dpgl.sqlite (таблицы vvt_relations и vvt_ext_relations — внешние компоненты; класс силуэта — vvt_platform_profile). Силуэты — классовые, не чертёж конкретного борта; положение узла задаёт поле slot_zone.',
 pl_mode_fwd:'Платформа → комплектация', pl_mode_rev:'Подсистема → носители', pl_platform:'Платформа', pl_platforms:'Платформы с данными о комплектации',
 pl_layers:'Слои', layer_all:'Все', layer_engine:'Силовая установка', layer_sensors:'ОЭС / БРЭО / РЛС', layer_weapons:'Вооружение', layer_ew:'РЭБ / контейнеры', layer_other:'Прочее',
 pl_maker:'Производитель', pl_rubric:'Рубрика', pl_class:'Класс силуэта', pl_life:'Жизненный цикл', pl_page:'Справка ВВТ', pl_open_page:'Открыть справку ВВТ →', pl_queued:'Страница в очереди',
 pl_loc:'Локализация', pl_nodes:'Учтённые узлы', pl_dom:'Отечественные', pl_for:'Иностранные', pl_unk:'не указано', pl_loc_hint:'Доля считается по стране производителя дочерних элементов (уникальные образцы).',
 pl_items:'Элементы платформы', pl_none_layer:'В выбранном слое элементов нет.', pl_card:'Выбранный элемент', pl_role:'Роль / тип связи', pl_zone:'Зона компоновки', pl_status:'Статус интеграции', pl_conf:'Достоверность', pl_method:'Происхождение связи', m_auto:'авто (из ТТХ справки)', m_manual:'проверено вручную',
 pl_note:'Примечание', pl_qty:'Количество / узел', pl_key_specs:'Ключевые ТТХ', pl_no_specs:'ТТХ в базе пока нет.', pl_all_carriers:'Показать все носители', pl_zone_auto:'зона определена автоматически по типу связи', pl_zone_alias:'зона перенесена на ближайшую зону силуэта этого класса', pl_zone_db:'зона из базы (slot_zone)',
 pl_legend:'Условные обозначения', pl_lg_zone:'зона с элементами', pl_lg_sel:'выбранная зона', pl_lg_integr:'сплошное кольцо — интегрировано', pl_lg_tested:'пунктир снаружи — испытано', pl_lg_planned:'полый маркер — планируется', pl_lg_note:'Силуэт условный (класс платформы), не в масштабе. Ориентация: фронт справа, тыл слева.',
  pl_note_auto:'Извлечено из ТТХ справки', pl_note_auto_generic:'Извлечено автоматически из ТТХ справки',
 pl_sub_search:'Поиск подсистемы', pl_sub_ph:'Название, производитель…', pl_subs:'Подсистемы и вооружение', pl_carriers:'Носители', pl_n_carriers:'носителей', pl_sub_card:'Карточка подсистемы', pl_open_scheme:'Открыть схему носителя →', pl_no_sub:'Выберите подсистему слева.', pl_found:'Найдено',
 pl_empty_h:'Для этой страны связей «платформа ↔ комплектация» пока нет', pl_empty_p:'В vvt_relations нет записей для платформ выбранной фокусной страны. Раздел заполнится автоматически по мере добавления связей на страницах ВВТ.',
 st_integrated:'Штатно / интегрировано', st_tested:'Испытано', st_planned:'Планируется',
 rt_weapon:'Вооружение', rt_engine:'Силовая установка', rt_radar:'РЛС', rt_eoir:'ОЭС / тепловизор', rt_ew:'РЭБ', rt_avionics:'БРЭО', rt_munitions:'Боеприпасы / ракеты', rt_subsystem:'Подсистема / контейнер', rt_variant:'Модификация', rt_carrier_of:'Полезная нагрузка (носитель для)',
 z_nose:'Нос / носовой отсек', z_wings_pylons:'Подкрыльевые пилоны', z_internal_bay:'Отсек вооружения (внутр.)', z_fuselage:'Фюзеляж / центральный узел', z_engine_bay:'Двигательный отсек', z_tail:'Хвостовая часть / оперение', z_turret:'Турель / башня', z_hull:'Корпус', z_mast:'Мачта / надстройка', z_deck:'Палуба / пусковые', z_vls:'УВП (вертикальные ячейки)',
 z_uav_male_nose:'Нос: SATCOM / ОЭС', z_uav_male_turret:'Подфюзеляжная турель ОЭС', z_uav_male_fuselage:'Фюзеляж / центр. узел', z_uav_male_engine_bay:'Двигатель (толкающий винт)', z_fighter_jet_nose:'Носовой отсек (БРЛС)', z_fighter_jet_fuselage:'Фюзеляж / отсек БРЭО', z_fighter_jet_engine_bay:'Двигательный отсек', z_launch_vehicle_nose:'Головной обтекатель', z_launch_vehicle_fuselage:'Ступени / баки', z_launch_vehicle_engine_bay:'Маршевый двигатель', z_launch_vehicle_tail:'Стабилизаторы', z_turboprop_engine_bay:'Силовая установка (нос)', z_turboprop_nose:'Носовая часть', z_warship_tail:'Корма / вертолётная площадка',
 cls_uav_male:'БПЛА класса MALE/HALE', cls_fighter_jet:'Реактивная платформа (истребитель / ударный БПЛА)', cls_helicopter:'Вертолёт', cls_warship:'Надводный корабль', cls_armored_vehicle:'Бронетехника', cls_launch_vehicle:'Ракета-носитель', cls_turboprop:'Турбовинтовой самолёт', cls_flying_wing:'Летающее крыло (бесхвостка)',
 pl_pick_search:'Поиск платформы', pl_pick_ph:'Начните вводить название…', pl_pick_none:'По запросу ничего не найдено', pl_pick_n:'связей',
 coop_title:'Военно-промышленная кооперация и зависимости', coop_none:'Данные будут добавлены по мере обновления справки.', coop_src:'Источник: раздел «Промышленная кооперация» справки ВВТ', coop_updated:'данные на',
 coop_sum:'Звеньев кооперации: {n} · иностранных: {f} · критических: {c} · высоких: {h}',
 coop_component:'Компонент / звено', coop_supplier:'Поставщик', coop_country:'Страна', coop_origin:'Происхождение', coop_crit:'Критичность прекращения поставок', coop_alt:'Риск / альтернатива',
 coop_tr:'турецкий', coop_foreign:'иностранный', coop_joint:'совместный', coop_unknown:'не указано',
 crit_critical:'критическая', crit_high:'высокая', crit_medium:'средняя', crit_low:'низкая', crit_unknown:'не оценена',
 coop_bottlenecks:'Узкие места', coop_gaps:'Позиции «в сборе»', coop_links:'Связи комплектации (схема платформы)', coop_links_note:'Элементы комплектации из связей платформы; критичность по ним отдельно не оценивалась.',
 coop_tier1:'направление', coop_open_ref:'Открыть справку ВВТ →',
 pl_title_block:'DPGL77 · РЕНТГЕН ПЛАТФОРМ', pl_svg_aria:'Схема комплектации платформы', pl_zone_click:'Клик по зоне выбирает первый элемент в ней',
 pl_pin:'элемент', pl_count:'связей', pl_unit_none:'', pl_more:'ещё',
},
en: {
 tab_pl:'Platforms', pl_ext:'external component · no VVT page', pl_ext_hint:'External component: no VVT reference page on the portal; country, manufacturer and role come from the database (ext_components).', pl_ext_link:'External source', pl_title:'Platform X-ray', pl_intro:'Loadout schematic built from the platform ↔ subsystem / weapon links stored in dpgl.sqlite (tables vvt_relations and vvt_ext_relations for external components; silhouette class from vvt_platform_profile). Silhouettes are class templates, not a drawing of a specific airframe; the slot_zone field sets where an element sits.',
 pl_mode_fwd:'Platform → loadout', pl_mode_rev:'Subsystem → carriers', pl_platform:'Platform', pl_platforms:'Platforms with loadout data',
 pl_layers:'Layers', layer_all:'All', layer_engine:'Powerplant', layer_sensors:'EO / avionics / radar', layer_weapons:'Weapons', layer_ew:'EW / pods', layer_other:'Other',
 pl_maker:'Manufacturer', pl_rubric:'Category', pl_class:'Silhouette class', pl_life:'Lifecycle', pl_page:'VVT page', pl_open_page:'Open VVT page →', pl_queued:'Page queued',
 pl_loc:'Localisation', pl_nodes:'Counted nodes', pl_dom:'Domestic', pl_for:'Foreign', pl_unk:'not stated', pl_loc_hint:'Share is based on the manufacturer country of the linked items (unique items).',
 pl_items:'Platform elements', pl_none_layer:'No elements in the selected layer.', pl_card:'Selected element', pl_role:'Role / link type', pl_zone:'Mounting zone', pl_status:'Integration status', pl_conf:'Confidence', pl_method:'Link origin', m_auto:'auto (from the page specs)', m_manual:'manually verified',
 pl_note:'Note', pl_qty:'Quantity / station', pl_key_specs:'Key specifications', pl_no_specs:'No specifications in the database yet.', pl_all_carriers:'Show all carriers', pl_zone_auto:'zone derived automatically from the link type', pl_zone_alias:'zone mapped to the nearest zone of this class silhouette', pl_zone_db:'zone from the database (slot_zone)',
 pl_legend:'Legend', pl_lg_zone:'zone with elements', pl_lg_sel:'selected zone', pl_lg_integr:'solid ring — integrated', pl_lg_tested:'dashed outer ring — tested', pl_lg_planned:'hollow marker — planned', pl_lg_note:'Schematic class silhouette, not to scale. Orientation: front right, rear left.',
  pl_note_auto:'Extracted from specs', pl_note_auto_generic:'Extracted automatically from the page specs',
 pl_sub_search:'Search subsystem', pl_sub_ph:'Name, manufacturer…', pl_subs:'Subsystems and weapons', pl_carriers:'Carriers', pl_n_carriers:'carriers', pl_sub_card:'Subsystem card', pl_open_scheme:'Open carrier schematic →', pl_no_sub:'Pick a subsystem on the left.', pl_found:'Found',
 pl_empty_h:'No platform ↔ loadout links for this country yet', pl_empty_p:'vvt_relations has no rows for platforms of the selected focus country. The section fills in automatically as links are added to the VVT pages.',
 st_integrated:'Integrated / in service', st_tested:'Tested', st_planned:'Planned',
 rt_weapon:'Weapon', rt_engine:'Powerplant', rt_radar:'Radar', rt_eoir:'EO / IR sensor', rt_ew:'Electronic warfare', rt_avionics:'Avionics', rt_munitions:'Munitions / missiles', rt_subsystem:'Subsystem / pod', rt_variant:'Variant', rt_carrier_of:'Payload (carrier of)',
 z_nose:'Nose / forward bay', z_wings_pylons:'Wing pylons', z_internal_bay:'Internal weapons bay', z_fuselage:'Fuselage / centre station', z_engine_bay:'Engine bay', z_tail:'Tail / empennage', z_turret:'Turret', z_hull:'Hull', z_mast:'Mast / superstructure', z_deck:'Deck / launchers', z_vls:'VLS cells',
 z_uav_male_nose:'Nose: SATCOM / EO', z_uav_male_turret:'Belly EO turret', z_uav_male_fuselage:'Fuselage / centreline station', z_uav_male_engine_bay:'Powerplant (pusher propeller)', z_fighter_jet_nose:'Nose bay (radar)', z_fighter_jet_fuselage:'Fuselage / avionics bay', z_fighter_jet_engine_bay:'Engine bay (engines)', z_launch_vehicle_nose:'Payload fairing', z_launch_vehicle_fuselage:'Stages / tanks', z_launch_vehicle_engine_bay:'Main engine', z_launch_vehicle_tail:'Stabilising fins', z_turboprop_engine_bay:'Powerplant (nose)', z_turboprop_nose:'Nose section', z_warship_tail:'Stern / helideck',
 cls_uav_male:'MALE/HALE UAV', cls_fighter_jet:'Jet platform (fighter / strike UCAV)', cls_helicopter:'Helicopter', cls_warship:'Surface ship', cls_armored_vehicle:'Armoured vehicle', cls_launch_vehicle:'Launch vehicle', cls_turboprop:'Turboprop aircraft', cls_flying_wing:'Flying wing (tailless)',
 pl_pick_search:'Search platform', pl_pick_ph:'Start typing a name…', pl_pick_none:'Nothing matches the search', pl_pick_n:'links',
 coop_title:'Defence-industrial cooperation and dependencies', coop_none:'Data will be added as the reference page is updated.', coop_src:'Source: the “Industrial cooperation” section of the VVT page', coop_updated:'data as of',
 coop_sum:'Cooperation nodes: {n} · foreign: {f} · critical: {c} · high: {h}',
 coop_component:'Component / node', coop_supplier:'Supplier', coop_country:'Country', coop_origin:'Origin', coop_crit:'Supply-disruption criticality', coop_alt:'Risk / alternative',
 coop_tr:'Turkish', coop_foreign:'foreign', coop_joint:'joint', coop_unknown:'not stated',
 crit_critical:'critical', crit_high:'high', crit_medium:'medium', crit_low:'low', crit_unknown:'not assessed',
 coop_bottlenecks:'Bottlenecks', coop_gaps:'Items being collected', coop_links:'Loadout links (platform schematic)', coop_links_note:'Loadout elements from the platform links; their criticality has not been assessed separately.',
 coop_tier1:'area', coop_open_ref:'Open VVT page →',
 pl_title_block:'DPGL77 · PLATFORM X-RAY', pl_svg_aria:'Platform loadout schematic', pl_zone_click:'Click a zone to select its first element',
 pl_pin:'element', pl_count:'links', pl_unit_none:'', pl_more:'more',
}};

/* ---------- layers / relation types ---------- */
const LAYERS = [
 { id:'engine',  types:['engine'],                       color:'#9a5b00' },
 { id:'sensors', types:['radar','eoir','avionics'],      color:'#0b4a8b' },
 { id:'weapons', types:['weapon','munitions'],           color:'#8b0000' },
 { id:'ew',      types:['ew','subsystem'],               color:'#1f7a45' },
 { id:'other',   types:['variant','carrier_of'],         color:'#5c677a' },
];
const layerOf = rt => (LAYERS.find(l => l.types.includes(rt)) || LAYERS[4]);
const layerIdx = id => LAYERS.findIndex(l => l.id === id);
/* fallback relation_type -> zone when slot_zone is empty (before per-class tpl.byType / alias are applied) */
const BYTYPE = { engine:'engine_bay', radar:'nose', eoir:'turret', ew:'fuselage', avionics:'nose', weapon:'wings_pylons', munitions:'wings_pylons', subsystem:'fuselage', variant:'fuselage', carrier_of:'fuselage' };
const ALL_ZONES = ['nose','wings_pylons','internal_bay','fuselage','engine_bay','tail','turret','hull','mast','deck','vls'];

/* ---------- SVG helpers ---------- */
function sym(cy, p0, segs) {
  let d = 'M' + p0.join(' ');
  segs.forEach(s => { d += (s.length === 2 ? 'L' : 'C') + s.join(' '); });
  const pts = [p0].concat(segs.map(s => s.slice(-2)));
  const m = (x, y) => [x, 2 * cy - y];
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i], prev = pts[i];
    if (s.length === 2) d += 'L' + m(prev[0], prev[1]).join(' ');
    else d += 'C' + m(s[2], s[3]).join(' ') + ' ' + m(s[0], s[1]).join(' ') + ' ' + m(prev[0], prev[1]).join(' ');
  }
  return d + 'Z';
}
const mir = s => '<g transform="translate(0 ' + (2 * CY) + ') scale(1 -1)">' + s + '</g>';
const both = s => s + mir(s);
const path = (d, c) => '<path class="' + c + '" d="' + d + '"/>';
const line = (d, c) => '<path class="' + (c || 's-det') + '" d="' + d + '" fill="none"/>';
const rect = (x, y, w, h, c, r) => '<rect class="' + c + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : '') + '/>';
const ell = (cx, cy, rx, ry, c) => '<ellipse class="' + c + '" cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/>';
const circ = (cx, cy, r, c) => '<circle class="' + c + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>';
/* zone shape = element string with a "__" placeholder for class / data attributes */
const zE = (tag, attrs) => '<' + tag + ' __ ' + attrs + '/>';
const zPath = d => zE('path', 'd="' + d + '"');

/* ---------- class templates ---------- */
const STA6 = (x1, x2, x3, d1, d2, d3) => [[x1, CY - d1], [x1, CY + d1], [x2, CY - d2], [x2, CY + d2], [x3, CY - d3], [x3, CY + d3]];

function tplUavMale() {
  const wing = sym(CY, [424, 246], [[446, 38], [478, 38], [498, 248]]);
  const vtail = sym(CY, [738, 262], [[764, 186], [794, 186], [792, 264]]);
  const fus = sym(CY, [250, 270], [[252, 258, 270, 247, 318, 243], [420, 239, 560, 247, 650, 256], [790, 264], [792, 270]]);
  const pts = STA6(461, 461, 461, 70, 118, 165);
  const pylons = pts.map(p => rect(p[0] - 6, p[1] - 12, 12, 24, 's-pylon', 3)).join('');
  const deco =
    path(wing, 's-wing') + path(vtail, 's-wing') +
    both(line('M468 42 L486 250') + line('M452 250 L458 42', 's-det thin')) +
    pylons + path(fus, 's-body') +
    line('M250 270 L792 270', 's-det thin') + ell(284, 270, 26, 15, 's-dome') + line('M262 270 L306 270', 's-det thin') +
    circ(338, 270, 13, 's-turret') + line('M325 270 L351 270 M338 257 L338 283', 's-det thin') +
    rect(690, 253, 86, 34, 's-engine', 12) + line('M700 262 L766 262 M700 278 L766 278', 's-det thin') +
    ell(803, 270, 4, 86, 's-prop') + circ(795, 270, 6, 's-hub') +
    both(line('M600 252 L606 240 L626 240 L634 253', 's-det thin'));
  return { cx:520, deco,
    zones: {
      nose:{ shape:zE('ellipse','cx="288" cy="270" rx="50" ry="22"'), pts:[[286, 270]] },
      turret:{ shape:zE('circle','cx="338" cy="270" r="19"'), pts:[[338, 270]] },
      fuselage:{ shape:zE('rect','x="354" y="250" width="62" height="40" rx="8"'), pts:[[385, 270], [385, 270]] },
      wings_pylons:{ shape:zPath(wing), pts },
      engine_bay:{ shape:zE('rect','x="686" y="250" width="92" height="40" rx="12"'), pts:[[712, 270], [754, 270]] },
      tail:{ shape:zPath(vtail), pts:[[768, 206], [768, 334]] },
    },
    alias:{ internal_bay:'fuselage', hull:'fuselage', deck:'fuselage', mast:'nose', vls:'wings_pylons' }, byType:{} };
}

function tplFighter() {
  const fus = sym(CY, [200, 270], [[204, 260, 226, 252, 262, 247], [300, 244, 340, 236, 380, 230], [430, 224, 480, 218, 520, 218], [700, 216], [750, 216, 780, 222, 806, 232], [806, 270]]);
  const wing = sym(CY, [400, 228], [[592, 70], [648, 70], [706, 224]]);
  const stab = sym(CY, [712, 222], [[770, 150], [800, 150], [806, 226]]);
  const pts = [[574, 180], [574, 360], [595, 130], [595, 410], [614, 85], [614, 455]];
  const pylons = pts.map(p => rect(p[0] - 5, p[1] - 10, 10, 20, 's-pylon', 3)).join('');
  const fin = '<path class="s-wing" d="M690 216 L752 176 L766 180 L708 226Z"/>';
  const deco =
    path(wing, 's-wing') + path(stab, 's-wing') + both(fin) +
    both(line('M436 226 L610 76', 's-det thin') + line('M640 74 L690 214', 's-det thin') + line('M660 104 L700 140', 's-det thin')) +
    pylons + path(fus, 's-body') +
    line('M200 270 L806 270', 's-det thin') +
    '<path class="s-canopy" d="M258 270 C272 254 308 250 338 262 C348 266 348 274 338 278 C308 290 272 286 258 270Z"/>' +
    both('<path class="s-dark" d="M352 226 L420 222 L420 232 L360 236Z"/>') +
    rect(440, 258, 164, 24, 's-bay', 3) + both(rect(484, 228, 76, 10, 's-bay', 2)) +
    ell(214, 270, 16, 8, 's-dome') +
    both('<path class="s-nozzle" d="M806 233 L834 240 L834 258 L806 262Z"/>');
  return { cx:520, deco,
    zones: {
      nose:{ shape:zE('ellipse','cx="232" cy="270" rx="42" ry="22"'), pts:[[222, 270]] },
      fuselage:{ shape:zE('rect','x="350" y="254" width="72" height="32" rx="6"'), pts:[[386, 270]] },
      internal_bay:{ shape:zE('rect','x="436" y="252" width="172" height="36" rx="5"'), pts:[[522, 270], [478, 270], [566, 270], [522, 236], [522, 304]] },
      wings_pylons:{ shape:zPath(wing), pts },
      engine_bay:{ shape:zE('rect','x="640" y="236" width="166" height="68" rx="14"'), pts:[[738, 250], [738, 290]] },
      tail:{ shape:zPath(stab), pts:[[772, 186], [772, 354]] },
    },
    alias:{ turret:'nose', hull:'fuselage', deck:'fuselage', mast:'nose', vls:'internal_bay' }, byType:{} };
}

function tplTurboprop() {
  const fus = sym(CY, [236, 270], [[238, 262, 248, 250, 266, 247], [330, 240, 420, 244, 520, 252], [650, 262, 760, 266, 792, 266], [794, 270]]);
  const wing = sym(CY, [418, 250], [[432, 70], [480, 70], [494, 254]]);
  const stab = sym(CY, [736, 264], [[756, 176], [796, 176], [796, 266]]);
  const pts = [[458, 200], [458, 340], [456, 150], [456, 390], [454, 108], [454, 432]];
  const deco =
    path(wing, 's-wing') + path(stab, 's-wing') + pts.map(p => rect(p[0] - 5, p[1] - 11, 10, 22, 's-pylon', 3)).join('') +
    path(fus, 's-body') + line('M236 270 L794 270', 's-det thin') +
    '<path class="s-canopy" d="M318 270 C330 254 362 250 392 258 C404 262 404 278 392 282 C362 290 330 286 318 270Z"/>' +
    '<path class="s-canopy" d="M404 270 C412 258 436 255 456 260 C464 264 464 276 456 280 C436 285 412 282 404 270Z"/>' +
    rect(236, 250, 54, 40, 's-engine', 10) + ell(226, 270, 5, 82, 's-prop') + circ(232, 270, 8, 's-hub') +
    both(line('M466 254 L458 72', 's-det thin') + line('M780 266 L778 178', 's-det thin'));
  return { cx:520, deco,
    zones: {
      engine_bay:{ shape:zE('rect','x="234" y="248" width="60" height="44" rx="10"'), pts:[[262, 270]] },
      fuselage:{ shape:zE('rect','x="520" y="254" width="130" height="32" rx="8"'), pts:[[560, 270], [616, 270]] },
      wings_pylons:{ shape:zPath(wing), pts },
      tail:{ shape:zPath(stab), pts:[[770, 206], [770, 334]] },
    },
    alias:{ nose:'engine_bay', turret:'fuselage', internal_bay:'fuselage', hull:'fuselage', deck:'fuselage', mast:'engine_bay', vls:'wings_pylons' }, byType:{ radar:'engine_bay', avionics:'fuselage' } };
}

function tplHelicopter() {
  const fus = sym(CY, [272, 270], [[274, 252, 300, 238, 350, 234], [440, 228, 520, 232, 570, 242], [620, 252, 650, 262, 700, 264], [816, 266], [818, 270]]);
  const wing = sym(CY, [420, 238], [[428, 156], [470, 156], [478, 238]]);
  const rotor = circ(488, 270, 196, 's-rotor') +
    [0, 45, 90, 135].map(a => '<path class="s-blade" d="M488 270 L' + (488 + 196 * Math.cos(a * Math.PI / 180)).toFixed(1) + ' ' + (270 + 196 * Math.sin(a * Math.PI / 180)).toFixed(1) + ' M488 270 L' + (488 - 196 * Math.cos(a * Math.PI / 180)).toFixed(1) + ' ' + (270 - 196 * Math.sin(a * Math.PI / 180)).toFixed(1) + '"/>').join('');
  const deco = path(wing, 's-wing') + path(fus, 's-body') + line('M272 270 L818 270', 's-det thin') +
    '<path class="s-canopy" d="M290 270 C300 252 332 246 360 252 C372 256 372 284 360 288 C332 294 300 288 290 270Z"/>' +
    ell(284, 270, 12, 10, 's-dome') + rect(468, 252, 60, 36, 's-engine', 14) + circ(488, 270, 9, 's-hub') +
    ell(812, 270, 5, 40, 's-prop') + rotor + [[455, 202], [455, 338], [455, 172], [455, 368]].map(p => rect(p[0] - 5, p[1] - 10, 10, 20, 's-pylon', 3)).join('');
  return { cx:520, deco,
    zones: {
      nose:{ shape:zE('ellipse','cx="292" cy="270" rx="30" ry="22"'), pts:[[286, 270]] },
      fuselage:{ shape:zE('rect','x="370" y="250" width="90" height="40" rx="8"'), pts:[[410, 270]] },
      wings_pylons:{ shape:zPath(wing), pts:[[455, 202], [455, 338], [455, 172], [455, 368]] },
      engine_bay:{ shape:zE('rect','x="466" y="248" width="66" height="44" rx="14"'), pts:[[488, 270], [516, 270]] },
      tail:{ shape:zE('rect','x="700" y="256" width="124" height="28" rx="8"'), pts:[[760, 270], [800, 270]] },
    },
    alias:{ turret:'nose', internal_bay:'fuselage', hull:'fuselage', deck:'fuselage', mast:'engine_bay', vls:'wings_pylons' }, byType:{} };
}

function tplWarship() {
  const hull = sym(CY, [190, 270], [[230, 262, 290, 236, 380, 232], [760, 232], [800, 232, 820, 240, 824, 250], [824, 270]]);
  const deco = path(hull, 's-body') + line('M190 270 L824 270', 's-det thin') +
    line('M300 250 L300 290 M600 236 L600 304', 's-det thin') +
    circ(330, 270, 11, 's-turret') + line('M330 270 L292 270', 's-det') +
    rect(400, 256, 58, 28, 's-bay', 2) + Array.from({ length: 5 }, (_, i) => Array.from({ length: 2 }, (_, j) => rect(406 + i * 10.4, 260 + j * 12, 8, 10, 's-cell', 1)).join('')).join('') +
    rect(470, 250, 94, 40, 's-engine', 8) + circ(515, 270, 8, 's-hub') + line('M515 270 L515 232 M497 270 L533 270', 's-det') +
    rect(612, 253, 40, 34, 's-dark', 6) +
    both(rect(660, 242, 8, 18, 's-pylon', 2) + rect(672, 242, 8, 18, 's-pylon', 2)) +
    circ(770, 270, 24, 's-pad') + '<text class="s-pad-t" transform="translate(770 275) scale(-1 1) translate(-770 -275)" x="770" y="275" text-anchor="middle">H</text>' +
    both(line('M210 262 L360 240', 's-det thin'));
  return { cx:520, deco,
    zones: {
      hull:{ shape:zPath(hull), pts:[[250, 270]] },
      turret:{ shape:zE('circle','cx="330" cy="270" r="17"'), pts:[[330, 270]] },
      vls:{ shape:zE('rect','x="398" y="254" width="62" height="32" rx="3"'), pts:[[414, 270], [446, 270]] },
      mast:{ shape:zE('rect','x="468" y="248" width="98" height="44" rx="8"'), pts:[[515, 270]] },
      engine_bay:{ shape:zE('rect','x="600" y="248" width="60" height="44" rx="6"'), pts:[[626, 270]] },
      deck:{ shape:zE('rect','x="656" y="236" width="40" height="68" rx="5"'), pts:[[676, 250], [676, 290], [690, 250], [690, 290]] },
      tail:{ shape:zE('circle','cx="770" cy="270" r="28"'), pts:[[770, 270]] },
    },
    alias:{ nose:'mast', wings_pylons:'deck', internal_bay:'hull', fuselage:'hull' },
    byType:{ munitions:'deck', weapon:'deck', engine:'engine_bay', radar:'mast', eoir:'mast', ew:'mast', avionics:'mast', subsystem:'hull', variant:'hull', carrier_of:'deck' } };
}

function tplArmored() {
  const hullP = 'M296 196 L718 190 L726 350 L296 344 L282 322 L282 218Z';
  const deco =
    both(rect(280, 168, 452, 30, 's-dark', 10) + Array.from({ length: 6 }, (_, i) => circ(308 + i * 80, 183, 10, 's-wheel')).join('')) +
    path(hullP, 's-body') + line('M296 196 L282 218 M296 344 L282 322', 's-det') +
    rect(598, 206, 116, 128, 's-engine', 6) + Array.from({ length: 6 }, (_, i) => line('M606 ' + (222 + i * 18) + ' L706 ' + (222 + i * 18), 's-det thin')).join('') +
    rect(190, 266, 200, 8, 's-barrel', 3) + rect(184, 263, 14, 14, 's-barrel', 2) +
    circ(480, 270, 54, 's-turret2') + circ(480, 270, 18, 's-hub') + rect(432, 226, 30, 16, 's-dark', 3) + circ(520, 236, 8, 's-dome') +
    line('M300 222 L340 222 M300 318 L340 318', 's-det thin');
  return { cx:480, deco,
    zones: {
      nose:{ shape:zE('rect','x="284" y="214" width="56" height="112" rx="6"'), pts:[[314, 270]] },
      hull:{ shape:zE('rect','x="344" y="206" width="76" height="128" rx="6"'), pts:[[382, 270], [382, 232], [382, 308]] },
      turret:{ shape:zE('circle','cx="480" cy="270" r="58"'), pts:[[480, 270], [480, 232], [480, 308], [448, 270]] },
      engine_bay:{ shape:zE('rect','x="596" y="204" width="120" height="132" rx="6"'), pts:[[656, 246], [656, 296]] },
    },
    alias:{ wings_pylons:'turret', internal_bay:'hull', fuselage:'hull', tail:'engine_bay', deck:'hull', mast:'turret', vls:'turret' },
    byType:{ munitions:'turret', weapon:'turret', eoir:'turret', radar:'nose', avionics:'hull' } };
}

function tplLauncher() {
  const body = sym(CY, [210, 270], [[250, 252, 300, 240, 372, 239], [790, 239], [790, 270]]);
  const fins = sym(CY, [730, 240], [[770, 186], [800, 186], [800, 240]]);
  const bell = sym(CY, [790, 254], [[826, 244], [838, 236], [838, 270]]);
  const deco = path(fins, 's-wing') + path(bell, 's-nozzle') + path(body, 's-body') + line('M210 270 L838 270', 's-det thin') +
    line('M380 239 L380 301 M560 239 L560 301 M720 239 L720 301', 's-det') +
    rect(396, 252, 144, 36, 's-bay', 4) + rect(576, 252, 130, 36, 's-bay', 4) + ell(300, 270, 66, 18, 's-dome') +
    rect(742, 254, 46, 32, 's-engine', 6);
  return { cx:520, deco,
    zones: {
      nose:{ shape:zE('ellipse','cx="300" cy="270" rx="86" ry="30"'), pts:[[286, 270], [330, 270], [250, 270]] },
      fuselage:{ shape:zE('rect','x="388" y="246" width="326" height="48" rx="6"'), pts:[[468, 270], [640, 270]] },
      engine_bay:{ shape:zE('rect','x="738" y="250" width="60" height="40" rx="6"'), pts:[[768, 270]] },
      tail:{ shape:zPath(fins), pts:[[782, 212], [782, 328]] },
    },
    alias:{ internal_bay:'nose', turret:'nose', wings_pylons:'fuselage', hull:'fuselage', deck:'fuselage', mast:'nose', vls:'fuselage' },
    byType:{ carrier_of:'nose', munitions:'nose', weapon:'nose', engine:'engine_bay' } };
}

function tplFlyingWing() {
  const wing = sym(CY, [206, 270], [[232, 256, 330, 236, 430, 214], [620, 64], [652, 70], [636, 104], [670, 138], [604, 214], [646, 238], [664, 252], [676, 262], [676, 270]]);
  const pts = [[556, 150], [556, 390], [572, 108], [572, 432], [520, 190], [520, 350]];
  const deco =
    path(wing, 's-wing') +
    both(line('M420 214 L470 244', 's-det thin') + line('M330 236 L372 252', 's-det thin') + line('M560 96 L604 214', 's-det thin') + line('M604 214 L676 262', 's-det thin')) +
    pts.slice(0, 4).map(p => rect(p[0] - 5, p[1] - 10, 10, 20, 's-pylon', 3)).join('') +
    '<path class="s-body" d="M206 270 C232 252 300 234 380 226 C470 218 560 224 620 240 C652 248 668 258 676 270 C668 282 652 292 620 300 C560 316 470 322 380 314 C300 306 232 288 206 270Z"/>' +
    line('M206 270 L676 270', 's-det thin') +
    ell(236, 270, 22, 12, 's-dome') +
    '<path class="s-dark" d="M440 222 L474 234 L466 242 L434 230Z"/><path class="s-dark" d="M440 318 L474 306 L466 298 L434 310Z"/>' +
    both(rect(452, 250, 100, 14, 's-bay', 2)) +
    '<path class="s-nozzle" d="M676 252 L700 256 L700 284 L676 288Z"/>' +
    '<path class="s-dark" d="M604 214 L636 104 L652 118 L624 222Z"/><path class="s-dark" d="M604 326 L636 436 L652 422 L624 318Z"/>';
  return { cx:520, deco,
    zones: {
      nose:{ shape:zE('ellipse','cx="246" cy="270" rx="44" ry="22"'), pts:[[240, 270]] },
      fuselage:{ shape:zE('rect','x="300" y="252" width="70" height="36" rx="8"'), pts:[[334, 270], [334, 270]] },
      internal_bay:{ shape:zE('rect','x="446" y="242" width="112" height="56" rx="6"'), pts:[[500, 270], [470, 270], [530, 270]] },
      wings_pylons:{ shape:zPath(wing), pts },
      engine_bay:{ shape:zE('rect','x="590" y="246" width="112" height="48" rx="10"'), pts:[[630, 270], [656, 270]] },
    },
    alias:{ turret:'nose', tail:'engine_bay', hull:'fuselage', deck:'fuselage', mast:'nose', vls:'wings_pylons' }, byType:{} };
}

const TPL_BUILDERS = { uav_male:tplUavMale, fighter_jet:tplFighter, flying_wing:tplFlyingWing, turboprop:tplTurboprop, helicopter:tplHelicopter, warship:tplWarship, armored_vehicle:tplArmored, launch_vehicle:tplLauncher };
/* 12.12.2026: all silhouettes are drawn nose-left above and mirrored horizontally here, so that the front (nose / barrel) is on the RIGHT and the rear (tail / nozzle / stern) on the LEFT.
   Only geometry is mirrored (a <g> wrapper); labels, pins and their numbers are placed afterwards in normal coordinates, so text stays left-to-right. */
const MIR = '<g class="mir" transform="translate(' + W + ' 0) scale(-1 1)">';
function mirrorTpl(t) {
  const zones = {};
  Object.keys(t.zones).forEach(z => { const q = t.zones[z]; zones[z] = { shape:MIR + q.shape + '</g>', pts:q.pts.map(p => [W - p[0], p[1]]) }; });
  return { cx:W - t.cx, deco:MIR + t.deco + '</g>', zones, alias:t.alias, byType:t.byType, mirrored:true };
}
const TPL = {};
const tplOf = c => (TPL[c] || (TPL[c] = mirrorTpl(TPL_BUILDERS[c]())));
/* 13.12.2026: class / individual silhouette come from dpgl.sqlite (table vvt_platform_profile, built from db/platform_profiles.json
   and rubric rules by build_db.py). Below is only a safe default for an old DB without the table. */
let PROF = {};
function classOf(it) {
  const p = it && PROF[it.id];
  if (p && TPL_BUILDERS[p.platform_class]) return p.platform_class;
  const r = it && it.rubric_code;
  if (r === 'uav') return 'uav_male';
  if (r === 'aviation') return 'fighter_jet';
  if (r === 'naval' || r === 'usv' || r === 'uuv') return 'warship';
  if (r === 'armored' || r === 'ugv') return 'armored_vehicle';
  if (r === 'space') return 'launch_vehicle';
  return 'uav_male';
}

/* ---------- module state ---------- */
let A = null;             // api from app.js
const OVR = {};           // id -> parsed override {deco, zones}
let OVR_IDS = [];
const LIFE = {};
const ST = { mode:'fwd', platform:null, layer:'all', sel:null, sub:null, q:'', subLayer:'all', focus:null, pq:'', coopOpen:false };
let DEEP = null;   // 30.12.2026: deep link ?platform=<vvt_id> (or #platforms=<vvt_id>)
const COOP = {};   // platform id -> cooperation data (vvt_coop_node / vvt_coop_summary)
let DATA = null;
const MQ = window.matchMedia ? window.matchMedia('(max-width:760px)') : null;

const tx = k => (I18N[A.lang()][k] != null ? I18N[A.lang()][k] : (I18N.ru[k] != null ? I18N.ru[k] : k));
const esc = s => A.esc(s);
const trunc = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const zoneName = (cls, z) => { const k = 'z_' + cls + '_' + z; return I18N[A.lang()][k] != null ? I18N[A.lang()][k] : tx('z_' + z); };
const stName = s => tx('st_' + s);
const rtName = s => tx('rt_' + s);
const layerName = id => tx('layer_' + id);

/* ---------- data ---------- */
function loadData() {
  if (DATA && DATA.focus === A.S.focus) return DATA;
  const rels = A.all("SELECT r.id rid, r.parent_vvt_id, r.child_vvt_id, r.relation_type, r.slot_zone, r.quantity_note, r.status, r.source_page, r.confidence_code, r.method, r.notes FROM vvt_relations r JOIN vvt_items p ON p.id=r.parent_vvt_id WHERE p.country_iso2=? ORDER BY r.id", [A.S.focus]);
  const ids = [...new Set(rels.flatMap(r => [r.parent_vvt_id, r.child_vvt_id]))];
  const items = {};
  if (ids.length) A.all('SELECT id,country_iso2,file_stem,name,name_ru,name_en,rubric_code,subrubric_code,manufacturer_company_id mc,manufacturer_raw,page_url,page_level,lifecycle_status_code lcs FROM vvt_items WHERE id IN (' + ids.map(() => '?').join(',') + ')', ids).forEach(i => items[i.id] = i);
  /* 13.12.2026: external components (no VVT page): child id 'ext:<component_id>', rid offset 100000 */
  let xr = [];
  try { xr = A.all("SELECT x.id xid, x.parent_vvt_id, x.component_id, x.relation_type, x.slot_zone, x.quantity_note, x.status, x.source_page, x.confidence_code, x.method, x.notes, e.name, e.name_ru, e.name_en, e.country_iso2, e.manufacturer_raw, e.company_id, e.page_url FROM vvt_ext_relations x JOIN ext_components e ON e.id=x.component_id JOIN vvt_items p ON p.id=x.parent_vvt_id WHERE p.country_iso2=? ORDER BY x.id", [A.S.focus]); } catch (e) { /* schema < 0.3.0 */ }
  const pids = xr.map(x => x.parent_vvt_id).filter(id => !items[id]);
  if (pids.length) A.all('SELECT id,country_iso2,file_stem,name,name_ru,name_en,rubric_code,subrubric_code,manufacturer_company_id mc,manufacturer_raw,page_url,page_level,lifecycle_status_code lcs FROM vvt_items WHERE id IN (' + pids.map(() => '?').join(',') + ')', pids).forEach(i => items[i.id] = i);
  xr.forEach(x => {
    const cid = 'ext:' + x.component_id;
    items[cid] = items[cid] || { id:cid, ext:true, name:x.name, name_ru:x.name_ru, name_en:x.name_en, country_iso2:x.country_iso2 || '', mc:x.company_id, manufacturer_raw:x.manufacturer_raw, page_level:'none', ext_url:x.page_url || '' };
    rels.push({ rid:100000 + x.xid, parent_vvt_id:x.parent_vvt_id, child_vvt_id:cid, relation_type:x.relation_type, slot_zone:x.slot_zone, quantity_note:x.quantity_note, status:x.status, source_page:x.source_page, confidence_code:x.confidence_code, method:x.method, notes:x.notes, ext:true });
  });
  PROF = {};
  try { A.all('SELECT vvt_id, platform_class, silhouette_svg, class_method FROM vvt_platform_profile').forEach(p => { PROF[p.vvt_id] = p; }); } catch (e) { /* schema < 0.3.0 */ }
  loadDbSilhouettes();
  const byParent = {}, byChild = {};
  rels.forEach(r => { (byParent[r.parent_vvt_id] = byParent[r.parent_vvt_id] || []).push(r); (byChild[r.child_vvt_id] = byChild[r.child_vvt_id] || []).push(r); r.layer = layerOf(r.relation_type).id; });
  const platforms = Object.keys(byParent).map(id => ({ id, n:byParent[id].length })).sort((a, b) => b.n - a.n || String(items[a.id].name).localeCompare(items[b.id].name));
  DATA = { focus:A.S.focus, rels, items, byParent, byChild, platforms };
  return DATA;
}
const iname = id => (DATA.items[id] ? DATA.items[id].name : id);
const isub = id => { const i = DATA.items[id]; if (!i) return ''; const s = A.lang() === 'en' ? (i.name_en || i.name_ru) : (i.name_ru || i.name_en); return s && s !== i.name ? s : ''; };
const pageUrl = i => (i && i.ext ? '' : i && i.page_level && i.page_level !== 'none' ? (i.page_url || (i.file_stem ? A.SITE + 'news_letter/VVT/' + i.file_stem + '.html' : '')) : '');
const makerCountry = i => { const c = i && i.mc && A.R.companies[i.mc]; return (c && c.country_iso2) || (i && i.country_iso2) || ''; };
const makerName = i => (i && i.mc ? A.coname(i.mc) : (i && i.manufacturer_raw) || '—');
const lifeName = c => { const l = LIFE[c]; return l ? (A.lang() === 'en' ? (l.name_en || l.name_ru) : l.name_ru) : (c || '—'); };

function resolveZone(tpl, r) {
  let z = r.slot_zone, src = 'db';
  if (!z) { z = (tpl.byType && tpl.byType[r.relation_type]) || BYTYPE[r.relation_type] || 'fuselage'; src = 'type'; }
  if (!tpl.zones[z]) { const a = tpl.alias[z]; z = (a && tpl.zones[a]) ? a : Object.keys(tpl.zones)[0]; if (src === 'db') src = 'alias'; }
  return { zone:z, src };
}

function platformModel(pid) {
  const it = DATA.items[pid], cls = classOf(it), tpl = (OVR[pid] ? mergeOverride(tplOf(cls), OVR[pid]) : tplOf(cls));
  const items = (DATA.byParent[pid] || []).map(r => { const z = resolveZone(tpl, r); return { ...r, child:DATA.items[r.child_vvt_id], zone:z.zone, zsrc:z.src }; })
    .sort((a, b) => layerIdx(a.layer) - layerIdx(b.layer) || String(a.child && a.child.name).localeCompare(b.child && b.child.name));
  return { it, cls, tpl, items };
}
function mergeOverride(base, o) {
  const zones = { ...base.zones };
  Object.keys(o.zones).forEach(z => { zones[z] = o.zones[z]; });
  return { cx:base.cx, deco:o.deco, zones, alias:base.alias, byType:base.byType };
}

/* ---------- layout ---------- */
function placePins(items, tpl, K) {
  K = K || 1;
  const cnt = {};
  const pins = items.map((r, i) => {
    const zn = tpl.zones[r.zone], k = cnt[r.zone] = (cnt[r.zone] || 0);
    cnt[r.zone]++;
    const base = zn.pts[k % zn.pts.length], lap = Math.floor(k / zn.pts.length);
    return { r, n:i + 1, x:base[0] + lap * 14, y:base[1] + lap * 18 };
  });
  for (let it = 0; it < 40; it++) {
    let moved = false;
    for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) {
      const a = pins[i], b = pins[j]; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy), min = 30 * K;
      if (d < min) { if (d < 0.01) { dx = 0; dy = 1; } else { dx /= d; dy /= d; } const push = (min - d) / 2 + 0.5; a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push; moved = true; }
    }
    if (!moved) break;
  }
  pins.forEach(p => { p.x = Math.max(24, Math.min(W - 24, p.x)); p.y = Math.max(24, Math.min(H - 24, p.y)); });
  return pins;
}
function layoutLabels(pins, cx) {
  const L = pins.filter(p => p.x < cx), Rr = pins.filter(p => p.x >= cx);
  while (L.length - Rr.length > 4) { const p = L.reduce((m, q) => (q.x > m.x ? q : m)); L.splice(L.indexOf(p), 1); Rr.push(p); }
  while (Rr.length - L.length > 4) { const p = Rr.reduce((m, q) => (q.x < m.x ? q : m)); Rr.splice(Rr.indexOf(p), 1); L.push(p); }
  [[L, 'L'], [Rr, 'R']].forEach(([arr, side]) => {
    arr.sort((a, b) => a.y - b.y || a.n - b.n);
    let y = 36;
    arr.forEach(p => { p.ly = Math.max(p.y, y); y = p.ly + 36; });
    const over = arr.length ? arr[arr.length - 1].ly + 17 - (H - 16) : 0;
    if (over > 0) { arr.forEach(p => { p.ly -= over; }); let yy = 36; arr.forEach(p => { p.ly = Math.max(p.ly, yy); yy = p.ly + 36; }); }
    arr.forEach(p => { p.side = side; });
  });
}

function gridDefs() {
  return '<defs><pattern id="plg1" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#dfe6ef" stroke-width=".7"/></pattern>' +
    '<pattern id="plg2" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" fill="none" stroke="#c8d2e0" stroke-width="1"/></pattern></defs>';
}
function frame(compact, cls, name) {
  let s = '<rect class="bg" x="0" y="0" width="' + W + '" height="' + H + '"/><rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#plg1)"/><rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#plg2)"/>';
  s += '<rect class="frm" x="4" y="4" width="' + (W - 8) + '" height="' + (H - 8) + '"/>';
  for (let i = 0; i < 10; i++) s += '<text class="zt" x="' + (50 + i * 100) + '" y="15" text-anchor="middle">' + 'ABCDEFGHIJ'[i] + '</text>';
  for (let j = 0; j < 5; j++) s += '<text class="zt" x="12" y="' + (62 + j * 100) + '">' + (j + 1) + '</text>';
  s += '<path class="axis" d="M170 ' + CY + ' H840"/><text class="zt" x="176" y="' + (CY - 5) + '">CL</text>';
  s += '<g class="tb"><rect x="500" y="494" width="332" height="34"/><text x="508" y="508" class="tb1">' + esc(tx('pl_title_block')) + '</text><text x="508" y="522" class="tb2">' + esc(trunc(tx('cls_' + cls) + ' · ' + name, 62)) + '</text></g>';
  return s;
}

function svgMarkup(m, items, selRid) {
  const compact = !!(MQ && MQ.matches), tpl = m.tpl;
  const K = compact ? 1.5 : 1, pins = placePins(items, tpl, K);
  if (!compact) layoutLabels(pins, tpl.cx);
  const actZones = {}; items.forEach(r => { (actZones[r.zone] = actZones[r.zone] || []).push(r); });
  const selZone = (items.find(r => r.rid === selRid) || {}).zone;
  let s = '<svg class="pl-svg" viewBox="' + (compact ? '170 0 680 ' + H : '0 0 ' + W + ' ' + H) + '" role="img" aria-label="' + esc(tx('pl_svg_aria') + ': ' + m.it.name) + '" xmlns="http://www.w3.org/2000/svg">' + gridDefs();
  s += frame(compact, m.cls, m.it.name);
  s += '<g class="sil">' + tpl.deco + '</g><g class="zones">';
  Object.keys(tpl.zones).forEach(z => {
    const on = !!actZones[z], first = on ? actZones[z][0].rid : '';
    s += tpl.zones[z].shape.replace('__', 'class="zone' + (on ? ' act' : '') + (z === selZone ? ' sel' : '') + '" data-zone="' + z + '"' + (on ? ' data-pl-zone="' + first + '"' : ''));
  });
  s += '</g>';
  if (!compact) {
    s += '<g class="leaders">' + pins.map(p => { const lx = p.side === 'L' ? 160 : 842; return '<path class="ldr' + (p.r.rid === selRid ? ' sel' : '') + '" data-pl-rel="' + p.r.rid + '" d="M' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ' L' + lx + ' ' + p.ly.toFixed(1) + '"/>'; }).join('') + '</g>';
    s += '<g class="labs">' + pins.map(p => {
      const x = p.side === 'L' ? 12 : 842, lay = layerOf(p.r.relation_type), nm = p.r.child ? p.r.child.name : p.r.child_vvt_id;
      return '<g class="lab' + (p.r.rid === selRid ? ' sel' : '') + '" data-pl-rel="' + p.r.rid + '" tabindex="0" role="button"><title>' + esc(nm + ' — ' + zoneName(m.cls, p.r.zone)) + '</title>' +
        '<rect class="lb" x="' + x + '" y="' + (p.ly - 16) + '" width="148" height="32" rx="4"/><rect x="' + x + '" y="' + (p.ly - 16) + '" width="4" height="32" rx="2" fill="' + lay.color + '"/>' +
        '<text class="l1" x="' + (x + 11) + '" y="' + (p.ly - 2) + '">' + p.n + ' · ' + esc(trunc(nm, 15)) + '</text><text class="l2" x="' + (x + 11) + '" y="' + (p.ly + 11) + '">' + esc(trunc(zoneName(m.cls, p.r.zone), 26)) + '</text></g>';
    }).join('') + '</g>';
  }
  s += '<g class="pins">' + pins.map(p => {
    const lay = layerOf(p.r.relation_type), st = p.r.status, sel = p.r.rid === selRid, nm = p.r.child ? p.r.child.name : p.r.child_vvt_id;
    return '<g class="pin st-' + st + (sel ? ' sel' : '') + '" data-pl-rel="' + p.r.rid + '" data-pl-zone-of="' + p.r.zone + '" transform="translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + (K > 1 ? ') scale(' + K : '') + ')" tabindex="0" role="button" aria-label="' + esc(nm) + '"><title>' + esc(nm + ' — ' + stName(st)) + '</title>' +
      '<circle class="hit" r="20"/>' + (sel ? '<circle class="selring" r="19"/>' : '') + (st === 'tested' ? '<circle class="tring" r="16" stroke="' + lay.color + '"/>' : '') +
      '<circle class="dot" r="12" ' + (st === 'planned' ? 'fill="#fff" stroke="' + lay.color + '" stroke-dasharray="3 2"' : 'fill="' + lay.color + '" stroke="#fff"') + '/>' +
      '<text class="pn" y="4" text-anchor="middle" fill="' + (st === 'planned' ? lay.color : '#fff') + '">' + p.n + '</text></g>';
  }).join('') + '</g></svg>';
  return { svg:s, pins };
}

/* ---------- blocks ---------- */
const NOTE_EN = { 'Двигатель':'Engine', 'Носители':'Carriers', 'Носители (по брошюре)':'Carriers (brochure)', 'Сертифицированные носители':'Certified carriers', 'Сертифицированные носители (по брошюре)':'Certified carriers (brochure)', 'Носитель (заявления)':'Carrier (as stated)' };
function cleanNote(n) {
  n = String(n || '').trim();
  const m = /^auto:\s*(.*)$/i.exec(n);
  if (!m) return n;
  const q = /«([^»]+)»/.exec(m[1]);
  if (q) return tx('pl_note_auto') + ' («' + (A.lang() === 'en' && NOTE_EN[q[1]] ? NOTE_EN[q[1]] : q[1]) + '»)';
  return m[1] ? tx('pl_note_auto_generic') + ': ' + m[1] : tx('pl_note_auto_generic');
}
const pill = (txt, cls) => '<span class="pl-pill ' + (cls || '') + '">' + esc(txt) + '</span>';
function keySpecs(vid, layer, n) {
  const rows = A.all('SELECT spec_key,spec_name_ru,spec_name_en,value_num,value_min,value_max,value_text,unit_code FROM vvt_specs WHERE vvt_id=? ORDER BY sort_order', [vid]);
  const pref = {
    engine:['power', 'thrust', 'mass', 'ceiling', 'speed', 'type'], sensors:['type', 'range', 'mass', 'sensors_payload', 'guidance', 'power', 'datalink'],
    weapons:['range', 'mass', 'warhead', 'accuracy', 'cep', 'guidance', 'length', 'diameter', 'speed', 'ceiling'], ew:['type', 'range', 'mass', 'power'], other:['mass', 'orbit', 'payload', 'type', 'mtow'],
  }[layer] || [];
  const generic = ['type', 'range', 'mtow', 'mass', 'power', 'thrust', 'length', 'wingspan', 'diameter', 'speed', 'ceiling', 'endurance', 'payload', 'guidance', 'warhead', 'orbit'];
  const skip = new Set(['misc', 'history', 'purpose', 'developer_status', 'export', 'carriers', 'variants', 'armament']);
  const out = [], used = new Set();
  const add = r => { if (out.length < n && !used.has(r)) { used.add(r); out.push(r); } };
  pref.concat(generic).forEach(k => { const r = rows.find(x => x.spec_key === k && (x.value_num != null || x.value_text) && !used.has(x)); if (r) add(r); });
  rows.forEach(r => { if (!skip.has(r.spec_key) && (r.value_num != null || r.value_text)) add(r); });
  if (out.length < 2) rows.filter(r => r.spec_key === 'purpose' && r.value_text).slice(0, 1).forEach(add);
  return out.map(r => {
    const u = r.unit_code ? (A.R.units[r.unit_code] ? A.pick(A.R.units[r.unit_code], 'name') : r.unit_code) : '';
    let v;
    if (r.value_num != null) v = A.nf(r.value_num, 2) + (u ? ' ' + u : '');
    else if (r.value_min != null && r.value_max != null) v = A.nf(r.value_min, 1) + '–' + A.nf(r.value_max, 1) + (u ? ' ' + u : '');
    else v = trunc(String(r.value_text).replace(/\s+/g, ' ').trim(), 96);
    const lab = (r.spec_key === 'misc' || !A.specLabel(r.spec_key)) ? ((A.lang() === 'en' ? r.spec_name_en : '') || r.spec_name_ru || r.spec_key) : A.specLabel(r.spec_key);
    return { lab, v, key:r.spec_key };
  });
}
function specsHtml(vid, layer) {
  if (String(vid).indexOf('ext:') === 0) return '<p class="muted sm">' + esc(tx('pl_ext_hint')) + '</p>';
  const ks = keySpecs(vid, layer, 4);
  if (!ks.length) return '<p class="muted sm">' + esc(tx('pl_no_specs')) + '</p>';
  return '<dl class="pl-specs">' + ks.map(k => '<div><dt>' + esc(k.lab) + '</dt><dd>' + esc(k.v) + '</dd></div>').join('') + '</dl>';
}
function pageBtn(i, cls) {
  if (i && i.ext) return i.ext_url ? '<a class="btn pl-btn ' + (cls || '') + '" href="' + esc(i.ext_url) + '" target="_blank" rel="noopener noreferrer">' + esc(tx('pl_ext_link')) + ' ↗</a>' : '<span class="pl-pill ext">' + esc(tx('pl_ext')) + '</span>';
  const u = pageUrl(i);
  return u ? '<a class="btn pl-btn ' + (cls || '') + '" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(tx('pl_open_page')) + '</a>' : '<span class="pl-pill queued">' + esc(tx('pl_queued')) + '</span>';
}
function locStrip(items, country) {
  const seen = {}; items.forEach(r => { seen[r.child_vvt_id] = r.child; });
  const ch = Object.values(seen), n = ch.length; let dom = 0, forg = 0, unk = 0;
  ch.forEach(c => { const mc = makerCountry(c); if (!mc) unk++; else if (mc === country) dom++; else forg++; });
  const pc = x => (n ? Math.round(100 * x / n) : 0);
  const d = pc(dom), f = pc(forg), u = Math.max(0, 100 - d - f);
  return '<div class="pl-loc" title="' + esc(tx('pl_loc_hint')) + '"><div class="pl-loc-t"><b>' + esc(tx('pl_loc')) + '</b> · ' + esc(tx('pl_nodes')) + ': <b>' + n + '</b> · ' + esc(tx('pl_dom')) + ': <b>' + d + '%</b> · ' + esc(tx('pl_for')) + ': <b>' + f + '%</b>' + (unk ? ' · ' + esc(tx('pl_unk')) + ': <b>' + u + '%</b>' : '') + '</div>' +
    '<div class="pl-bar"><i class="dom" style="width:' + d + '%"></i><i class="for" style="width:' + f + '%"></i><i class="unk" style="width:' + u + '%"></i></div></div>';
}

function detailCard(m, r) {
  if (!r) return '<div class="pl-card pl-detail"><p class="muted">' + esc(tx('pl_none_layer')) + '</p></div>';
  const c = r.child, lay = layerOf(r.relation_type), zsrc = r.zsrc === 'db' ? tx('pl_zone_db') : (r.zsrc === 'type' ? tx('pl_zone_auto') : tx('pl_zone_alias'));
  const sub = isub(r.child_vvt_id);
  return '<div class="pl-card pl-detail" id="plDetail" style="border-top-color:' + lay.color + '">' +
    '<div class="pl-dh"><span class="pl-lbadge" style="background:' + lay.color + '">' + esc(layerName(lay.id)) + '</span><span class="pl-pill st-' + r.status + '">' + esc(stName(r.status)) + '</span></div>' +
    '<h3 class="pl-dn">' + esc(c ? c.name : r.child_vvt_id) + '</h3>' + (sub ? '<p class="pl-sub">' + esc(trunc(sub, 120)) + '</p>' : '') +
    '<dl class="pl-kv">' +
    '<div><dt>' + esc(tx('pl_role')) + '</dt><dd>' + esc(rtName(r.relation_type)) + '</dd></div>' +
    '<div><dt>' + esc(tx('pl_zone')) + '</dt><dd>' + esc(zoneName(m.cls, r.zone)) + (r.zsrc !== 'db' ? ' <span class="pl-approx" title="' + esc(zsrc) + '">≈</span>' : '') + '<span class="muted sm"> · ' + esc(zsrc) + '</span></dd></div>' +
    '<div><dt>' + esc(tx('pl_status')) + '</dt><dd>' + esc(stName(r.status)) + '</dd></div>' +
    '<div><dt>' + esc(tx('pl_maker')) + '</dt><dd>' + esc(makerName(c)) + (c && c.ext && c.country_iso2 ? ' · ' + esc(A.cname(c.country_iso2)) : '') + '</dd></div>' +
    (r.quantity_note ? '<div><dt>' + esc(tx('pl_qty')) + '</dt><dd>' + esc(r.quantity_note) + '</dd></div>' : '') +
    '<div><dt>' + esc(tx('pl_conf')) + '</dt><dd>' + esc(r.confidence_code && A.R.conf[r.confidence_code] ? A.pick(A.R.conf[r.confidence_code], 'name') : '—') + ' · <span class="muted">' + esc(tx(r.method === 'manual' ? 'm_manual' : 'm_auto')) + '</span></dd></div>' +
    '</dl>' + (r.notes ? '<p class="pl-note"><b>' + esc(tx('pl_note')) + ':</b> ' + esc(cleanNote(r.notes)) + '</p>' : '') +
    '<h4 class="pl-h4">' + esc(tx('pl_key_specs')) + '</h4>' + specsHtml(r.child_vvt_id, lay.id) +
    '<div class="pl-actions">' + pageBtn(c) + '<button type="button" class="btn pl-btn alt" data-pl-act="carriers" data-id="' + esc(r.child_vvt_id) + '">' + esc(tx('pl_all_carriers')) + '</button></div></div>';
}
function itemList(m, items, selRid) {
  if (!items.length) return '<p class="muted">' + esc(tx('pl_none_layer')) + '</p>';
  let h = '<ul class="pl-list">';
  items.forEach((r, i) => {
    const lay = layerOf(r.relation_type);
    h += '<li><button type="button" class="pl-row' + (r.rid === selRid ? ' sel' : '') + '" data-pl-rel="' + r.rid + '" data-pl-zone-of="' + r.zone + '"><span class="pl-n" style="background:' + lay.color + '">' + (i + 1) + '</span>' +
      '<span class="pl-rn"><b>' + esc(r.child ? r.child.name : r.child_vvt_id) + '</b><small>' + esc(layerName(lay.id)) + ' · ' + esc(trunc(zoneName(m.cls, r.zone), 40)) + '</small></span><span class="pl-pill st-' + r.status + '">' + esc(stName(r.status)) + '</span></button></li>';
  });
  return h + '</ul>';
}
function layerChips(items, cur, act) {
  const cnt = {}; items.forEach(r => { cnt[r.layer] = (cnt[r.layer] || 0) + 1; });
  return '<div class="pl-chips" role="group" aria-label="' + esc(tx('pl_layers')) + '"><button type="button" class="pl-chip' + (cur === 'all' ? ' on' : '') + '" data-pl-act="' + act + '" data-v="all">' + esc(tx('layer_all')) + ' <b>' + items.length + '</b></button>' +
    LAYERS.filter(l => cnt[l.id]).map(l => '<button type="button" class="pl-chip' + (cur === l.id ? ' on' : '') + '" data-pl-act="' + act + '" data-v="' + l.id + '"><i style="background:' + l.color + '"></i>' + esc(layerName(l.id)) + ' <b>' + cnt[l.id] + '</b></button>').join('') + '</div>';
}
function legend() {
  return '<div class="pl-legend"><b>' + esc(tx('pl_legend')) + ':</b> ' + LAYERS.map(l => '<span><i class="lg-dot" style="background:' + l.color + '"></i>' + esc(layerName(l.id)) + '</span>').join('') +
    '<span><i class="lg-zone"></i>' + esc(tx('pl_lg_zone')) + '</span><span><i class="lg-sel"></i>' + esc(tx('pl_lg_sel')) + '</span><span>' + esc(tx('pl_lg_integr')) + '</span><span>' + esc(tx('pl_lg_tested')) + '</span><span>' + esc(tx('pl_lg_planned')) + '</span><span class="muted">' + esc(tx('pl_lg_note')) + '</span></div>';
}

/* ---------- platform picker: drop-down grouped by rubric + search (30.12.2026; replaces the row of buttons) ---------- */
function platformPicker() {
  const D = DATA, q = String(ST.pq || '').toLowerCase().trim();
  const rubOrder = Object.keys(A.R.rubrics || {});
  const groups = {};
  D.platforms.forEach(p => {
    const it = D.items[p.id] || {}, rub = it.rubric_code || '';
    const hay = (it.name + ' ' + (it.name_ru || '') + ' ' + (it.name_en || '') + ' ' + p.id).toLowerCase();
    if (q && p.id !== ST.platform && !hay.includes(q)) return;
    (groups[rub] = groups[rub] || []).push(p);
  });
  const keys = Object.keys(groups).sort((a, b) => { const ia = rubOrder.indexOf(a), ib = rubOrder.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
  let shown = 0;
  const opts = keys.map(k => {
    const rub = A.R.rubrics[k], label = (rub ? (rub.num ? rub.num + '. ' : '') + (A.rubname(k) || k) : k) || '—';
    const list = groups[k].slice().sort((a, b) => String(D.items[a.id].name).localeCompare(String(D.items[b.id].name), 'tr'));
    shown += list.length;
    return '<optgroup label="' + esc(label) + '">' + list.map(p => '<option value="' + esc(p.id) + '"' + (p.id === ST.platform ? ' selected' : '') + '>' + esc(D.items[p.id].name) + ' (' + p.n + ')</option>').join('') + '</optgroup>';
  }).join('');
  const hayOf = p => { const it = D.items[p.id] || {}; return (it.name + ' ' + (it.name_ru || '') + ' ' + (it.name_en || '') + ' ' + p.id).toLowerCase(); };
  const matched = q ? D.platforms.filter(p => hayOf(p).includes(q)).length : D.platforms.length;
  return '<div class="pl-picker" role="group" aria-label="' + esc(tx('pl_platforms')) + '">' +
    '<label class="f pl-pick-q"><span>' + esc(tx('pl_pick_search')) + '</span><input id="plPlatQ" type="search" value="' + esc(ST.pq) + '" placeholder="' + esc(tx('pl_pick_ph')) + '" autocomplete="off"></label>' +
    '<label class="f pl-pick-s"><span>' + esc(tx('pl_platform')) + ' <span class="muted">· ' + D.platforms.length + '</span></span><select id="plPlatformSel" aria-label="' + esc(tx('pl_platforms')) + '">' + opts + '</select></label>' +
    (q && matched <= 0 ? '<span class="muted sm pl-pick-none">' + esc(tx('pl_pick_none')) + '</span>' : '') + '</div>';
}

/* ---------- cooperation & dependencies (30.12.2026) ---------- */
function coopData(pid) {
  if (COOP[pid]) return COOP[pid];
  let nodes = [], sum = null;
  try { nodes = A.all('SELECT node_id, parent_node_id, tier, grp, name, supplier, company_id, supplier_page, country_iso2, country_raw, origin, localization, criticality, risk, alternative, status, component_kind, component_id, sort_order FROM vvt_coop_node WHERE vvt_id=? ORDER BY sort_order, tier', [pid]); } catch (e) { /* schema without cooperation */ }
  try { sum = A.one('SELECT updated, nodes, nodes_foreign, nodes_critical, nodes_high, bottlenecks_json, gaps_json FROM vvt_coop_summary WHERE vvt_id=?', [pid]) || null; } catch (e) { /* optional */ }
  return (COOP[pid] = { nodes, sum });
}
const jparse = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };
function coopHref(p) {
  p = String(p || '');
  if (!p) return '';
  if (/^https?:/i.test(p)) return p;
  if (p.startsWith('../')) return '../news_letter/' + p.slice(3);
  if (p.startsWith('/')) return p;
  return '../news_letter/VVT/' + p;
}
const critPill = c => { c = c || 'unknown'; return '<span class="pl-crit cr-' + esc(c) + '">' + esc(tx('crit_' + c)) + '</span>'; };
const originName = o => tx('coop_' + (o === 'TR' ? 'tr' : (o === 'foreign' || o === 'joint') ? o : 'unknown'));
function supplierHtml(n) {
  const s = String(n.supplier || '').trim();
  if (!s) return '<span class="muted">—</span>';
  const h = coopHref(n.supplier_page);
  if (!h) return esc(s);
  const i = s.indexOf(' ('), head = i > 0 ? s.slice(0, i) : s, tail = i > 0 ? s.slice(i) : '';
  const ext = /^https?:/i.test(h) && !h.startsWith(A.SITE) ? ' target="_blank" rel="noopener noreferrer"' : '';
  return '<a href="' + esc(h) + '"' + ext + '>' + esc(head) + '</a>' + esc(tail);
}
function coopSection(m) {
  const it = m.it, pid = it.id, C = coopData(pid), ref = pageUrl(it);
  const refLink = ref ? ' <a class="pl-coop-ref" href="' + esc(ref) + '" target="_blank" rel="noopener">' + esc(tx('coop_open_ref')) + '</a>' : '';
  let body = '';
  const nodes = C.nodes.filter(n => n.tier > 0);
  if (nodes.length) {
    const byId = {}; C.nodes.forEach(n => { byId[n.node_id] = n; });
    const order = [], kids = {};
    C.nodes.forEach(n => { (kids[n.parent_node_id || ''] = kids[n.parent_node_id || ''] || []).push(n); });
    const walk = (id, depth) => { (kids[id] || []).forEach(n => { if (n.tier > 0) order.push({ n, depth }); walk(n.node_id, n.tier > 0 ? depth + 1 : depth); }); };
    C.nodes.filter(n => n.tier === 0).forEach(n => walk(n.node_id, 0));
    nodes.forEach(n => { if (!order.some(o => o.n === n)) order.push({ n, depth: Math.max(0, n.tier - 1) }); });
    const sm = C.sum || {};
    const cnt = k => nodes.filter(n => n.criticality === k).length;
    const stat = tx('coop_sum').replace('{n}', nodes.length).replace('{f}', sm.nodes_foreign != null ? sm.nodes_foreign : nodes.filter(n => n.origin === 'foreign').length)
      .replace('{c}', sm.nodes_critical != null ? sm.nodes_critical : cnt('critical')).replace('{h}', sm.nodes_high != null ? sm.nodes_high : cnt('high'));
    body += '<p class="sm pl-coop-stat"><b>' + esc(stat) + '</b>' + (sm.updated ? ' <span class="muted">· ' + esc(tx('coop_updated')) + ' ' + esc(sm.updated) + '</span>' : '') + '</p>';
    body += '<div class="tbl-wrap pl-coop-tbl"><table class="tbl"><thead><tr><th>' + esc(tx('coop_component')) + '</th><th>' + esc(tx('coop_supplier')) + '</th><th>' + esc(tx('coop_country')) + '</th><th>' + esc(tx('coop_origin')) + '</th><th>' + esc(tx('coop_crit')) + '</th><th>' + esc(tx('coop_alt')) + '</th></tr></thead><tbody>' +
      order.map(({ n, depth }) => {
        const grp = n.tier === 1;
        const ctry = n.country_iso2 ? A.cname(n.country_iso2) : (n.country_raw || '');
        const ra = [n.risk, n.alternative].filter(Boolean).map(esc).join('<br>');
        return '<tr class="' + (grp ? 'pl-coop-grp' : '') + '"><td style="padding-left:' + (8 + Math.min(depth, 3) * 14) + 'px">' + (grp ? '<b>' + esc(n.name) + '</b>' : esc(n.name)) + '</td><td>' + (grp && !n.supplier ? '' : supplierHtml(n)) + '</td><td>' + esc(ctry) + '</td><td>' + (grp && (!n.origin || n.origin === 'unknown') ? '' : esc(originName(n.origin))) + '</td><td>' + critPill(n.criticality) + '</td><td class="sm">' + ra + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    const bn = jparse(sm.bottlenecks_json, []), gaps = jparse(sm.gaps_json, []);
    if (bn.length) body += '<details class="pl-coop-sub"><summary>' + esc(tx('coop_bottlenecks')) + ' · ' + bn.length + '</summary><ul class="sm">' + bn.map(b => '<li>' + esc(typeof b === 'string' ? b : (b.text || '')) + '</li>').join('') + '</ul></details>';
    if (gaps.length) body += '<details class="pl-coop-sub"><summary>' + esc(tx('coop_gaps')) + ' · ' + gaps.length + '</summary><ul class="sm">' + gaps.map(g => '<li>' + esc(typeof g === 'string' ? g : (g.text || '')) + '</li>').join('') + '</ul></details>';
    const linked = new Set(C.nodes.map(n => n.component_id).filter(Boolean));
    const rest = m.items.filter(r => !linked.has(String(r.child_vvt_id).replace(/^ext:/, '')));
    if (rest.length) body += '<details class="pl-coop-sub"><summary>' + esc(tx('coop_links')) + ' · ' + rest.length + '</summary>' + linksTable(rest) + '</details>';
    body += '<p class="muted sm">' + esc(tx('coop_src')) + '.' + refLink + '</p>';
  } else if (m.items.length) {
    body += linksTable(m.items) + '<p class="muted sm">' + esc(tx('coop_links_note')) + ' ' + esc(tx('coop_none')) + refLink + '</p>';
  } else {
    body += '<p>' + esc(tx('coop_none')) + refLink + '</p>';
  }
  return '<details class="pl-card pl-coop" id="plCoop"' + (ST.coopOpen ? ' open' : '') + '><summary><span class="pl-coop-t">' + esc(tx('coop_title')) + '</span>' +
    (nodes.length ? ' <span class="badge">' + nodes.length + '</span>' : '') + '</summary><div class="pl-coop-body">' + body + '</div></details>';
}
function linksTable(items) {
  return '<div class="tbl-wrap pl-coop-tbl"><table class="tbl"><thead><tr><th>' + esc(tx('coop_component')) + '</th><th>' + esc(tx('coop_supplier')) + '</th><th>' + esc(tx('coop_country')) + '</th><th>' + esc(tx('pl_role')) + '</th><th>' + esc(tx('coop_crit')) + '</th></tr></thead><tbody>' +
    items.map(r => { const c = r.child || {}, mc = makerCountry(c); const u = pageUrl(c);
      return '<tr><td>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(c.name || r.child_vvt_id) + '</a>' : esc(c.name || r.child_vvt_id)) + '</td><td>' + esc(makerName(c)) + '</td><td>' + esc(mc ? A.cname(mc) : '') + '</td><td>' + esc(rtName(r.relation_type)) + '</td><td>' + critPill('unknown') + '</td></tr>'; }).join('') +
    '</tbody></table></div>';
}

/* ---------- deep links ---------- */
function readDeep() {
  try {
    const q = new URLSearchParams(location.search).get('platform');
    const h = /^#?platforms[=\/:](.+)$/.exec(location.hash || '');
    return q || (h ? decodeURIComponent(h[1]) : null);
  } catch (e) { return null; }
}
function writeDeep(id) {
  try {
    if (A.S.tab !== 'platforms' || !id) return;
    const u = new URL(location.href); u.searchParams.set('platform', id);
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  } catch (e) { /* ignore */ }
}

/* ---------- forward mode ---------- */
function renderForward() {
  const D = DATA;
  if ((!ST.platform || !D.byParent[ST.platform]) && DEEP && D.byParent[DEEP]) { ST.platform = DEEP; ST.mode = 'fwd'; }
  DEEP = null;
  if (!ST.platform || !D.byParent[ST.platform]) ST.platform = D.platforms[0].id;
  const m = platformModel(ST.platform);
  const vis = m.items.filter(r => ST.layer === 'all' || r.layer === ST.layer);
  if (ST.layer !== 'all' && !m.items.some(r => r.layer === ST.layer)) { ST.layer = 'all'; return renderForward(); }
  let sel = vis.find(r => r.rid === ST.sel);
  if (!sel) { sel = vis[0]; ST.sel = sel ? sel.rid : null; }
  const out = svgMarkup(m, vis, ST.sel);
  const it = m.it;
  const chips = platformPicker();
  const head = '<div class="pl-card pl-head"><div class="pl-head-main"><h2 class="pl-h2">' + esc(it.name) + '</h2>' + (isub(it.id) ? '<p class="pl-sub">' + esc(isub(it.id)) + '</p>' : '') +
    '<div class="pl-badges">' + pill(A.rubname(it.rubric_code) || it.rubric_code, 'rub') + pill(tx('cls_' + m.cls), 'cls') + pill(tx('pl_life') + ': ' + lifeName(it.lcs), 'life') + pill(tx('pl_maker') + ': ' + makerName(it) + ' · ' + A.cname(makerCountry(it) || it.country_iso2), 'maker') + pageBtn(it, 'sm') + '</div></div>' + locStrip(m.items, it.country_iso2) + '</div>';
  return chips + head + coopSection(m) +
    '<div class="pl-grid"><div class="pl-left"><div class="pl-card pl-canvas"><div class="pl-cv-top"><span class="sr">' + esc(tx('pl_layers')) + '</span>' + layerChips(m.items, ST.layer, 'layer') + '</div>' +
    '<div class="pl-svgwrap" id="plSvgWrap">' + out.svg + '</div>' + legend() + '</div></div>' +
    '<aside class="pl-right">' + detailCard(m, sel) + '<div class="pl-card"><h4 class="pl-h4">' + esc(tx('pl_items')) + ' · ' + vis.length + '</h4>' + itemList(m, vis, ST.sel) + '</div></aside></div>';
}

/* ---------- reverse mode ---------- */
function subList() {
  const D = DATA, q = String(ST.q || '').toLowerCase().trim(), map = {};
  D.rels.forEach(r => { (map[r.child_vvt_id] = map[r.child_vvt_id] || []).push(r); });
  return Object.keys(map).map(id => { const rs = map[id], i = D.items[id]; return { id, i, rs, layer:rs[0].layer, n:new Set(rs.map(x => x.parent_vvt_id)).size }; })
    .filter(s => (ST.subLayer === 'all' || s.layer === ST.subLayer) && (!q || (s.i.name + ' ' + (s.i.name_ru || '') + ' ' + makerName(s.i)).toLowerCase().includes(q)))
    .sort((a, b) => b.n - a.n || String(a.i.name).localeCompare(b.i.name));
}
function renderReverse() {
  const D = DATA, allSubs = Object.keys(D.byChild);
  const list = subList();
  if (!ST.sub || !D.byChild[ST.sub]) ST.sub = (allSubs.map(id => ({ id, n:D.byChild[id].length })).sort((a, b) => b.n - a.n || String(iname(a.id)).localeCompare(iname(b.id)))[0] || {}).id;
  const sub = D.items[ST.sub], rs = D.byChild[ST.sub] || [], lay = rs.length ? layerOf(rs[0].relation_type) : LAYERS[4];
  const cnt = {}; Object.keys(D.byChild).forEach(id => { const l = D.byChild[id][0].layer; cnt[l] = (cnt[l] || 0) + 1; });
  const chips = '<div class="pl-chips"><button type="button" class="pl-chip' + (ST.subLayer === 'all' ? ' on' : '') + '" data-pl-act="sublayer" data-v="all">' + esc(tx('layer_all')) + ' <b>' + allSubs.length + '</b></button>' +
    LAYERS.filter(l => cnt[l.id]).map(l => '<button type="button" class="pl-chip' + (ST.subLayer === l.id ? ' on' : '') + '" data-pl-act="sublayer" data-v="' + l.id + '"><i style="background:' + l.color + '"></i>' + esc(layerName(l.id)) + ' <b>' + cnt[l.id] + '</b></button>').join('') + '</div>';
  const left = '<div class="pl-card"><label class="f"><span>' + esc(tx('pl_sub_search')) + '</span><input id="plQ" type="search" value="' + esc(ST.q) + '" placeholder="' + esc(tx('pl_sub_ph')) + '" autocomplete="off"></label>' + chips +
    '<p class="muted sm pl-found">' + esc(tx('pl_found')) + ': ' + list.length + '</p><ul class="pl-list pl-sublist" id="plSubList">' + list.map(s =>
      '<li><button type="button" class="pl-row' + (s.id === ST.sub ? ' sel' : '') + '" data-pl-act="sub" data-id="' + esc(s.id) + '"><span class="pl-n" style="background:' + layerOf(s.rs[0].relation_type).color + '"></span><span class="pl-rn"><b>' + esc(s.i.name) + '</b><small>' + esc(layerName(s.layer)) + ' · ' + esc(trunc(makerName(s.i), 34)) + '</small></span><span class="badge">' + s.n + '</span></button></li>').join('') + '</ul></div>';
  const carriers = rs.map(r => { const p = D.items[r.parent_vvt_id], cls = classOf(p), tpl = tplOf(cls), z = resolveZone(tpl, r);
    return '<article class="pl-card pl-carrier"><h4>' + esc(p.name) + '</h4><p class="muted sm">' + esc(tx('cls_' + cls)) + '</p>' +
      '<div class="pl-badges"><span class="pl-pill st-' + r.status + '">' + esc(stName(r.status)) + '</span>' + pill(rtName(r.relation_type)) + '</div>' +
      '<p class="sm"><b>' + esc(tx('pl_zone')) + ':</b> ' + esc(zoneName(cls, z.zone)) + (z.src !== 'db' ? ' <span class="pl-approx">≈</span>' : '') + '</p>' + (r.quantity_note ? '<p class="sm muted">' + esc(r.quantity_note) + '</p>' : '') +
      '<div class="pl-actions">' + pageBtn(p, 'sm') + '<button type="button" class="btn pl-btn" data-pl-act="scheme" data-id="' + esc(p.id) + '" data-rid="' + r.rid + '">' + esc(tx('pl_open_scheme')) + '</button></div></article>'; }).join('');
  const right = sub ? '<div class="pl-card pl-detail" style="border-top-color:' + lay.color + '"><div class="pl-dh"><span class="pl-lbadge" style="background:' + lay.color + '">' + esc(layerName(lay.id)) + '</span>' + pill(tx('pl_life') + ': ' + lifeName(sub.lcs)) + '</div>' +
    '<h3 class="pl-dn">' + esc(sub.name) + '</h3>' + (isub(sub.id) ? '<p class="pl-sub">' + esc(trunc(isub(sub.id), 140)) + '</p>' : '') +
    '<p class="pl-maker"><b>' + esc(tx('pl_maker')) + ':</b> ' + esc(makerName(sub)) + ' · ' + esc(A.cname(makerCountry(sub))) + '</p>' + (sub.ext ? '' : '<p class="pl-maker"><b>' + esc(tx('pl_rubric')) + ':</b> ' + esc(A.rubname(sub.rubric_code)) + '</p>') +
    '<h4 class="pl-h4">' + esc(tx('pl_key_specs')) + '</h4>' + specsHtml(sub.id, lay.id) + '<div class="pl-actions">' + pageBtn(sub) + '</div></div>' +
    '<h4 class="pl-h4 pl-h4b">' + esc(tx('pl_carriers')) + ' · ' + rs.length + '</h4><div class="pl-carriers" id="plCarriers">' + carriers + '</div>' : '<p class="muted">' + esc(tx('pl_no_sub')) + '</p>';
  return '<div class="pl-grid rev"><aside class="pl-left">' + left + '</aside><div class="pl-right">' + right + '</div></div>';
}

/* ---------- render / events ---------- */
function render() {
  if (!A) return;
  const root = A.$('plRoot'); if (!root) return;
  const D = loadData();
  if (ST.focus !== D.focus) { ST.focus = D.focus; ST.platform = null; ST.sel = null; ST.sub = null; ST.layer = 'all'; ST.q = ''; ST.subLayer = 'all'; }
  const seg = '<div class="seg" id="plMode" role="group"><button type="button" data-pl-act="mode" data-v="fwd" class="' + (ST.mode === 'fwd' ? 'on' : '') + '">' + esc(tx('pl_mode_fwd')) + '</button><button type="button" data-pl-act="mode" data-v="rev" class="' + (ST.mode === 'rev' ? 'on' : '') + '">' + esc(tx('pl_mode_rev')) + '</button></div>';
  let body;
  if (!D.platforms.length) body = '<div class="pl-card pl-empty"><h3>' + esc(tx('pl_empty_h')) + '</h3><p>' + esc(tx('pl_empty_p')) + '</p><p class="muted sm">' + esc(A.cname(A.S.focus)) + '</p></div>';
  else body = ST.mode === 'fwd' ? renderForward() : renderReverse();
  const q = root.querySelector('#plQ'), keepQ = q && document.activeElement === q ? q.selectionStart : null;
  const pq = root.querySelector('#plPlatQ'), keepPQ = pq && document.activeElement === pq ? pq.selectionStart : null;
  root.innerHTML = '<div class="pl-top"><div><h2 class="h2 pl-title">' + esc(tx('pl_title')) + ' <span class="pl-fc">· ' + esc(A.cname(A.S.focus)) + '</span></h2></div>' + (D.platforms.length ? seg : '') + '</div>' + body + '<p class="hint pl-intro">' + esc(tx('pl_intro')) + '</p>';
  if (keepQ != null) { const n = root.querySelector('#plQ'); if (n) { n.focus(); n.setSelectionRange(keepQ, keepQ); } }
  if (keepPQ != null) { const n = root.querySelector('#plPlatQ'); if (n) { n.focus(); n.setSelectionRange(keepPQ, keepPQ); } }
  if (D.platforms.length && ST.mode === 'fwd') writeDeep(ST.platform);
  window.__dpgl.pl = { mode:ST.mode, platform:ST.platform, sel:ST.sel, layer:ST.layer, sub:ST.sub };
}
function onClick(e) {
  const root = A.$('plRoot'); if (!root || !root.contains(e.target)) return;
  const act = e.target.closest('[data-pl-act]');
  if (act) {
    const a = act.dataset.plAct, v = act.dataset.v, id = act.dataset.id;
    if (a === 'mode') { ST.mode = v; }
    else if (a === 'platform') { ST.platform = id; ST.layer = 'all'; ST.sel = null; }
    else if (a === 'layer') { ST.layer = v; ST.sel = null; }
    else if (a === 'sublayer') { ST.subLayer = v; }
    else if (a === 'sub') { ST.sub = id; }
    else if (a === 'carriers') { ST.mode = 'rev'; ST.sub = id; ST.q = ''; ST.subLayer = 'all'; }
    else if (a === 'scheme') { ST.mode = 'fwd'; ST.platform = id; ST.layer = 'all'; ST.sel = Number(act.dataset.rid); }
    render();
    if (a === 'scheme' || a === 'carriers') { const t = root.getBoundingClientRect(); if (t.top < 0) window.scrollTo({ top:window.scrollY + t.top - 70 }); }
    return;
  }
  const rel = e.target.closest('[data-pl-rel],[data-pl-zone]');
  if (rel) { const rid = Number(rel.dataset.plRel || rel.dataset.plZone); if (rid) { ST.sel = rid; render(); } }
}
function hl(on, e) {
  const root = A.$('plRoot'); if (!root) return;
  const el = e.target.closest && e.target.closest('[data-pl-rel]'); if (!el) return;
  const rid = el.dataset.plRel;
  root.querySelectorAll('[data-pl-rel="' + rid + '"]').forEach(n => n.classList.toggle('hl', on));
  const z = (root.querySelector('.pin[data-pl-rel="' + rid + '"]') || el).dataset.plZoneOf;
  if (z) root.querySelectorAll('.zone[data-zone="' + z + '"]').forEach(n => n.classList.toggle('hl', on));
}
function onKey(e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.pin,.lab')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles:true })); } }

async function parseOverride(id) {
  const txt = await (await fetch('platforms/svg/' + id + '.svg')).text();
  const doc = new DOMParser().parseFromString(txt, 'image/svg+xml'), zones = {};
  doc.querySelectorAll('[data-zone]').forEach(el => {
    const z = el.getAttribute('data-zone'), pts = String(el.getAttribute('data-pts') || '').split(';').map(p => p.split(',').map(Number)).filter(p => p.length === 2 && !p.some(isNaN));
    if (!ALL_ZONES.includes(z) || !pts.length) return;
    el.removeAttribute('data-zone'); el.removeAttribute('data-pts');
    el.setAttribute('__', ''); zones[z] = { shape:el.outerHTML.replace('__=""', '__').replace(/\s*\/?>$/, ' />').replace(/^<(\w+)/, '<$1'), pts };
    el.parentNode.removeChild(el);
  });
  return { deco:new XMLSerializer().serializeToString(doc.documentElement).replace(/^<svg[^>]*>|<\/svg>$/g, ''), zones };
}
/* individual outlines named in vvt_platform_profile.silhouette_svg (DB) — loaded lazily, then re-render */
function loadDbSilhouettes() {
  Object.keys(PROF).forEach(id => {
    const f = PROF[id].silhouette_svg;
    if (!f || OVR[id] || OVR['__pending_' + id]) return;
    OVR['__pending_' + id] = 1;
    parseOverride(String(f).replace(/\.svg$/i, '')).then(o => { OVR[id] = o; if (A && A.S.tab === 'platforms') render(); }).catch(() => { /* broken or missing file: class silhouette stays */ });
  });
}
async function preload() {
  try {
    const r = await fetch('platforms/svg/index.json', { cache:'no-cache' });
    if (r.ok) { OVR_IDS = (await r.json()).overrides || []; await Promise.all(OVR_IDS.map(async id => { try { OVR[id] = await parseOverride(id); } catch (e) { /* ignore broken override */ } })); }
  } catch (e) { /* optional */ }
}
function init(api) {
  A = api;
  try { A.all('SELECT code,name_ru,name_en,stage_order FROM ref_lifecycle_statuses').forEach(l => LIFE[l.code] = l); } catch (e) { /* schema < 0.2.0 */ }
  const root = A.$('plRoot');
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  root.addEventListener('mouseover', e => hl(true, e)); root.addEventListener('mouseout', e => hl(false, e));
  root.addEventListener('focusin', e => hl(true, e)); root.addEventListener('focusout', e => hl(false, e));
  root.addEventListener('input', e => { if (e.target.id === 'plQ') { ST.q = e.target.value; render(); } else if (e.target.id === 'plPlatQ') { ST.pq = e.target.value; render(); } });
  root.addEventListener('change', e => { if (e.target.id === 'plPlatformSel' && e.target.value) { ST.platform = e.target.value; ST.layer = 'all'; ST.sel = null; render(); } });
  root.addEventListener('toggle', e => { if (e.target && e.target.id === 'plCoop') ST.coopOpen = e.target.open; }, true);
  DEEP = readDeep();
  window.addEventListener('hashchange', () => { const d = readDeep(); if (d && /^#?platforms[=\/:]/.test(location.hash)) { DEEP = d; ST.platform = null; ST.mode = 'fwd'; if (A.S.tab === 'platforms') render(); } });
  if (MQ && MQ.addEventListener) MQ.addEventListener('change', () => { if (A.S.tab === 'platforms') render(); });
}
function reset() { DATA = null; Object.keys(COOP).forEach(k => delete COOP[k]); ST.pq = ''; ST.platform = null; ST.sel = null; ST.sub = null; ST.layer = 'all'; ST.q = ''; ST.subLayer = 'all'; }

window.DPGLPlatforms = { i18n:I18N, init, preload, render, reset, _t:{ TPL_BUILDERS, classOf, resolveZone, BYTYPE, LAYERS, prof:() => PROF } };
})();
