(function () {
    'use strict';

    if (window.cardButtonsEditorFixed) return;
    window.cardButtonsEditorFixed = true;

    var VERSION = '3.0.0';
    var DEBUG = false;

    function dlog() {
        if (!DEBUG) return;
        try { console.log.apply(console, ['[BtnsEditor]'].concat([].slice.call(arguments))); } catch (e) {}
    }

    // ========================================================================
    // ХРАНЕНИЕ (ключи прежние — настройки пользователей сохраняются)
    // ========================================================================
    function sGet(k, d) { try { return Lampa.Storage.get(k, d); } catch (e) { return d; } }
    function sSet(k, v) { try { Lampa.Storage.set(k, v); } catch (e) {} }

    function getOrder()    { var v = sGet('button_custom_order', []); return Array.isArray(v) ? v : []; }
    function setOrder(v)   { sSet('button_custom_order', v || []); }
    function getHidden()   { var v = sGet('button_hidden', []); return Array.isArray(v) ? v : []; }
    function setHidden(v)  { sSet('button_hidden', v || []); }
    function getItemOrder(){ var v = sGet('button_item_order', []); return Array.isArray(v) ? v : []; }
    function setItemOrder(v){ sSet('button_item_order', v || []); }
    function getTitles()   { var v = sGet('button_renamed', {}); return (v && typeof v === 'object') ? v : {}; }
    function setTitles(v)  { sSet('button_renamed', v || {}); }
    function getColors()   { var v = sGet('button_colors', []); return Array.isArray(v) ? v : []; }
    function setColors(v)  { sSet('button_colors', v || []); }
    function getViewMode() { return sGet('buttons_viewmode', 'default') || 'default'; }
    function setViewMode(v){ sSet('buttons_viewmode', v); }
    function getLogos()    { return !!sGet('buttons_colored_logos', false); }
    function setLogos(v)   { sSet('buttons_colored_logos', !!v); }
    function getModes()    { var v = sGet('button_display_modes', {}); return (v && typeof v === 'object') ? v : {}; }
    function getMode(id)   { return parseInt(getModes()[id], 10) || 2; }
    function setMode(id, m){ var v = getModes(); v[id] = parseInt(m, 10) || 2; sSet('button_display_modes', v); }
    function getFocusFirst() { return sGet('buttons_focus_first_on_open', true) !== false; }
    function setFocusFirst(v){ sSet('buttons_focus_first_on_open', !!v); }

    // ========================================================================
    // CSS — анимация чистым CSS, никаких инлайновых opacity из JS
    // ========================================================================
    function addStyle() {
        if (document.getElementById('cbe-style')) return;
        $('head').append('<style id="cbe-style">' +
            '@keyframes cbe-fade-in { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }' +

            // РАБОЧАЯ схема (как в byLampa): opacity задаётся CSS + animation forwards.
            // Анимация стартует сама при вставке элемента — «замерзших» кнопок не бывает.
            '.full-start-new__buttons .full-start__button { opacity: 0; animation: cbe-fade-in 0.3s ease forwards; }' +

            // Пока идёт пересборка — скрываем ЧЕРЕЗ visibility (геометрия сохранена,
            // поэтому навигатор не теряет элементы и не ломается).
            '.full-start-new__buttons.buttons-loading .full-start__button { visibility: hidden !important; animation: none; }' +

            '.full-start__button.hidden { display: none !important; }' +
            '.button--color { cursor: pointer; }' +

            '@media (min-width: 586px) { .full-start-new__buttons { display: flex !important; flex-wrap: wrap !important; } .full-start__button { margin-bottom: 10px !important; } }' +
            '@media (max-width: 585px) { .full-start-new__buttons { display: flex !important; flex-wrap: wrap !important; } .full-start__button { margin-bottom: 10px !important; } }' +

            // режимы отображения текста
            '.full-start-new__buttons.icons-only .full-start__button:not(.button--color):not(.button-mode-2):not(.button-mode-3) span,' +
            '.full-start-new__buttons.icons-only .button--color:not(.button-mode-2):not(.button-mode-3) span { display: none !important; }' +
            '.full-start-new__buttons.always-text .full-start__button:not(.button-mode-1):not(.button-mode-2) span { display: block !important; }' +
            '.full-start-new__buttons .full-start__button.button-mode-1 span,' +
            '.full-start-new__buttons .full-start__button.button-mode-2 span { display: none !important; }' +
            '.full-start-new__buttons .full-start__button.button-mode-2.focus span,' +
            '.full-start-new__buttons .full-start__button.button-mode-2:hover span { display: inline !important; }' +
            '.full-start-new__buttons .full-start__button.button-mode-3 span { display: inline !important; }' +
            '.button--color.color--no-name { min-width: 3.5em; max-width: 3.5em; justify-content: center; }' +
            '.button--color.color--no-name > span { display: none; }' +

            // модалка редактора
            '.btns-plugin-open .modal .modal__content { max-width: 27.5em !important; width: 27.5em !important; top: 5% !important; margin-left: auto !important; margin-right: auto !important; left: 50% !important; transform: translateX(-50%) !important; position: relative !important; }' +
            '.btns-plugin-open .modal .modal__body { max-height: 78vh !important; overflow-y: auto !important; }' +
            '@media screen and (max-width: 520px) { .btns-plugin-open .modal .modal__content { width: 96vw !important; max-width: 96vw !important; left: 2vw !important; transform: none !important; margin-left: 0 !important; margin-right: 0 !important; } }' +
            '.menu-edit-list__item { display: flex; align-items: center; padding: .3em; border-radius: .3em; border: 3px solid transparent; }' +
            '.menu-edit-list__item:nth-child(even) { background: rgba(255,255,255,.1); }' +
            '.menu-edit-list__icon { width: 2.4em; height: 2.4em; margin-right: 1em; flex-shrink: 0; border-radius: 100%; display: flex; align-items: center; justify-content: center; }' +
            '.menu-edit-list__icon > svg { width: 1.4em !important; height: 1.4em !important; }' +
            '.menu-edit-list__title { font-size: 1.3em; font-weight: 300; line-height: 1.2; flex-grow: 1; }' +
            '.menu-edit-list__title-sub { opacity: .5; font-size: .85em; }' +
            '.menu-edit-list__move, .menu-edit-list__toggle, .menu-edit-list__rename, .menu-edit-list__display-mode, .menu-edit-list__delete, .menu-edit-list__edit-content { width: 2.4em; height: 2.4em; display: flex; align-items: center; justify-content: center; cursor: pointer; border: 3px solid transparent; }' +
            '.menu-edit-list__move svg, .menu-edit-list__toggle svg, .menu-edit-list__rename svg, .menu-edit-list__display-mode svg, .menu-edit-list__delete svg, .menu-edit-list__edit-content svg { width: 1.4em !important; height: 1.4em !important; }' +
            '.menu-edit-list__move.focus, .menu-edit-list__toggle.focus, .menu-edit-list__rename.focus, .menu-edit-list__delete.focus, .menu-edit-list__edit-content.focus { background: #fff; border-radius: .3em; color: #000; border-color: transparent; }' +
            '.menu-edit-list__display-mode.focus { background: #fff; border-radius: .3em; color: #000; border-color: transparent; }' +
            '.menu-edit-list__display-mode.focus rect { stroke: #000 !important; } .menu-edit-list__display-mode.focus text { fill: #000 !important; }' +
            '.menu-edit-list__item.item-hidden { opacity: .45; }' +
            '.menu-edit-split { margin: 1em; height: 0; border-top: 2px solid rgba(255,255,255,.1); }' +
            '.cbe-switch { background: rgba(100,100,255,.3); margin: 0 0 1em 0; border-radius: .3em; border: 3px solid transparent; }' +
            '.cbe-switch > div { text-align: center; padding: 1em; }' +
            '.cbe-switch.focus { border-color: rgba(255,255,255,.8); }' +
            '.cbe-reset { background: rgba(200,80,80,.6); margin: 1em 0 0 0; border-radius: .3em; border: 3px solid transparent; text-align: center; padding: 1em; }' +
            '.cbe-reset.focus { border-color: rgba(255,255,255,.8); }' +
        '</style>');
    }

    // ========================================================================
    // СТАБИЛЬНЫЙ ID КНОПКИ — пишем в DOM как data-button-id (схема byLampa)
    // ========================================================================
    function getButtonId($el) {
        if (!$el || !$el.length) return null;
        var id = $el.attr('data-button-id');
        if (id) return id;

        var cls = ($el.attr('class') || '').split(/\s+/);
        var base = null, i;

        for (i = 0; i < cls.length; i++) {
            var c = cls[i];
            if (c.indexOf('button--') === 0 &&
                c !== 'button--priority' && c !== 'button--edit-order' && c !== 'button--color') { base = c; break; }
        }
        if (!base) {
            for (i = 0; i < cls.length; i++) { if (cls[i].indexOf('view--') === 0) { base = cls[i]; break; } }
        }

        if (!base) {
            var d = $el.attr('data-id') || $el.attr('data-name') || $el.attr('data-subtitle');
            if (d) { id = 'data:' + d; $el.attr('data-button-id', id); return id; }
            var t = ($el.find('span').first().text() || $el.text() || '').trim();
            if (t) { id = 'text:' + t; $el.attr('data-button-id', id); return id; }
            try { id = 'html:' + Lampa.Utils.hash($el.clone().removeClass('focus').prop('outerHTML')); }
            catch (e) { id = 'html:' + Math.random().toString(36).slice(2, 9); }
            $el.attr('data-button-id', id);
            return id;
        }

        if (base === 'button--rating') { $el.attr('data-button-id', 'button--rating'); return 'button--rating'; }

        var sub = $el.attr('data-subtitle') || $el.attr('data-name') || '';
        if (sub) {
            id = base + '_' + Lampa.Utils.hash(sub);
        } else {
            var probe = $el.clone();
            probe.find('.focus').removeClass('focus');
            probe.find('svg').remove();
            probe.find('span').remove();
            id = base + '_' + Lampa.Utils.hash(probe.html());
        }
        $el.attr('data-button-id', id);
        return id;
    }

    // ========================================================================
    // КЭШ КНОПОК — для скрытых/отсутствующих в строке
    // ========================================================================
    var BTN_MAP = {};          // id -> $el (живой элемент, может быть вне DOM)
    var ORIGINALS = {};        // id -> html-клон (страховка)
    var allButtonsCache = [];  // порядок как в DOM

    function cacheButton($el) {
        var id = getButtonId($el);
        if (!id) return null;
        BTN_MAP[id] = $el;
        if (!ORIGINALS[id]) {
            try { ORIGINALS[id] = $el.clone(true, true).removeClass('focus'); } catch (e) { ORIGINALS[id] = $el.clone(); }
            try { sSet('cbe_original_icons', getOriginalIcons()); } catch (e) {}
        }
        return id;
    }
    function getOriginalIcons() { var v = sGet('cbe_original_icons', {}); return (v && typeof v === 'object') ? v : {}; }
    function findButton(id) {
        if (BTN_MAP[id] && BTN_MAP[id].length) return BTN_MAP[id];
        if (ORIGINALS[id] && ORIGINALS[id].length) return ORIGINALS[id];
        return null;
    }

    // ========================================================================
    // СБОР КНОПОК СТРОКИ — detach + map (чужие кнопки тоже, они выживают)
    // ========================================================================
    function collectButtons(container, doDetach) {
        var row = container.find('.full-start-new__buttons').first();
        var items = [];
        var seen = {};
        allButtonsCache = [];

        if (!row.length) return { items: items, map: BTN_MAP, row: $() };

        row.find('.full-start__button').each(function () {
            var $b = $(this);

            // служебные/чужие «неприкосновенные» — остаются в строке как есть
            if ($b.hasClass('button--play') || $b.hasClass('button--priority') ||
                $b.hasClass('hide') || $b.hasClass('button--folder')) return;

            if ($b.hasClass('button--edit-order')) { $b.remove(); return; }

            var id = getButtonId($b);
            if (!id) return;

            if (seen[id]) {
                var n = 1;
                while (seen[id + '_' + n]) n++;
                id = id + '_' + n;
                $b.attr('data-button-id', id);
            }
            seen[id] = 1;

            cacheButton($b);
            BTN_MAP[id] = doDetach ? $b.detach() : $b;
            items.push(id);
            allButtonsCache.push($b);
        });

        return { items: items, map: BTN_MAP, row: row };
    }

    // ========================================================================
    // СЛИЯНИЕ ПОРЯДКА: сохранённый порядок + новые кнопки в конце
    // ========================================================================
    function mergeOrder(saved, items) {
        var out = [];
        var set = {};
        var i;
        for (i = 0; i < saved.length; i++) set[saved[i]] = 1;
        for (i = 0; i < items.length; i++) if (set[items[i]]) { out.push(items[i]); set[items[i]] = 0; }
        for (i = 0; i < items.length; i++) if (set[items[i]] === 1) { out.push(items[i]); set[items[i]] = 0; }
        for (i = 0; i < saved.length; i++) if (set[saved[i]] === 1) { out.push(saved[i]); set[saved[i]] = 0; }
        return out;
    }

    // ========================================================================
    // ПРИМЕНЕНИЕ НАСТРОЕК
    // ========================================================================
    function applyHidden(map) {
        var hide = getHidden();
        for (var id in map) {
            if (!map.hasOwnProperty(id)) continue;
            var $b = map[id];
            if (!$b || !$b.length) continue;
            if ($b.hasClass('button--continue-watch') || $b.attr('data-type')) continue; // чужие не скрываем
            $b.toggleClass('hidden', hide.indexOf(id) !== -1);
        }
    }

    function applyTitles(container) {
        if (!container || !container.length) return;
        var titles = getTitles();
        container.find('.full-start__button').each(function () {
            var $b = $(this);
            var id = getButtonId($b);
            if (!id || !titles.hasOwnProperty(id)) return;
            var val = titles[id];
            var span = $b.find('span').first();
            if (val === '') {
                $b.addClass('button-empty');
                if (span.length) span.remove();
            } else {
                $b.removeClass('button-empty');
                if (span.length) span.text(val);
                else $b.find('svg').first().after('<span>' + val + '</span>');
            }
        });
    }

    function applyModes(container) {
        if (!container || !container.length) return;
        container.find('.full-start__button').each(function () {
            var $b = $(this);
            var id = getButtonId($b);
            var m = getMode(id);
            $b.removeClass('button-mode-1 button-mode-2 button-mode-3');
            $b.addClass('button-mode-' + m);
        });
    }

    function applyViewMode(container) {
        var row = container.find('.full-start-new__buttons').first();
        if (!row.length) return;
        var vm = getViewMode();
        row.removeClass('icons-only always-text');
        if (vm === 'icons') row.addClass('icons-only');
        if (vm === 'always') row.addClass('always-text');
    }

    // цветные лого (опциональная фича)
    function applyLogos(container) {
        if (!container || !container.length || !getLogos()) return;
        var icons = getOriginalIcons();
        container.find('.full-start__button.view--online').each(function () {
            var $b = $(this);
            if ($b.find('svg[data-cbe-logo]').length) return;
            var svg = $b.find('svg').first();
            if (!svg.length) return;
            svg.attr('data-cbe-logo', 'online')
               .attr('viewBox', '0 0 847 847')
               .html("<circle cx='423' cy='423' r='398' fill='#3498db'></circle><path d='M642 423 467 322 292 221v404l175-101z' fill='#fff' stroke='#fff' stroke-width='42.33' stroke-linejoin='round'></path>");
        });
        container.find('.full-start__button.view--torrent').each(function () {
            var $b = $(this);
            if ($b.find('svg[data-cbe-logo]').length) return;
            var svg = $b.find('svg').first();
            if (!svg.length) return;
            svg.attr('data-cbe-logo', 'torrent').attr('viewBox', '2 2 42 42')
               .html("<path fill='#4caf50' d='M23.5,44.1c11,0,20-9,20-20s-9-20-20-20s-20,9-20,20S12.5,44.1,23.5,44.1z'/><path fill='#fff' d='M43.3,27.1c-3.5-1.1-5.2-7.5-9.3-16.1l-7,1.1c1.6,4.9,8.8,16.9,0.7,18.9c-6.9,1.8-10.2-10.4-12.7-17l-8,2l10.2,27.1c2,0.7,4.1,1,6.3,1c1,0,1.9-0.1,2.9-0.2l-4.4-8.4c6.9,1.6,12.3-0.9,13-6.2c1.7,2.3,4.1,3.2,6.7,3.2C42.4,30.8,43,29,43.3,27.1z'/>");
        });
    }

    // ========================================================================
    // ФОКУС — ТОЛЬКО через Controller.collectionFocus(узел, строка)
    // ========================================================================
    function activeControllerName(fallback) {
        try {
            var en = Lampa.Controller.enabled ? Lampa.Controller.enabled() : null;
            if (en && en.name) return en.name;
        } catch (e) {}
        return fallback || 'content';
    }

    // Мы на экране карточки? Если нет — не трогаем ни контроллер, ни фокус.
    function onCardScreen() {
        var n = activeControllerName('');
        if (!n) return true;                 // переход между экранами — не блокируем
        return n.indexOf('full') !== -1 || n === 'content';
    }

    function currentFocusId(container) {
        if (!container || !container.length) return null;
        var $f = container.find('.full-start__button.focus').first();
        return $f.length ? getButtonId($f) : null;
    }

    // id -> фокус. Контейнер = СТРОКА кнопок (как в рабочем плагине!), узлы — сырые DOM.
    function focusButtonIn(container, id) {
        if (!id || !container || !container.length) return false;
        var row = container.find('.full-start-new__buttons').first();
        if (!row.length) return false;

        var $b = row.find('.full-start__button').filter(function () {
            return getButtonId($(this)) === id;
        }).first();

        if (!$b.length || $b.hasClass('hidden')) return false;

        try {
            Lampa.Controller.collectionFocus($b[0], row[0]);
            dlog('collectionFocus ok:', id);
            return true;
        } catch (e) { dlog('collectionFocus fail', e); }
        return false;
    }

    // Первая реально видимая кнопка строки
    function firstVisibleButton(container) {
        var row = container.find('.full-start-new__buttons').first();
        if (!row.length) return $();
        return row.children('.full-start__button').filter(function () {
            if ($(this).hasClass('hidden')) return false;
            var st = window.getComputedStyle(this);
            if (st.display === 'none' || st.visibility === 'hidden') return false;
            return this.getBoundingClientRect().width > 1;
        }).first();
    }

    function focusFirstIn(container) {
        var $b = firstVisibleButton(container);
        if (!$b.length) return false;
        var row = container.find('.full-start-new__buttons').first();
        try { Lampa.Controller.collectionFocus($b[0], row[0]); return true; } catch (e) {}
        return false;
    }

    // ========================================================================
    // ПЕРЕСОБОРКА СТРОКИ (главная функция — аналог _0x518f96)
    // ========================================================================
    var LAST_RENDER_TS = 0;

    function rebuild(container, opts) {
        opts = opts || {};
        if (!container || !container.length || !container[0]) return false;

        var row = container.find('.full-start-new__buttons').first();
        if (!row.length) return false;

        // Порядок: чужие кнопки тоже отделяем и возвращаем — обработчики живут
        var res = collectButtons(container, true);
        if (!res.row.length) return false;

        var savedFocusId = opts.focusId || null;

        var colors = getColors();
        var itemOrder = getItemOrder();
        var order = mergeOrder(getOrder(), res.items);
        var buttonsInColors = [];
        colors.forEach(function (c) { buttonsInColors = buttonsInColors.concat(c.buttons); });

        // --- собираем финальный список: цвета + кнопки ---
        var seq = [];                       // [{type:'color'|'button', id}]
        var used = {};

        if (itemOrder.length > 0) {
            itemOrder.forEach(function (it) {
                if (used[it.id]) return;
                if (it.type === 'color') {
                    var col = colors.filter(function (c) { return c.id === it.id; })[0];
                    if (col) { seq.push({ type: 'color', color: col }); used[it.id] = 1; }
                } else if (it.type === 'button') {
                    if (buttonsInColors.indexOf(it.id) === -1 && res.map[it.id]) {
                        seq.push({ type: 'button', id: it.id }); used[it.id] = 1;
                    }
                }
            });
        }

        // цвета, которых нет в itemOrder
        colors.forEach(function (c) {
            if (!used[c.id]) { seq.push({ type: 'color', color: c }); used[c.id] = 1; }
        });

        // кнопки: сначала по сохранённому порядку, потом новые (в конце — как у byLampa)
        order.forEach(function (id) {
            if (used[id]) return;
            if (buttonsInColors.indexOf(id) !== -1) { used[id] = 1; return; }
            if (res.map[id]) { seq.push({ type: 'button', id: id }); used[id] = 1; }
        });
        Object.keys(res.map).forEach(function (id) {
            if (used[id]) return;
            if (buttonsInColors.indexOf(id) !== -1) { used[id] = 1; return; }
            seq.push({ type: 'button', id: id }); used[id] = 1;
        });

        // --- вставляем (строка УЖЕ очищена от отделённых кнопок; play/priority остались) ---
        var hiddenList = getHidden();
        var inserted = [];

        seq.forEach(function (it) {
            if (it.type === 'color') {
                var $c = createColorButton(it.color, container);
                if ($c && $c.length) { res.row.append($c); inserted.push($c); }
            } else {
                var $b = res.map[it.id];
                if (!$b || !$b.length) return;
                if (hiddenList.indexOf(it.id.replace(/_\d+$/, '')) !== -1 ||
                    hiddenList.indexOf(it.id) !== -1) {
                    $b.addClass('hidden');
                    return;                       // скрытые НЕ вставляем
                }
                $b.removeClass('hidden');
                res.row.append($b);
                inserted.push($b);
            }
        });

        // --- настройки поверх ---
        applyHidden(res.map);
        applyTitles(container);
        applyModes(container);
        applyViewMode(container);
        applyLogos(container);

        saveOrder(order);

        // --- ОДИН toggle в конце пересборки (схема рабочего плагина) ---
        var name = activeControllerName('content');
        if (onCardScreen() && (name.indexOf('full') !== -1 || name === 'content')) {
            try { Lampa.Controller.toggle(name); } catch (e) { try { Lampa.Controller.toggle('content'); } catch (e2) {} }
        }

        // --- фокус: через 50 мс, строго collectionFocus ---
        setTimeout(function () {
            if (!document.contains(row[0])) return;

            if (opts.forceFirst && getFocusFirst()) {
                if (focusFirstIn(container)) return;
            }
            if (savedFocusId) {
                if (focusButtonIn(container, savedFocusId)) return;
            }
            // страховка: если фокуса в строке нет вовсе — ставим на первую
            if (!row.children('.full-start__button.focus').length) focusFirstIn(container);
        }, 50);

        dlog('rebuild done, кнопок:', inserted.length);
        return true;
    }

    // ========================================================================
    // ЦВЕТА (группы кнопок)
    // ========================================================================
    function createColorButton(color, container) {
        var firstBtn = color.buttons && color.buttons.length ? findButton(color.buttons[0]) : null;
        var icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>';
        if (firstBtn) {
            var s = firstBtn.find('svg').first();
            if (s.length) icon = s.prop('outerHTML');
        }
        var hasName = color.name && String(color.name).trim();
        var $b = $('<div class="full-start__button selector button--color' + (!hasName ? ' color--no-name' : '') +
            '" data-color-id="' + color.id + '">' + icon + (hasName ? '<span>' + color.name + '</span>' : '') + '</div>');

        $b.on('hover:enter', function () { openColorMenu(color, container); });
        return $b;
    }

    function openColorMenu(color, container) {
        var items = [];
        (color.buttons || []).forEach(function (id) {
            var $b = findButton(id);
            if (!$b) return;
            var t = getTitles()[id] || ($b.find('span').first().text() || '').trim() || id;
            var svg = $b.find('svg').first();
            var it = { title: String(t).replace(/<[^>]*>/g, ''), onSelect: function () { $b.trigger('hover:enter'); } };
            if (svg.length) { it.template = 'selectbox_icon'; it.icon = svg.prop('outerHTML'); }
            items.push(it);
        });
        items.push({ title: 'Редактировать состав', onSelect: function () { openColorEdit(color, container); } });
        items.push({ title: 'Переименовать', onSelect: function () { renameColor(color, container); } });
        items.push({ title: 'Удалить', onSelect: function () { deleteColor(color.id); Lampa.Noty.show('Цвет удалён'); rebuild(container, {}); } });

        Lampa.Select.show({
            title: color.name || 'Цвет',
            items: items,
            onBack: function () { Lampa.Controller.toggle(activeControllerName('content')); }
        });
    }

    function renameColor(color, container) {
        Lampa.Modal.close();
        setTimeout(function () {
            Lampa.Input.edit({
                title: 'Название цвета', value: color.name || '', free: true, nosave: true, nomic: true
            }, function (v) {
                if (v && v.trim()) {
                    var arr = getColors();
                    arr.forEach(function (c) { if (c.id === color.id) c.name = v.trim(); });
                    setColors(arr);
                }
                setTimeout(function () { rebuild(container, {}); }, 120);
            });
        }, 120);
    }

    function openColorEdit(color, container) {
        var list = $('<div class="menu-edit-list"></div>');
        var ids = (color.buttons || []).slice();

        ids.forEach(function (id) {
            var $b = findButton(id);
            if (!$b) return;
            var t = getTitles()[id] || ($b.find('span').first().text() || '').trim() || id;
            var svg = $b.find('svg').first();
            var item = $('<div class="menu-edit-list__item">' +
                '<div class="menu-edit-list__icon">' + (svg.length ? svg.prop('outerHTML') : '') + '</div>' +
                '<div class="menu-edit-list__title">' + String(t).replace(/<[^>]*>/g, '') + '</div>' +
                '<div class="menu-edit-list__move move-up selector"><svg viewBox="0 0 22 14" width="22" height="14" fill="none"><path d="M2 12L11 3L20 12" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg></div>' +
                '<div class="menu-edit-list__move move-down selector"><svg viewBox="0 0 22 14" width="22" height="14" fill="none"><path d="M2 2L11 11L20 2" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg></div>' +
                '<div class="menu-edit-list__delete selector"><svg viewBox="0 0 26 26" width="22" height="22" fill="none"><rect x="2" y="2" width="22" height="22" rx="3" stroke="currentColor" stroke-width="3"/><path d="M9.5 9.5L16.5 16.5M16.5 9.5L9.5 16.5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></div>' +
            '</div>');
            item.data('id', id);

            item.find('.move-up').on('hover:enter', function () { var p = item.prev(); if (p.length) { item.insertBefore(p); saveColorOrder(color, list); } });
            item.find('.move-down').on('hover:enter', function () { var n = item.next(); if (n.length) { item.insertAfter(n); saveColorOrder(color, list); } });
            item.find('.menu-edit-list__delete').on('hover:enter', function () {
                var arr = getColors();
                arr.forEach(function (c) {
                    if (c.id !== color.id) return;
                    c.buttons = c.buttons.filter(function (x) { return x !== id; });
                });
                setColors(arr);
                item.remove();
                saveColorOrder(color, list);
            });

            list.append(item);
        });

        Lampa.Modal.open({
            title: 'Состав: ' + (color.name || 'Цвет'),
            html: list,
            size: 'small',
            scroll_to_center: true,
            onBack: function () {
                Lampa.Modal.close();
                setTimeout(function () { rebuild(container, {}); }, 120);
            }
        });
    }

    function saveColorOrder(color, list) {
        var ids = [];
        list.find('.menu-edit-list__item').each(function () {
            var id = $(this).data('id'); if (id) ids.push(id);
        });
        color.buttons = ids;
        var arr = getColors();
        arr.forEach(function (c) { if (c.id === color.id) c.buttons = ids; });
        setColors(arr);
    }

    function deleteColor(colorId) {
        setColors(getColors().filter(function (c) { return c.id !== colorId; }));
        setItemOrder(getItemOrder().filter(function (it) { return !(it.type === 'color' && it.id === colorId); }));
    }

    // ========================================================================
    // РЕДАКТОР (модалка по долгому нажатию)
    // ========================================================================
    var CURRENT_CONTAINER = null;
    var SAVED_CONTROLLER = 'content';

    function displayName(id, $b, all) {
        var t = getTitles();
        if (t.hasOwnProperty(id)) return t[id] === '' ? '(без текста)' : t[id];
        var txt = ($b.find('span').first().text() || '').trim();
        if (txt) {
            var same = 0;
            (all || []).forEach(function (x) { if ((x.find('span').first().text() || '').trim() === txt) same++; });
            if (same > 1) {
                var sub = $b.attr('data-subtitle') || '';
                return sub ? txt + ' (' + String(sub).slice(0, 24) + ')' : txt;
            }
            return txt;
        }
        if (id === 'button--rating') return 'Оценить';
        var base = id.split('_')[0].replace('button--', '').replace('view--', '').replace(/-/g, ' ');
        return base.charAt(0).toUpperCase() + base.slice(1) || 'Кнопка';
    }

    function openEditor(container, pageName) {
        if (!container || !container.length || !container[0]) return;
        if (!container.find('.full-start-new__buttons').length) { Lampa.Noty.show('В карточке нет кнопок'); return; }

        CURRENT_CONTAINER = container;
        SAVED_CONTROLLER = pageName || activeControllerName('content');

        var res = collectButtons(container, false);
        var order = mergeOrder(getOrder(), res.items);
        var colors = getColors();
        var hiddenList = getHidden();
        var itemOrder = getItemOrder();

        var list = $('<div class="menu-edit-list"></div>');

        // --- переключатели ---
        function addSwitch(iconSvg, label, get, set, after) {
            var $s = $('<div class="menu-edit-list__item selector cbe-switch">' +
                '<div class="menu-edit-list__icon">' + iconSvg + '</div>' +
                '<div class="menu-edit-list__title">' + label + ': ' + (get() ? 'Да' : 'Нет') + '</div>' +
            '</div>');
            $s.on('hover:enter', function () {
                set(!get());
                $s.find('.menu-edit-list__title').text(label + ': ' + (get() ? 'Да' : 'Нет'));
                if (after) after();
            });
            list.append($s);
        }

        addSwitch(
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18M3 6h18M3 18h18"/></svg>',
            'Названия кнопок',
            function () { return getViewMode() !== 'icons'; },
            function (v) { setViewMode(v ? 'default' : 'icons'); },
            function () { applyViewMode(CURRENT_CONTAINER); }
        );

        addSwitch(
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18"/></svg>',
            'Цветные лого',
            getLogos,
            setLogos,
            function () { applyLogos(CURRENT_CONTAINER); }
        );

        addSwitch(
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v18M3 12h18"/></svg>',
            'Фокус на первой кнопке',
            getFocusFirst,
            setFocusFirst,
            function () { if (getFocusFirst()) focusFirstIn(CURRENT_CONTAINER); }
        );

        list.append('<div class="menu-edit-split"></div>');

        // --- строка элементов ---
        var seq = [];
        var used = {};
        if (itemOrder.length > 0) {
            itemOrder.forEach(function (it) {
                if (used[it.id]) return;
                if (it.type === 'color') {
                    var c = colors.filter(function (x) { return x.id === it.id; })[0];
                    if (c) { seq.push({ type: 'color', color: c }); used[it.id] = 1; }
                } else if (res.map[it.id]) { seq.push({ type: 'button', id: it.id }); used[it.id] = 1; }
            });
        }
        colors.forEach(function (c) { if (!used[c.id]) { seq.push({ type: 'color', color: c }); used[c.id] = 1; } });
        order.forEach(function (id) { if (!used[id] && res.map[id]) { seq.push({ type: 'button', id: id }); used[id] = 1; } });

        function saveSeq() {
            var arr = [];
            list.find('.menu-edit-list__item[data-kind]').each(function () {
                var $i = $(this);
                arr.push({ type: $i.attr('data-kind'), id: $i.attr('data-id') });
            });
            setItemOrder(arr);
            var btnIds = [];
            list.find('.menu-edit-list__item[data-kind="button"]').each(function () {
                btnIds.push($(this).attr('data-id'));
            });
            setOrder(btnIds);
        }

        seq.forEach(function (it) {
            if (it.type === 'color') {
                var c = it.color;
                var $item = $('<div class="menu-edit-list__item" data-kind="color" data-id="' + c.id + '">' +
                    '<div class="menu-edit-list__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg></div>' +
                    '<div class="menu-edit-list__title">' + (c.name || 'Цвет') + ' <span class="menu-edit-list__title-sub">(' + (c.buttons || []).length + ')</span></div>' +
                    '<div class="menu-edit-list__edit-content selector" title="Состав"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3" y2="6"/><line x1="3" y1="12" x2="3" y2="12"/><line x1="3" y1="18" x2="3" y2="18"/></svg></div>' +
                    '<div class="menu-edit-list__rename selector" title="Название"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M16.5 5.4l2.1 2.1M16.5 5.4L7.4 14.5V17.5h3l9.1-9.1z"/></svg></div>' +
                    '<div class="menu-edit-list__delete selector" title="Удалить"><svg viewBox="0 0 26 26" width="22" height="22" fill="none"><rect x="2" y="2" width="22" height="22" rx="3" stroke="currentColor" stroke-width="3"/><path d="M9.5 9.5L16.5 16.5M16.5 9.5L9.5 16.5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></div>' +
                    '<div class="menu-edit-list__move move-up selector"><svg viewBox="0 0 22 14" width="22" height="14" fill="none"><path d="M2 12L11 3L20 12" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg></div>' +
                    '<div class="menu-edit-list__move move-down selector"><svg viewBox="0 0 22 14" width="22" height="14" fill="none"><path d="M2 2L11 11L20 2" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg></div>' +
                '</div>');

                $item.find('.menu-edit-list__edit-content').on('hover:enter', function (e) { e.stopPropagation(); openColorEdit(c, CURRENT_CONTAINER); });
                $item.find('.menu-edit-list__rename').on('hover:enter', function (e) { e.stopPropagation(); renameColor(c, CURRENT_CONTAINER); });
                $item.find('.menu-edit-list__delete').on('hover:enter', function (e) {
                    e.stopPropagation(); deleteColor(c.id); $item.remove(); saveSeq();
                });

                list.append($item);

            } else {
                var id = it.id;
                var $b = res.map[id];
                if (!$b || !$b.length) return;
                var isHid = hiddenList.indexOf(id) !== -1;
                var mode = getMode(id);

                var svg = $b.find('svg').first();
                var $item = $('<div class="menu-edit-list__item' + (isHid ? ' item-hidden' : '') + '" data-kind="button" data-id="' + id + '">' +
                    '<div class="menu-edit-list__icon">' + (svg.length ? svg.prop('outerHTML') : '') + '</div>' +
                    '<div class="menu-edit-list__title">' + displayName(id, $b, allButtonsCache) + '</div>' +
                    '<div class="menu-edit-list__rename selector" title="Название"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M16.5 5.4l2.1 2.1M16.5 5.4L7.4 14.5V17.5h3l9.1-9.1z"/></svg></div>' +
                    '<div class="menu-edit-list__display-mode selector" title="Вид" data-mode="' + mode + '"><svg viewBox="0 0 26 26" width="22" height="22" fill="none"><rect x="2" y="2" width="22" height="22" rx="3" stroke="currentColor" stroke-width="3"/><text x="13" y="17.5" text-anchor="middle" fill="currentColor" font-size="12" font-weight="bold" class="mode-num">' + mode + '</text></svg></div>' +
                    '<div class="menu-edit-list__toggle selector" title="Показ"><svg viewBox="0 0 26 26" width="22" height="22" fill="none"><rect x="2" y="2" width="22" height="22" rx="3" stroke="currentColor" stroke-width="3"/><path d="M7.4 13L10.8 16.3L18.1 9" stroke="currentColor" stroke-width="3" class="dot" opacity="' + (isHid ? '0' : '1') + '" stroke-linecap="round"/></svg></div>' +
                    '<div class="menu-edit-list__move move-up selector"><svg viewBox="0 0 22 14" width="22" height="14" fill="none"><path d="M2 12L11 3L20 12" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg></div>' +
                    '<div class="menu-edit-list__move move-down selector"><svg viewBox="0 0 22 14" width="22" height="14" fill="none"><path d="M2 2L11 11L20 2" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg></div>' +
                '</div>');

                $item.find('.menu-edit-list__rename').on('hover:enter', function (e) {
                    e.stopPropagation();
                    var cur = getTitles().hasOwnProperty(id) ? getTitles()[id]
                            : (($b.find('span').first().text() || '').trim());
                    Lampa.Modal.close();
                    setTimeout(function () {
                        Lampa.Input.edit({
                            title: 'Название кнопки', value: cur === '(без текста)' ? '' : cur,
                            free: true, nosave: true, nomic: true,
                            placeholder: 'Пусто = убрать текст'
                        }, function (v) {
                            var t = getTitles(); t[id] = (v || '').trim(); setTitles(t);
                            setTimeout(function () { rebuild(CURRENT_CONTAINER, { focusId: id }); }, 120);
                        });
                    }, 120);
                });

                $item.find('.menu-edit-list__display-mode').on('hover:enter', function (e) {
                    e.stopPropagation();
                    var m = parseInt($(this).attr('data-mode'), 10) || 1;
                    m = m >= 3 ? 1 : m + 1;
                    $(this).attr('data-mode', m).find('.mode-num').text(m);
                    setMode(id, m);
                    applyModes(CURRENT_CONTAINER);
                });

                $item.find('.menu-edit-list__toggle').on('hover:enter', function (e) {
                    e.stopPropagation();
                    var h = getHidden();
                    var i = h.indexOf(id);
                    if (i !== -1) { h.splice(i, 1); $item.removeClass('item-hidden').find('.dot').attr('opacity', '1'); }
                    else { h.push(id); $item.addClass('item-hidden').find('.dot').attr('opacity', '0'); }
                    setHidden(h);
                });

                list.append($item);
            }
        });

        // перемещение (общий делегат)
        list.on('hover:enter', '.move-up', function (e) {
            e.stopPropagation();
            var $i = $(this).closest('.menu-edit-list__item');
            var p = $i.prev('.menu-edit-list__item[data-kind]');
            if (p.length) { $i.insertBefore(p); saveSeq(); }
        });
        list.on('hover:enter', '.move-down', function (e) {
            e.stopPropagation();
            var $i = $(this).closest('.menu-edit-list__item');
            var n = $i.next('.menu-edit-list__item[data-kind]');
            if (n.length) { $i.insertAfter(n); saveSeq(); }
        });

        // сброс
        var $reset = $('<div class="selector cbe-reset">Сбросить все изменения</div>');
        $reset.on('hover:enter', function () {
            setOrder([]); setHidden([]); setTitles({}); setColors([]);
            setItemOrder([]); setViewMode('default'); setLogos(false); sSet('button_display_modes', {});
            Lampa.Modal.close();
            $('body').removeClass('btns-plugin-open');
            Lampa.Noty.show('Настройки сброшены');
            setTimeout(function () { rebuild(CURRENT_CONTAINER, { forceFirst: false }); }, 150);
        });
        list.append($reset);

        $('body').addClass('btns-plugin-open');

        Lampa.Modal.open({
            title: 'Редактор кнопок',
            html: list,
            size: 'small',
            scroll_to_center: true,

            // ======== ЗАКРЫТИЕ: точная последовательность рабочего плагина ========
            onBack: function () {
                saveSeq();
                var focusId = currentFocusId(CURRENT_CONTAINER);
                Lampa.Modal.close();
                $('body').removeClass('btns-plugin-open');

                setTimeout(function () {
                    if (!CURRENT_CONTAINER || !CURRENT_CONTAINER[0] || !document.contains(CURRENT_CONTAINER[0])) return;

                    var row = CURRENT_CONTAINER.find('.full-start-new__buttons');
                    if (row.length) row.addClass('buttons-loading');

                    setTimeout(function () {
                        rebuild(CURRENT_CONTAINER, { focusId: focusId });

                        setTimeout(function () { row.removeClass('buttons-loading'); }, 100);

                        // СНАЧАЛА возвращаем контроллер (чтобы «Назад» работал как раньше),
                        // ПОТОМ через 50 мс ставим фокус — как в рабочем плагине.
                        setTimeout(function () {
                            try { Lampa.Controller.toggle(SAVED_CONTROLLER); }
                            catch (e) { try { Lampa.Controller.toggle('content'); } catch (e2) {} }

                            if (focusId) {
                                setTimeout(function () {
                                    focusButtonIn(CURRENT_CONTAINER, focusId);
                                }, 50);
                            }
                        }, 50);
                    }, 150);
                }, 100);
            }
        });
    }

    // ========================================================================
    // ДОЛГОЕ НАЖАТИЕ — прямой binding (как в рабочем плагине: off().on())
    // ========================================================================
    function bindLong(container) {
        if (!container || !container.length) return;
        try {
            container.find('.full-start__button').off('hover:long').on('hover:long', function () {
                openEditor(CURRENT_CONTAINER && document.contains(CURRENT_CONTAINER[0]) ? CURRENT_CONTAINER : container);
            });
        } catch (e) {}
    }

    // ========================================================================
    // РЕНДЕР КАРТОЧКИ — слушаем 'activity,full' + complite/archive (схема byLampa)
    // ========================================================================
    function onRender(e) {
        if (e.type !== 'complite' && e.type !== 'archive') return;

        var render = null;
        try {
            if (e.object && e.object.activity && typeof e.object.activity.render === 'function') render = e.object.activity.render();
        } catch (err) {}
        if (!render) { try { if (e.activity && typeof e.activity.render === 'function') render = e.activity.render(); } catch (err) {} }
        if (!render || !render.length) return;

        render = $(render);
        if (!render.find('.full-start-new__buttons').length) return;

        // защита от двойного срабатывания (мы слушаем и activity, и full)
        var now = Date.now();
        if (render.data('cbe-last') && now - render.data('cbe-last') < 250) return;
        render.data('cbe-last', now);

        CURRENT_CONTAINER = render;

        var row = render.find('.full-start-new__buttons');
        row.addClass('buttons-loading');

        // проходка 1: сразу
        setTimeout(function () {
            try {
                rebuild(render, { forceFirst: true });   // свежая карточка → фокус на первую кнопку
                bindLong(render);
            } catch (err) { dlog('pass1 error', err); }
        }, 100);

        // проходка 2: догоняем кнопки, вставленные онлайн-плагинами позже
        setTimeout(function () {
            try {
                rebuild(render, { quiet: true });
                bindLong(render);
            } catch (err) { dlog('pass2 error', err); }
            row.removeClass('buttons-loading');
            // страховка от «залипшего» loading
            setTimeout(function () { row.removeClass('buttons-loading'); }, 400);
        }, 400);
    }

    // ========================================================================
    // ИНИЦИАЛИЗАЦИЯ
    // ========================================================================
    function init() {
        addStyle();

        try { Lampa.Listener.follow('activity,full', onRender); } catch (e) {}
        try { Lampa.Listener.follow('full', onRender); } catch (e) {}
        try { Lampa.Listener.follow('activity', onRender); } catch (e) {}

        dlog('v' + VERSION + ' готов');
    }

    // экспорт / диагностика
    window.cardButtonsEditor = {
        version: VERSION,
        open: function () {
            var c = CURRENT_CONTAINER && document.contains(CURRENT_CONTAINER[0]) ? CURRENT_CONTAINER : null;
            if (!c) {
                var row = $('.full-start-new__buttons').first();
                if (row.length) c = row.parent();
            }
            if (c && c.length) openEditor(c);
            else Lampa.Noty.show('Откройте карточку контента');
        },
        focusFirst: function () {
            var c = CURRENT_CONTAINER; if (!c) return 'нет карточки';
            return focusFirstIn(c) ? 'готово' : 'не вышло';
        },
        rebuild: function () { if (CURRENT_CONTAINER) { rebuild(CURRENT_CONTAINER, {}); return 'готово'; } return 'нет карточки'; },
        set debug(v) { DEBUG = !!v; console.log('[BtnsEditor] debug =', DEBUG); },
        get debug() { return DEBUG; },
        info: function () {
            var c = CURRENT_CONTAINER;
            var row = c && c.length ? c.find('.full-start-new__buttons').first() : $();
            return {
                version: VERSION,
                row_found: !!row.length,
                buttons: row.length ? row.find('.full-start__button').length : 0,
                foreign: row.length ? row.find('.full-start__button').filter(function () {
                    return $(this).hasClass('button--continue-watch') || $(this).attr('data-type');
                }).length : 0,
                controller: activeControllerName(''),
                focus: (function () {
                    var f = document.querySelector('.full-start__button.focus');
                    if (!f) return 'none';
                    var r = f.getBoundingClientRect();
                    return (r.width > 1 ? 'visible' : 'zero-rect') + ' ' + (getButtonId($(f)) || '');
                })()
            };
        }
    };

    // ждём готовности Lampa (файл может загрузиться раньше ядра)
    (function boot() {
        if (typeof Lampa !== 'undefined' && typeof $ !== 'undefined') { init(); return; }
        var n = 0;
        var t = setInterval(function () {
            n++;
            if (typeof Lampa !== 'undefined' && typeof $ !== 'undefined') { clearInterval(t); init(); }
            else if (n > 60) { clearInterval(t); console.warn('[BtnsEditor] Lampa не найдена'); }
        }, 500);
    })();

})();
