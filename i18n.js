/* DPGL NEWS — interface dictionary (RU default, EN ready). Adding a language = add one block below and its code to
   "languages" in countries.json; no other code changes. A missing key falls back to en, then ru. Country names and
   primary-feed labels live in countries.json (names.<lang>, primary_feed_label.<lang>), not here. */
(function () {
    const dict = {
        ru: {
            lang_name: 'Русский',
            site_motto_aria: 'Информация — тоже оружие',
            emblem_aria: 'DPGL NEWS — на главную',
            timer_label: 'Обновление через:',
            float_off: 'Остановить движение кнопок и девиза',
            float_on: 'Включить движение кнопок и девиза',
            theme_toggle: 'Переключить тему',
            lang_group: 'Язык интерфейса',
            tg_text: '📢 Читайте аналитику там, где удобно!',
            tg_link: 'Подпишитесь на наш канал.',
            country_select: 'Выбор страны',
            country_group: 'Страна и её основная лента',
            country_primary_title: 'Показать основную ленту выбранной страны',
            feeds_nav: 'Ленты новостей выбранной страны',
            sections_nav: 'Разделы сайта',
            ranking: 'Рейтинг источников',
            analytics: 'Аналитика', tr_sources: 'Настройки',
            persons_label: 'Первые лица', persons_aria: 'Первые лица страны: выбрать', persons_all: 'Все публикации',
            pc_google: 'Новости в Google', pc_yandex: 'Новости в Яндексе',
            whats_new: 'Что нового',
            wn_title: 'Новые и обновлённые материалы сайта по выбранной стране',
            wn_all: 'Все', wn_new_pl: 'Новые', wn_upd_pl: 'Обновления', wn_new: 'Новый', wn_upd: 'Обновлён',
            wn_sec_vvt: 'ВВТ', wn_sec_vts: 'ВТС', wn_sec_vpk: 'ВПК', wn_sec_reviews: 'Обзоры', wn_sec_bulletins: 'Бюллетени', wn_sec_analytics: 'Аналитика', wn_sec_other: 'Сайт',
            wn_loading: 'Загрузка…', wn_error: 'Не удалось загрузить список. Попробуйте обновить страницу.',
            wn_none: 'По стране «{country}» новых и обновлённых материалов пока нет.', wn_none_filter: 'В этой категории записей нет.',
            wn_note: 'Показаны последние {n} материалов: при обновлении файла прежняя запись о нём заменяется.',
            it_search_ph: 'Поиск по итогам', it_from: 'с', it_to: 'по', it_reset: 'Сбросить', it_reset_title: 'Очистить поиск и вернуть весь период',
            it_results: 'Результаты поиска', it_found: 'Найдено дней: {n} · {from} – {to}', it_nothing: 'Ничего не найдено за {from} – {to}',
            it_matches: 'совпадений: {n}', it_more: 'Показать ещё {n}', it_back: '← К результатам',
            it_help_title: 'Как искать',
            it_help: 'Несколько слов ищутся вместе|«Фраза в кавычках» ищется точно|По началу слова находятся и другие формы: «ракет» найдёт «ракеты»|Регистр, ё/е и турецкие буквы (ı, ş, ç, ğ, ö, ü) не важны|Период «с» и «по» выбирается из имеющихся дней|Клик по результату открывает этот день',
            itogi: 'Итоги дня', it_title: 'Краткие итоги дня по выбранной стране',
            it_week: 'Календарь недели', it_prev_week: 'Предыдущая неделя', it_next_week: 'Следующая неделя', it_no_day: 'За этот день итогов нет',
            it_wd: 'Пн,Вт,Ср,Чт,Пт,Сб,Вс', it_period: 'Период', it_focus: 'Фокус', it_lang_note: '',
            it_error: 'Не удалось загрузить итоги. Попробуйте обновить страницу.', it_none: 'По стране «{country}» итоги дня пока не публикуются.',
            link_news: 'Новости ВПК',
            link_vvt: 'Каталог ВВТ',
            link_vts: 'ВТС',
            link_companies: 'Компании ВПК',
            link_country: 'О стране',
            link_security: 'Силовой блок',
            interests_label: 'Интересы', interests_all: 'Все интересы (обзор и матрица)', interests_aria: 'Интересы страны: выбрать направление',
            ph_title: 'Ленты по стране «{country}» настраиваются',
            ph_text: 'Собственные новостные ленты для этой страны пока не подключены. Пока доступно:',
            ph_vts: 'ВТС Турции: {country}',
            ph_vts_none: 'Страница «ВТС Турции с этой страной» готовится: страна стоит в очереди разработки.',
            ph_hub: 'Страница страны',
            hub_note: 'Страница страны в разработке: здесь появятся новости, каталог ВВТ, компании ВПК и ВТС.',
            hub_home: '← На главную',
            hub_vts: 'ВТС Турции: {country}',
            hub_sections: 'Разделы по Турции',
            hub_title: '{country} — DPGL NEWS',
            countries_title: 'Страны',
            countries_note: 'Турция и её партнёры по военно-техническому сотрудничеству. Страницы стран пополняются по мере подготовки материалов.',
            doc_title: 'Агрегатор новостных лент, телеграмм-каналов и ежедневные обзоры - DPGL NEWS'
        },
        en: {
            lang_name: 'English',
            site_motto_aria: 'Information is a weapon too',
            emblem_aria: 'DPGL NEWS — home',
            timer_label: 'Refresh in:',
            float_off: 'Stop the drifting of buttons and the motto',
            float_on: 'Resume the drifting of buttons and the motto',
            theme_toggle: 'Toggle theme',
            lang_group: 'Interface language',
            tg_text: '📢 Read our analysis wherever you like!',
            tg_link: 'Subscribe to our channel.',
            country_select: 'Choose a country',
            country_group: 'Country and its main feed',
            country_primary_title: 'Show the main feed of the selected country',
            feeds_nav: 'News feeds of the selected country',
            sections_nav: 'Site sections',
            ranking: 'Source ranking',
            analytics: 'Analytics', tr_sources: 'Settings',
            persons_label: 'Key officials', persons_aria: 'Key officials of the country: choose', persons_all: 'All published',
            pc_google: 'News on Google', pc_yandex: 'News on Yandex',
            whats_new: "What's New",
            wn_title: 'New and updated site materials for the selected country',
            wn_all: 'All', wn_new_pl: 'New', wn_upd_pl: 'Updates', wn_new: 'New', wn_upd: 'Updated',
            wn_sec_vvt: 'Systems', wn_sec_vts: 'Cooperation', wn_sec_vpk: 'Companies', wn_sec_reviews: 'Reviews', wn_sec_bulletins: 'Bulletins', wn_sec_analytics: 'Analytics', wn_sec_other: 'Site',
            wn_loading: 'Loading…', wn_error: 'Could not load the list. Try reloading the page.',
            wn_none: 'No new or updated materials for {country} yet.', wn_none_filter: 'No entries in this category.',
            wn_note: 'The latest {n} materials are shown: when a file is updated, its previous entry is replaced.',
            it_search_ph: 'Search the summaries', it_from: 'from', it_to: 'to', it_reset: 'Reset', it_reset_title: 'Clear the search and restore the full period',
            it_results: 'Search results', it_found: 'Days found: {n} · {from} – {to}', it_nothing: 'Nothing found for {from} – {to}',
            it_matches: 'matches: {n}', it_more: 'Show {n} more', it_back: '← Back to results',
            it_help_title: 'How to search',
            it_help: 'Several words are searched together|A "phrase in quotes" is matched exactly|The start of a word also finds other forms: «ракет» finds «ракеты»|Case, ё/е and Turkish letters (ı, ş, ç, ğ, ö, ü) do not matter|The «from» and «to» dates are picked from the available days|Click a result to open that day',
            itogi: 'Daily Summary', it_title: 'Short daily summary for the selected country',
            it_week: 'Week calendar', it_prev_week: 'Previous week', it_next_week: 'Next week', it_no_day: 'No summary for this day',
            it_wd: 'Mon,Tue,Wed,Thu,Fri,Sat,Sun', it_period: 'Period', it_focus: 'Focus', it_lang_note: 'The summary text is in Russian.',
            it_error: 'Could not load the summary. Try reloading the page.', it_none: 'No daily summaries for {country} yet.',
            link_news: 'Defense News',
            link_vvt: 'Defense Systems',
            link_vts: 'Defense Cooperation',
            link_companies: 'Defense Companies',
            link_country: 'Country Profile',
            link_security: 'Security Forces',
            interests_label: 'Interests', interests_all: 'All interests (overview and matrix)', interests_aria: 'Country interests: choose a direction',
            ph_title: 'News feeds for {country} are being set up',
            ph_text: 'Dedicated news feeds for this country are not connected yet. Available now:',
            ph_vts: 'Turkey’s defense cooperation: {country}',
            ph_vts_none: 'The page «Turkey’s defense cooperation with this country» is being prepared: the country is in the development queue.',
            ph_hub: 'Country page',
            hub_note: 'The country page is under construction: news, the defense-systems catalog, defense companies and cooperation pages will appear here.',
            hub_home: '← Home',
            hub_vts: 'Turkey’s defense cooperation: {country}',
            hub_sections: 'Turkey sections',
            hub_title: '{country} — DPGL NEWS',
            countries_title: 'Countries',
            countries_note: 'Turkey and its partners in military-technical cooperation. Country pages grow as material is prepared.',
            doc_title: 'News feed aggregator, Telegram channels and daily reviews - DPGL NEWS'
        }
    };
    const order = ['en', 'ru'];
    function T(key, vars, lang) {
        const l = lang || (window.dpglI18n && window.dpglI18n.lang) || 'ru';
        let s;
        for (const code of [l].concat(order)) {
            if (dict[code] && dict[code][key] != null) { s = dict[code][key]; break; }
        }
        if (s == null) return key;
        if (vars) Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(vars[k]); });
        return s;
    }
    // pick a localized value out of {ru:..., en:..., <native>:...}
    function pick(obj, lang) {
        if (!obj || typeof obj !== 'object') return obj;
        const l = lang || (window.dpglI18n && window.dpglI18n.lang) || 'ru';
        return obj[l] != null ? obj[l] : (obj.en != null ? obj.en : obj.ru);
    }
    window.dpglI18n = { dict: dict, lang: 'ru', T: T, pick: pick };
})();
