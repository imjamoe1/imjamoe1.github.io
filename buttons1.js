(function () {
    'use strict';

    // Защита от двойной загрузки + проверка окружения
    if (window.cardButtonsEditorFixed) return;
    window.cardButtonsEditorFixed = true;
    if (typeof Lampa === 'undefined' || typeof $ === 'undefined') {
        console.warn('[BtnsEditor] Lampa пока не найдена — подождём её (init отложен).');
    }

    var EXCLUDED_CLASSES = ['button--edit-order', 'button--color', 'button--play', 'button--continue-watch', 'continue--online', 'continue--torrent'];

    var DEFAULT_GROUPS = [
        { name: 'online', patterns: ['online', 'lampac', 'modss', 'showy'], label: 'Онлайн' },
        { name: 'torrent', patterns: ['torrent'], label: 'Торренты' },
        { name: 'trailer', patterns: ['trailer', 'rutube'], label: 'Трейлеры' },
        { name: 'rating', patterns: ['rating'], label: 'Оценить' },
        { name: 'favorite', patterns: ['favorite'], label: 'Избранное' },
        { name: 'subscribe', patterns: ['subscribe'], label: 'Подписка' },
        { name: 'book', patterns: ['book'], label: 'Закладки' },
        { name: 'reaction', patterns: ['reaction'], label: 'Реакции' },
        { name: 'other', patterns: [], label: 'Другие' }
    ];

    var MODES = {
        default: 'Стандартный',
        icons: 'Только иконки',
        always: 'С текстом'
    };

    var FOCUS_WATCHDOG_MS = 600;   // период проверки фокуса
    var FOCUS_DEAD_CONFIRM = 2;    // сколько проверок подряд элемент должен быть «мёртвым»

    var currentButtons = [];
    var allButtonsCache = [];
    var allButtonsOriginal = [];
    var currentContainer = null;
    var currentFocusedButtonId = null;
    var currentPageName = null;
    var lastCardContainer = null;   // последний обработанный контейнер карточки

    // ========== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ==========
    function findButton(btnId) {
        var btn = allButtonsOriginal.find(function (b) { return getButtonId(b) === btnId; });
        if (!btn) {
            btn = allButtonsCache.find(function (b) { return getButtonId(b) === btnId; });
        }
        return btn;
    }

    function getButtonsInColors() {
        var colors = getColors();
        var buttonsInColors = [];
        colors.forEach(function (color) {
            buttonsInColors = buttonsInColors.concat(color.buttons);
        });
        return buttonsInColors;
    }

    function mergeOriginalButtons(buttons) {
        var result = buttons.slice();
        var existingIds = [];
        result.forEach(function (btn) {
            existingIds.push(getButtonId(btn));
        });
        allButtonsOriginal.forEach(function (originalBtn) {
            var id = getButtonId(originalBtn);
            if (existingIds.indexOf(id) === -1) {
                result.push(originalBtn.clone(true, true));
                existingIds.push(id);
            }
        });
        return result;
    }

    // ========== ФИКС: ЧУЖИЕ КНОПКИ (НОВОЕ) ==========
    /* Продолжить просмотр (continue--online / continue--torrent), кнопка Play
       и любые кнопки других плагинов живут в той же строке .full-start-new__buttons.
       Они НЕ подчиняются редактору: их нельзя detach, скрывать, переименовывать.
       Раньше .children().detach() забирал их вместе с нашими — и «Продолжить
       просмотр» пропадала до перерисовки карточки. */

    // Принадлежит ли кнопка редактору (только её мы переставляем/скрываем)
    function isManagedButton($el) {
        if (!$el || !$el.length) return false;
        if (!$el.hasClass('full-start__button')) return false;      // посторонний markup — не наш
        if ($el.hasClass('button--edit-order')) return false;       // своя служебная — удаляется
        return !isExcluded($el);                                    // continue / play / чужие — не наш
    }

    // Убираем из строки ТОЛЬКО управляемые кнопки, всё чужое остаётся на своих местах
    function detachManagedButtons(container) {
        var target = rowsOf(container);
        if (!target.length) return 0;

        var count = 0;
        target.each(function () {
            $(this).children().each(function () {
                var $el = $(this);
                if ($el.hasClass('button--edit-order')) { $el.remove(); return; }
                if (isManagedButton($el)) { $el.detach(); count++; }
            });
        });
        return count;
    }

    /* После пересборки наши кнопки попадают в конец строки, а чужие (которые мы
       не отсоединяли) оказываются ПЕРЕД ними. Возвращаем чужие в конец — так их
       ставит сам плагин «Продолжить просмотр» (element.append).
       Кнопку Play не трогаем: она должна оставаться первой. */
    function moveForeignToEnd(container) {
        var target = rowsOf(container);
        if (!target.length) return;

        target.each(function () {
            var $row = $(this);
            var foreign = [];
            $row.children().each(function () {
                var $el = $(this);
                if (isManagedButton($el)) return;
                if ($el.hasClass('button--edit-order')) return;
                if ($el.hasClass('button--play')) return;
                foreign.push($el);
            });
            foreign.forEach(function ($el) {
                $row.append($el);   // перенос того же элемента — дублей не создаёт
            });
        });
    }

    // ========== ФИКС ФОКУСА: СЛУЖЕБНЫЕ ФУНКЦИИ (НОВОЕ) ==========
    function rowsOf(container) {
        return container && container.length ? container.find('.full-start-new__buttons') : $('.full-start-new__buttons');
    }

    /*
     * v2.3.0: фокус ставим ТОЛЬКО через Lampa.Controller.collectionFocus().
     * Ручное снятие/добавление класса .focus и прямые вызовы Navigator.focus
     * рассинхронизируют внутренний Navigator.active и видимую подсветку:
     * фокус «появляется в конце и исчезает», а Back перестаёт выходить
     * из карточки (активный контроллер уже не совпадает с видимым фокусом).
     * collectionSet() в Lampa СБРАСЫВАЕТ фокус — поэтому после каждого
     * Controller.toggle() делаем collectionFocus() в том же тике, один раз.
     */
    var LONG_PRESS_ACTIVE = false;   // идёт долгое нажатие — не трогаем фокус и контроллер

    // Активен ли сейчас контроллер карточки (а не главный экран / онлайн-плагин)?
    function cardControllerName() {
        try {
            var en = Lampa.Controller.enabled ? Lampa.Controller.enabled() : null;
            return en && en.name ? en.name : '';
        } catch (e) { return ''; }
    }

    function isCardControllerActive() {
        var name = cardControllerName();
        if (!name) return true;   // контроллер ещё не поднялся (переход) — не блокируем
        return name.indexOf('full') !== -1;
    }

    // Фокус в пределах ЛЮБОГО активного экрана (для watchdog: постеры истории и т.п.).
    // Не уводит фокус между экранами — цель всегда рядом с текущим фокусом.
    function setAnyFocus($el, $container) {
        if (!$el || !$el.length) return false;
        var el = $el[0];
        if (!el || !document.contains(el)) return false;
        if (overlayOpen() || LONG_PRESS_ACTIVE) return false;

        try {
            if (Lampa.Controller && typeof Lampa.Controller.collectionFocus === 'function') {
                var cont = ($container && $container.length) ? $container : $el.parent();
                Lampa.Controller.collectionFocus($el, cont);
                return true;
            }
        } catch (e) { dlog('[BtnsEditor] collectionFocus failed', e); }

        // Fallback для старых сборок без collectionFocus
        try {
            var olds = document.querySelectorAll('.selector.focus');
            for (var i = 0; i < olds.length; i++) {
                if (olds[i] !== el) olds[i].classList.remove('focus');
            }
            el.classList.add('focus');
            $el.trigger('hover:focus');
            return true;
        } catch (e2) {}
        return false;
    }

    // Фокус строго внутри карточки. Если карточка не активна (открыт онлайн-плагин,
    // главный экран и т.п.) — НЕ ТРОГАЕМ фокус, иначе ломается кнопка Назад.
    function setFocusSafe($el, $container) {
        if (!isCardControllerActive()) return false;
        return setAnyFocus($el, $container);
    }

    /* Кнопка не имеет права остаться невидимой: если анимация не отыграла
       (карточка была display:none) — проявляем принудительно. */
    function forceVisible(container) {
        rowsOf(container).find('.full-start__button').each(function () {
            var el = this;
            if (!isManagedButton($(el))) return;      // ФИКС: чужие кнопки не трогаем
            if (el.classList.contains('hidden')) return;
            var st = window.getComputedStyle(el);
            if (parseFloat(st.opacity) < 0.95 && (st.animationName === 'none' || st.animationPlayState === 'paused')) {
                el.style.animation = 'none';
                el.style.opacity = '1';
            }
        });
    }

    /* Фокус не имеет права жить на скрытой кнопке (причина «вправо не идёт»).
       v2.3.0: уводим фокус ТОЛЬКО через контроллер. Просто снять класс .focus
       нельзя — Navigator.active останется на скрытой кнопке и стрелки умрут,
       а watchdog потеряет элемент из виду (ищет именно .selector.focus). */
    function removeFocusFromHidden(container) {
        rowsOf(container).each(function () {
            var $row = $(this);
            var $dead = $row.find('.full-start__button.hidden.focus');
            if (!$dead.length) return;
            var $first = $row.find('.full-start__button').not('.hidden').filter(function () {
                return this.getBoundingClientRect().width > 1;
            }).first();
            if ($first.length) setFocusSafe($first, $row);
            // Если увести не вышло (карточка не активна / модалка) — класс
            // специально НЕ снимаем: watchdog и следующий toggle доведут дело.
        });
    }

    /* Перезапуск контроллера карточки, только если он сейчас активен. */
    var LAST_CONTROLLER_TOGGLE = 0;
    function toggleAllowed(minGap) {
        var now = Date.now();
        // ФИКС: каждый Controller.toggle('full_start') заново делает collectionSet +
        // collectionFocus и ОБРЫВАЕТ таймер долгого нажатия Lampa.
        // Если дёргать часто — hover:long перестает доходить до обработчиков,
        // и модалка редактора «не открывается по зажатию».
        if (LONG_PRESS_ACTIVE || overlayOpen()) return false;
        if (now - LAST_CONTROLLER_TOGGLE < (minGap || 2500)) return false;
        LAST_CONTROLLER_TOGGLE = now;
        return true;
    }

    function restoreCardController(force) {
        // v2.3.0: критический toggle после пересборки (фокус потерян) — без тротла,
        // иначе фокус не восстанавливается вообще. Фоновые вызовы — с тротлом.
        if (!force && !toggleAllowed(2500)) return false;
        if (LONG_PRESS_ACTIVE || overlayOpen()) return false;
        try {
            var enabled = Lampa.Controller.enabled ? Lampa.Controller.enabled() : null;
            var cur = enabled && enabled.name ? enabled.name : '';
            if (cur && cur.indexOf('full') === -1) return false;
            try { Lampa.Controller.toggle('full_start'); return true; } catch (e) {}
            if (cur) { try { Lampa.Controller.toggle(cur); return true; } catch (e) {} }
        } catch (e) {}
        return false;
    }

    /* Последний шанс: перезапустить ТЕКУЩИЙ контроллер (для постеров в истории и т.п.) */
    function resyncCurrentController() {
        if (!toggleAllowed(5000)) return false;
        try {
            var enabled = Lampa.Controller.enabled ? Lampa.Controller.enabled() : null;
            if (!enabled || !enabled.name) return false;
            try { Lampa.Controller.toggle(enabled.name); return true; } catch (e) {}
        } catch (e) {}
        return false;
    }

    /* Есть ли поверх интерфейса модалка/клавиатура/плеер — тогда не мешаем фокусу.
       ВАЖНО: элементы вроде .modal / .loading могут постоянно сидеть в DOM скрытыми,
       поэтому проверяем реальную видимость, а не наличие в разметке. */
    function visibleOverlay(sel) {
        var els = document.querySelectorAll(sel);
        for (var i = 0; i < els.length; i++) {
            var el = els[i];
            var st = window.getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden') continue;
            if (parseFloat(st.opacity) < 0.05) continue;
            var r = el.getBoundingClientRect();
            if (r.width > 2 && r.height > 2) return true;
        }
        return false;
    }

    function overlayOpen() {
        if (document.body.classList.contains('btns-plugin-open')) return true;
        return visibleOverlay('.modal, .selectbox, .keyboard-box, .keyboard, .player, .video-player, .player__video, .loading');
    }

    /* Ближайший живой .selector вокруг мёртвого (обход вверх по дереву). */
    function findVisibleNeighbour(dead) {
        var scope = dead.parentElement;
        while (scope && scope !== document.body) {
            if (scope.querySelectorAll('.selector').length > 300) return null;
            var cand = Array.prototype.filter.call(scope.querySelectorAll('.selector'), function (el) {
                if (el === dead || el.classList.contains('focus')) return false;
                var st = window.getComputedStyle(el);
                if (st.display === 'none' || st.visibility === 'hidden') return false;
                if (parseFloat(st.opacity) < 0.9) return false;
                return el.getBoundingClientRect().width > 1;
            });
            if (cand.length) return cand[0];
            scope = scope.parentElement;
        }
        return null;
    }

    /*
     * Watchdog — тот самый фикс «фокус есть, но его не видно».
     * Работает и на карточке, и на постерах в истории, и в любом разделе.
     */
    function startFocusWatchdog() {
        if (window.__btnsFocusWatchdog) return;
        var streak = 0;

        window.__btnsFocusWatchdog = setInterval(function () {
            try {
                if (LONG_PRESS_ACTIVE) return;            // идёт зажатиe — не мешаем
                if (overlayOpen()) { streak = 0; return; }
                if (!cardControllerName()) { streak = 0; return; }  // переход между экранами

                var focused = document.querySelector('.selector.focus');
                if (!focused || !document.contains(focused)) { streak = 0; return; }

                var st = window.getComputedStyle(focused);
                var rect = focused.getBoundingClientRect();

                var dead = st.display === 'none' ||
                           st.visibility === 'hidden' ||
                           rect.width < 2 || rect.height < 2 ||
                           (parseFloat(st.opacity) < 0.15 && (st.animationName === 'none' || st.animationPlayState === 'paused'));

                if (!dead) { streak = 0; return; }

                streak++;
                if (streak < FOCUS_DEAD_CONFIRM) return;   // не мешаем переходам между экранами
                streak = 0;

                // 1) элемент на месте, но прозрачный — просто проявляем
                if (st.display !== 'none' && rect.width > 2 && parseFloat(st.opacity) < 0.15) {
                    focused.style.animation = 'none';
                    focused.style.opacity = '1';
                    return;
                }

                // 2) строка кнопок карточки — переносим фокус на первую живую кнопку
                var row = focused.closest ? focused.closest('.full-start-new__buttons') : null;
                if (row) {
                    var cands = Array.prototype.filter.call(row.querySelectorAll('.full-start__button'), function (b) {
                        return !b.classList.contains('hidden') && b.getBoundingClientRect().width > 1;
                    });
                    if (cands.length) { setFocusSafe($(cands[0]), $(row)); return; }
                }

                // 3) общий фолбэк — ближайший живой .selector (постеры, списки, меню).
                // setAnyFocus: остаёмся в пределах активного экрана, между экранами не прыгаем.
                var near = findVisibleNeighbour(focused);
                if (near) { setAnyFocus($(near), $(near.parentElement)); return; }

                // 4) совсем ничего — перезапускаем текущий контроллер
                resyncCurrentController();
            } catch (err) {}
        }, FOCUS_WATCHDOG_MS);
    }

    /* Приводим строку кнопок в порядок (в т.ч. кнопки, вставленные чужими плагинами). */
    function normalizeButtonsRow(container) {
        var $rows = rowsOf(container);
        if (!$rows.length) return;

        var observer = window.__btnsRowObserver;
        if (observer) observer.__silent = true;

        $rows.each(function () {
            var $row = $(this);
            if (!document.contains(this)) return;

            var list = [];
            $row.find('.full-start__button').each(function () {
                var $b = $(this);
                if (!isManagedButton($b)) return;     // ФИКС: continue-watch и чужие кнопки не трогаем
                if (!$b.attr('data-stable-id')) getButtonId($b);
                if (hasButtonDisplayMode(getButtonId($b))) applyButtonDisplayModes([$b]);
                list.push($b);
            });

            applyHiddenButtons(list);
            forceVisible($row);
            removeFocusFromHidden($row);
        });

        // ФИКС: навешиваем долгое нажатие ПРЯМО на каждую кнопку (включая чужие,
        // добавленные после нас). Кнопка «Порядок» больше не вставляется — зажатия хватает.
        bindLongDirect(container);
        removeOrderButtons(container);

        if (observer) {
            setTimeout(function () { observer.__silent = false; }, 50);
        }
    }

    /* Онлайн-плагины вставляют свои кнопки после нашего reorder — следим за строкой. */
    function setupButtonsObserver(container) {
        if (window.__btnsRowObserver) window.__btnsRowObserver.disconnect();

        var row = rowsOf(container)[0];
        if (!row) return;

        var timer = null;
        var obs = new MutationObserver(function () {
            if (obs.__silent) return;
            clearTimeout(timer);
            timer = setTimeout(function () {
                if (!document.contains(row)) { obs.disconnect(); return; }
                normalizeButtonsRow(lastCardContainer || container);
            }, 150);
        });

        obs.__silent = false;
        obs.observe(row, { childList: true });
        window.__btnsRowObserver = obs;
    }

    // ========== ХРАНЕНИЕ ДАННЫХ ==========
    function getCustomOrder() {
        return Lampa.Storage.get('button_custom_order', []) || [];
    }
    function setCustomOrder(order) {
        Lampa.Storage.set('button_custom_order', order || []);
    }
    function getItemOrder() {
        return Lampa.Storage.get('button_item_order', []) || [];
    }
    function setItemOrder(order) {
        Lampa.Storage.set('button_item_order', order || []);
    }
    function getHiddenButtons() {
        return Lampa.Storage.get('button_hidden', []) || [];
    }
    function setHiddenButtons(hidden) {
        Lampa.Storage.set('button_hidden', hidden || []);
    }
    function getColors() {
        return Lampa.Storage.get('button_colors', []) || [];
    }
    function setColors(colors) {
        Lampa.Storage.set('button_colors', colors || []);
    }
    function getViewMode() {
        return Lampa.Storage.get('buttons_viewmode', 'default');
    }
    function setViewMode(mode) {
        Lampa.Storage.set('buttons_viewmode', mode);
    }
    function getRenamedButtons() {
        var renamed = Lampa.Storage.get('button_renamed', {});
        if (typeof renamed !== 'object' || renamed === null) {
            renamed = {};
        }
        return renamed;
    }
    function setRenamedButtons(renamed) {
        if (typeof renamed === 'object' && renamed !== null) {
            Lampa.Storage.set('button_renamed', renamed);
        } else {
            Lampa.Storage.set('button_renamed', {});
        }
    }
    function getColoredLogos() {
        return Lampa.Storage.get('buttons_colored_logos', false);
    }
    function setColoredLogos(enabled) {
        Lampa.Storage.set('buttons_colored_logos', enabled);
        applyColoredIcons();
    }

    // ========== ФУНКЦИИ ДЛЯ РЕЖИМОВ ОТОБРАЖЕНИЯ КНОПОК ==========
    function getButtonDisplayModes() {
        return Lampa.Storage.get('button_display_modes', {});
    }
    function setButtonDisplayModes(modes) {
        Lampa.Storage.set('button_display_modes', modes || {});
    }
    function hasButtonDisplayMode(btnId) {
        var modes = getButtonDisplayModes();
        return !!modes && Object.prototype.hasOwnProperty.call(modes, btnId);
    }
    function getButtonDisplayMode(btnId) {
        var modes = getButtonDisplayModes();
        return parseInt(modes[btnId], 10) || 2;
    }
    function setButtonDisplayMode(btnId, mode) {
        var modes = getButtonDisplayModes();
        modes[btnId] = parseInt(mode, 10) || 2;
        setButtonDisplayModes(modes);
    }
    function applyButtonDisplayModes(buttons) {
        buttons.forEach(function (btn) {
            var id = getButtonId(btn);
            var mode = getButtonDisplayMode(id);
            btn.removeClass('button-mode-1 button-mode-2 button-mode-3');
            btn.addClass('button-mode-' + mode);
            btn.find('span').css('display', '');
        });
    }

    // ========== ФУНКЦИИ ДЛЯ ЦВЕТНЫХ ИКОНОК ==========
    function applyColoredIcons() {
        if (!currentContainer) return;

        var coloredLogos = getColoredLogos();

        if (coloredLogos) {
            replaceIcons();
            setupIconObserver();
        } else {
            restoreOriginalIcons();
            if (window.iconObserver) {
                window.iconObserver.disconnect();
                window.iconObserver = null;
            }
        }
    }
    function replaceIcons() {
        if (!currentContainer) return;

        currentContainer.find('.full-start__button.view--online svg').each(function () {
            var svg = $(this);
            if (!svg.attr('data-replaced')) {
                var newSvg = `
                    <svg viewBox='0 0 847 847' xml:space='preserve' xmlns='http://www.w3.org/2000/svg' shape-rendering='geometricPrecision' text-rendering='geometricPrecision' image-rendering='optimizeQuality' fill-rule='evenodd' clip-rule='evenodd'><circle cx='423' cy='423' r='398' fill='#3498db' class='fill-1fc255'></circle><path d='M642 423 467 322 292 221v404l175-101z' fill='#fff7f7' stroke='#fff7f7' stroke-width='42.33' stroke-linejoin='round' class='fill-fff7f7 stroke-fff7f7'></path></svg>
                `;
                svg.replaceWith(newSvg);
            }
        });
        currentContainer.find('.full-start__button.view--torrent svg').each(function () {
            var svg = $(this);
            if (!svg.attr('data-replaced')) {
                var newSvg = `
                    <svg xmlns='http://www.w3.org/2000/svg' viewBox='2 2 42 42' width='48' height='48' data-replaced='true'>
                        <path fill='#4caf50' fill-rule='evenodd' d='M23.501,44.125c11.016,0,20-8.984,20-20 c0-11.015-8.984-20-20-20c-11.016,0-20,8.985-20,20C3.501,35.141,12.485,44.125,23.501,44.125z' clip-rule='evenodd'/>
                        <path fill='#fff' fill-rule='evenodd' d='M43.252,27.114C39.718,25.992,38.055,19.625,34,11l-7,1.077 c1.615,4.905,8.781,16.872,0.728,18.853C20.825,32.722,17.573,20.519,15,14l-8,2l10.178,27.081c1.991,0.67,4.112,1.044,6.323,1.044 c0.982,0,1.941-0.094,2.885-0.232l-4.443-8.376c6.868,1.552,12.308-0.869,12.962-6.203c1.727,2.29,4.089,3.183,6.734,3.172 C42.419,30.807,42.965,29.006,43.252,27.114z' clip-rule='evenodd'/>
                    </svg>
                `;
                svg.replaceWith(newSvg);
            }
        });
        currentContainer.find('.full-start__button.view--trailer svg').each(function () {
            var svg = $(this);
            if (!svg.attr('data-replaced')) {
                var newSvg = `
                    <svg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'><g><path d='m31.77 234.14c-3.12-3.22-2.66-128.58 0-132 1.83-2.34 186.58-2.34 190.26 0 3.4 2.16 2.48 129.93 0 132-5.5 4.55-186.38 4-190.26 0z' fill='#191919'/><path d='m130.77 245.35h-4.49c-24.1 0-46.88-.35-64.17-.88-32.45-1-33.59-2.18-36.09-4.75s-4.54-4.72-4.42-71.52c0-16.69.25-32.56.61-44.68.69-23 1.49-24 3.26-26.29 2.61-3.34 6.09-3.48 14.52-3.83 5.12-.21 12.4-.4 21.63-.55 17.1-.28 40-.44 64.59-.44s47.61.16 64.93.44c32 .52 32.85 1.08 35.18 2.56 4 2.53 4.44 6.86 4.95 14.94 1 16.3 1.11 49.25.87 72.51-.56 53.77-1.68 54.7-5 57.45-2.44 2-4.06 3.36-36.37 4.32-16.06.46-37.23.72-60 .72zm-92.05-18c26.43 2.62 150.17 2.66 176.21.07 1.41-20.23 2-97 .31-118-27.17-1.42-148.84-1.42-176.47 0-1.58 21.46-1.62 98-.05 117.93z' fill='#191919'/></g><g><path d='m31.77 234.14c-3.12-3.22-2.66-128.58 0-132 1.83-2.34 186.58-2.34 190.26 0 3.4 2.16 2.48 129.93 0 132-5.5 4.55-186.38 4-190.26 0z' fill='#e83a2a'/></g><path d='m223.21 123.51c.74-1.1.94-31.2-1-32-5.6-2.46-186.21-2.29-190.8.49-1.74 1-1.88 30.31-1.1 31.55s192.16 1.06 192.9-.04z' fill='#191919'/><path d='m120.37 132.4c-28.37 0-57.78-.1-75.37-.4-4.73-.07-8.4-.15-10.92-.23-4.74-.16-8.17-.27-10.53-4-1.15-1.83-1.85-2.94-1.65-18 .08-6.37.37-14.77 1.29-18.61a9.26 9.26 0 0 1 4.13-6.05c2.23-1.34 3.46-2.08 34.93-2.73 17-.35 39.77-.57 64.21-.62 24.07 0 46.95.08 64.39.36 31.12.49 32.73 1.19 34.58 2a8.75 8.75 0 0 1 4.92 5.88c.32 1.1 1.31 4.43 1.39 19.28.08 15.72-.65 16.83-1.88 18.66-2.42 3.61-5.14 3.68-12.43 3.86-3.69.09-9 .18-15.88.25-12.8.14-30.33.24-50.71.3-9.57.04-19.94.05-30.47.05zm-82.52-16.48c29.32.63 148.34.59 177.85-.05.09-5.19 0-12.37-.26-17.08-27.44-1.5-150.44-1.22-177.2.41-.3 4.63-.43 11.64-.39 16.72z' fill='#191919'/><path d='m223.21 123.51c.74-1.1.94-31.2-1-32-5.6-2.46-186.21-2.29-190.8.49-1.74 1-1.88 30.31-1.1 31.55s192.16 1.06 192.9-.04z' fill='#fff'/><path d='m28.25 125.61s38.89-36.44 38.35-37.61c-.79-1.66-38-1.52-38.84-.43s-6.56 40.6.49 38.04z' fill='#191919'/><path d='m221.34 51.57c.57-1.2-3.72-29.95-5.73-30.48-5.92-1.58-184.88 24.52-189.04 27.91-1.57 1.32 2.6 30.29 3.56 31.4s190.65-27.63 191.21-28.83z' fill='#191919'/><path d='m30.56 88.4a7.85 7.85 0 0 1 -6.51-2.79c-1.4-1.61-2.25-2.61-4.28-17.56-.86-6.31-1.81-14.67-1.47-18.6a9.26 9.26 0 0 1 3.19-6.6c2-1.66 3.13-2.57 34.23-7.75 16.74-2.79 39.31-6.28 63.55-9.84 23.84-3.5 46.52-6.66 63.87-8.9 30.9-4 32.58-3.53 34.53-3a8.81 8.81 0 0 1 5.78 5.13c1.29 2.78 2.71 8.93 4.22 18.28 2.42 15 1.85 16.23.9 18.23-1.86 3.92-4.4 4.37-11.93 5.69-3.76.66-9.21 1.57-16.2 2.7-13.08 2.11-30.91 4.9-51.56 8.06-36.08 5.55-82.61 12.45-105.23 15.48-4 .54-7.1.93-9.23 1.17a35 35 0 0 1 -3.86.3zm3.83-33.23c.38 4.63 1.29 11.55 2.08 16.56 29.15-3.73 147.12-21.54 176.29-26.59-.68-4.9-1.79-11.49-2.74-15.85-27.27 2.43-149.27 20.41-175.63 25.88z' fill='#191919'/><path d='m221.34 51.57c.57-1.2-3.72-29.95-5.73-30.48-5.92-1.58-184.88 24.52-189.04 27.91-1.57 1.32 2.6 30.29 3.56 31.4s190.65-27.63 191.21-28.83z' fill='#fff'/><path d='m26.57 49s40.36 28.35 40 29.57c-.53 1.76-37.35 7.09-38.35 6.13s-9.01-37.16-1.65-35.7z' fill='#191919'/><path d='m64.63 38.94c-.18 1 43.79 34.37 46 34l37.83-5.62c1.92-.29-44.9-35.19-47.14-34.86s-36.51 5.47-36.69 6.48z' fill='#191919'/><path d='m142.53 27.36c-.18 1 43.79 34.37 46 34l37.83-5.62c1.92-.29-44.9-35.19-47.14-34.86s-36.51 5.48-36.69 6.48z' fill='#191919'/><path d='m70.55 125.77c-.32-1 38.25-40.43 40.51-40.43h38.25c1.94 0-39.22 41.4-41.49 41.4s-36.95 0-37.27-.97z' fill='#191919'/><path d='m149.31 125.77c-.32-1 38.25-40.43 40.51-40.43s34.36.65 34.36 2.59c0 .65-35.33 38.82-37.6 38.82s-36.95-.01-37.27-.98z' fill='#191919'/><g><path d='m129.27 217.89c-15.12 0-30.17-.12-41.29-.32-20.22-.37-20.88-.8-22.06-1.57-1.94-1.25-2.44-3.15-2.83-10.66-.34-6.72-.44-17.33-.24-27 .37-18.14 1.21-18.82 2.74-20 1.37-1.1 1.48-1.19 21-1.39 10.56-.11 24.73-.17 39.89-.17 58.31 0 59.89.63 60.73 1 2.82 1.13 3.22 3.93 3.58 11.09.33 6.65.4 17.33.17 27.21-.11 4.76-.28 8.87-.49 11.87-.33 4.81-.6 7.17-2.91 8.37-1.05.43-3.25 1.57-58.29 1.57z' fill='#fff'/><path d='m126.48 160.7c29 0 58.11.23 59.25.68 2.1.84 1.54 50.47 0 51.27s-28.7 1.25-56.45 1.25c-29.58 0-59.95-.44-61.19-1.25-1.93-1.25-1.65-49.94 0-51.27.57-.45 29.41-.68 58.39-.68m0-8c-15.18 0-29.36.06-39.94.17-5.71.06-10.21.13-13.38.22-5.82.15-7.78.2-10.09 2.06-3.18 2.56-3.44 6.28-3.76 11-.21 3.08-.37 7.26-.47 12.11-.2 9.8-.1 20.53.25 27.33.33 6.48.57 11.15 4.65 13.79 2.21 1.43 2.8 1.81 24.17 2.21 11.14.21 26.22.32 41.37.32 14.62 0 28.17-.11 38.17-.3 19.15-.38 20.09-.87 22-1.84 4.4-2.29 4.72-6.83 5.05-11.64.21-3.06.38-7.22.5-12 .23-10 .16-20.75-.18-27.5-.13-2.55-.29-4.53-.49-6-.25-1.83-.9-6.7-5.6-8.57-1.69-.67-2.2-.88-22.07-1.08-10.71-.11-25-.17-40.15-.17z' fill='#191919'/></g><path d='m83.5 173.88c-5.25 0-5.5 7.75-.5 8.13s79.38.38 82.88 0 5.25-7.5-.37-7.87-75.51-.26-82.01-.26z' fill='#191919'/><path d='m83.5 190.38c-5.25 0-5.5 7.75-.5 8.13s43.38.38 46.88 0 5.25-7.5-.37-7.87-39.51-.26-46.01-.26z' fill='#191919'/></svg>
                `;
                svg.replaceWith(newSvg);
            }
        });
        currentContainer.find('.full-start__button.button--plaftorms svg, .full-start__button.button--platforms svg').each(function () {
            var svg = $(this);
            if (!svg.attr('data-replaced')) {
                var newSvg = `
                    <svg version="1.0" xmlns="http://www.w3.org/2000/svg" width="512.000000pt" height="512.000000pt" viewBox="0 0 512.000000 512.000000">
                        <g transform="translate(0.000000,512.000000) scale(0.100000,-0.100000)" fill="currentColor">
                            <path d="M895 4306 c-16 -7 -59 -44 -95 -82 -284 -302 -487 -669 -586 -1060 -57 -227 -69 -330 -69 -604 0 -274 12 -377 69 -604 86 -339 253 -666 483 -943 156 -189 209 -225 300 -208 49 9 109 69 118 118 13 67 -1 103 -72 180 -389 422 -583 908 -583 1457 0 551 193 1032 584 1459 45 48 67 81 72 105 24 131 -102 234 -221 182z"/>
                            <path d="M4095 4306 c-41 -18 -83 -69 -91 -111 -12 -65 3 -102 73 -178 388 -422 583 -909 583 -1457 0 -548 -195 -1035 -583 -1457 -71 -77 -85 -113 -72 -180 9 -49 69 -109 118 -118 77 -15 105 -1 199 96 272 279 482 659 583 1053 58 225 70 331 70 606 0 275 -12 381 -70 606 -101 394 -301 756 -585 1058 -88 94 -148 116 -225 82z"/>
                            <path d="M1525 3695 c-83 -28 -274 -269 -364 -458 -53 -111 -95 -234 -123 -358 -20 -91 -23 -130 -23 -319 0 -189 3 -228 23 -319 28 -124 70 -247 123 -358 92 -193 290 -440 371 -461 102 -27 198 46 198 151 0 60 -8 76 -83 157 -32 36 -83 101 -112 145 -142 215 -205 425 -205 685 0 260 63 470 205 685 29 44 80 109 112 145 75 81 83 97 83 158 0 107 -103 181 -205 147z"/>
                            <path d ="M3513 3700 c-76 -17 -123 -76 -123 -153 0 -60 8 -76 83 -157 153 -168 262 -390 302 -614 19 -114 19 -318 0 -432 -40 -224 -149 -446 -302 -614 -75 -81 -83 -97 -83 -157 0 -105 96 -178 198 -151 81 21 279 268 371 461 53 111 95 234 123 358 20 91 23 130 23 319 0 189 -3 228 -23 319 -61 273 -193 531 -367 719 -88 95 -133 118 -202 102z"/>
                            <path d="M2435 3235 c-417 -77 -668 -518 -519 -912 111 -298 421 -488 723 -445 326 46 557 277 603 603 41 289 -136 595 -412 710 -130 55 -260 69 -395 44z m197 -316 c77 -17 137 -50 190 -107 57 -61 83 -110 98 -190 22 -111 -12 -222 -96 -312 -138 -148 -359 -156 -510 -18 -96 88 -138 210 -114 330 16 82 42 132 99 191 52 55 97 81 174 102 65 17 92 18 159 4z"/>
                        </g>
                    </svg>
                `;
                svg.replaceWith(newSvg);
            }
        });
    }
    function restoreOriginalIcons() {
        if (!currentContainer) return;

        currentContainer.find('svg[data-replaced="true"]').each(function () {
            var $this = $(this);
            var $button = $this.closest('.full-start__button');

            var btnId = getButtonId($button);
            var originalBtn = findButton(btnId);

            if (originalBtn) {
                var originalIcon = originalBtn.find('svg').first();
                if (originalIcon.length) {
                    $this.replaceWith(originalIcon.clone());
                }
            }
        });
    }
    function setupIconObserver() {
        if (window.iconObserver) {
            window.iconObserver.disconnect();
        }

        var observer = new MutationObserver(function (mutations) {
            var shouldUpdate = false;
            mutations.forEach(function (mutation) {
                if (mutation.type === 'childList') {
                    for (var i = 0; i < mutation.addedNodes.length; i++) {
                        var node = mutation.addedNodes[i];
                        if (node.nodeType === 1) {
                            var $node = $(node);
                            if ($node.hasClass('full-start__button') ||
                                $node.find('.full-start__button').length > 0) {
                                shouldUpdate = true;
                                break;
                            }
                        }
                    }
                }
            });

            if (shouldUpdate) {
                setTimeout(function () {
                    if (getColoredLogos()) {
                        replaceIcons();
                    }
                }, 100);
            }
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        window.iconObserver = observer;
    }

    // ========== РАБОТА С КНОПКАМИ ==========
    function generateButtonId(button) {
        var classes = button.attr('class') || '';
        var text = button.find('span').text().trim().replace(/\s+/g, '_');
        var subtitle = button.attr('data-subtitle') || '';

        if (classes.indexOf('modss') !== -1 || text.indexOf('MODS') !== -1 || text.indexOf('MOD') !== -1) {
            return 'modss_online_button';
        }

        if (classes.indexOf('showy') !== -1 || text.indexOf('Showy') !== -1) {
            return 'showy_online_button';
        }

        if (classes.indexOf('button--rating') !== -1 || classes.indexOf('view--rating') !== -1) {
            return 'button--rating';
        }

        var viewClasses = classes.split(' ').filter(function (c) {
            return c.indexOf('view--') === 0 || c.indexOf('button--') === 0;
        }).join('_');

        if (!viewClasses && !text) {
            return 'button_unknown_' + Math.random().toString(36).substr(2, 9);
        }

        var id = viewClasses + '_' + text;

        if (subtitle) {
            id = id + '_' + subtitle.replace(/\s+/g, '_').substring(0, 30);
        }

        return id;
    }
    function getButtonId(button) {
        var classes = button.attr('class') || '';
        if (classes.indexOf('button--rating') !== -1 || classes.indexOf('view--rating') !== -1) {
            return 'button--rating';
        }

        var stableId = button.attr('data-stable-id');
        if (!stableId) {
            stableId = generateButtonId(button);
            button.attr('data-stable-id', stableId);
        }
        return stableId;
    }
    function applyRenamedButtons(buttons) {
        var renamed = getRenamedButtons();
        buttons.forEach(function (btn) {
            var id = getButtonId(btn);
            if (renamed.hasOwnProperty(id)) {
                if (renamed[id] === '') {
                    btn.addClass('button-empty');
                    btn.find('span').remove();
                    btn.contents().filter(function () {
                        return this.nodeType === 3 && this.textContent.trim() !== '';
                    }).remove();
                } else {
                    btn.removeClass('button-empty');
                    var span = btn.find('span').first();
                    if (span.length) {
                        span.text(renamed[id]);
                    } else {
                        var icon = btn.find('svg').first();
                        if (icon.length) {
                            icon.after('<span>' + renamed[id] + '</span>');
                        } else {
                            btn.append('<span>' + renamed[id] + '</span>');
                        }
                    }
                }
            }
        });
    }
    function getButtonType(button) {
        var classes = button.attr('class') || '';

        for (var i = 0; i < DEFAULT_GROUPS.length; i++) {
            var group = DEFAULT_GROUPS[i];
            for (var j = 0; j < group.patterns.length; j++) {
                if (group.patterns[j] && classes.indexOf(group.patterns[j]) !== -1) {
                    return group.name;
                }
            }
        }

        return 'other';
    }
    function isExcluded(button) {
        var classes = button.attr('class') || '';
        for (var i = 0; i < EXCLUDED_CLASSES.length; i++) {
            if (classes.indexOf(EXCLUDED_CLASSES[i]) !== -1) {
                return true;
            }
        }
        return false;
    }
    function categorizeButtons(container) {
        var allButtons = container.find('.full-start__button').not('.button--edit-order, .button--color, .button--play');

        var categories = {
            online: [],
            torrent: [],
            trailer: [],
            rating: [],
            favorite: [],
            subscribe: [],
            book: [],
            reaction: [],
            other: []
        };
        allButtons.each(function () {
            var $btn = $(this);

            if (isExcluded($btn)) return;
            var type = getButtonType($btn);

            if (categories[type]) {
                categories[type].push($btn);
            } else {
                categories.other.push($btn);
            }
        });
        return categories;
    }
    function sortByCustomOrder(buttons) {
        var customOrder = getCustomOrder();

        var priority = [];
        var regular = [];

        buttons.forEach(function (btn) {
            var id = getButtonId(btn);
            if (id === 'modss_online_button' || id === 'showy_online_button') {
                priority.push(btn);
            } else {
                regular.push(btn);
            }
        });

        priority.sort(function (a, b) {
            var idA = getButtonId(a);
            var idB = getButtonId(b);
            if (idA === 'modss_online_button') return -1;
            if (idB === 'modss_online_button') return 1;
            if (idA === 'showy_online_button') return -1;
            if (idB === 'showy_online_button') return 1;
            return 0;
        });

        if (!customOrder.length) {
            regular.sort(function (a, b) {
                var typeOrder = ['online', 'torrent', 'trailer', 'rating', 'favorite', 'subscribe', 'book', 'reaction', 'other'];
                var typeA = getButtonType(a);
                var typeB = getButtonType(b);
                var indexA = typeOrder.indexOf(typeA);
                var indexB = typeOrder.indexOf(typeB);
                if (indexA === -1) indexA = 999;
                if (indexB === -1) indexB = 999;
                return indexA - indexB;
            });
            return priority.concat(regular);
        }
        var sorted = [];
        var remaining = regular.slice();
        customOrder.forEach(function (id) {
            for (var i = 0; i < remaining.length; i++) {
                if (getButtonId(remaining[i]) === id) {
                    sorted.push(remaining[i]);
                    remaining.splice(i, 1);
                    break;
                }
            }
        });
        return priority.concat(sorted).concat(remaining);
    }

    // ===== ФИКС 2 + 4: скрытая кнопка не может держать фокус =====
    function applyHiddenButtons(buttons) {
        var hidden = getHiddenButtons();
        buttons.forEach(function (btn) {
            var id = getButtonId(btn);
            var hide = hidden.indexOf(id) !== -1;
            btn.toggleClass('hidden', hide);
            // v2.3.0: .focus здесь НЕ снимаем вручную — это делает
            // removeFocusFromHidden() через контроллер (см. комментарий там).
        });
        removeFocusFromHidden();
    }

    // ===== ФИКС 1 + 4: анимация через класс, без вечного opacity:0 =====
    function applyButtonAnimation(buttons) {
        buttons.forEach(function (btn, index) {
            if (!btn || !btn.length) return;
            var el = btn[0];

            el.classList.remove('button-fade');
            el.style.animation = '';
            el.style.opacity = '';
            void el.offsetWidth; // reflow, чтобы анимация гарантированно перезапустилась

            el.style.animationDelay = (index * 0.04) + 's';
            el.classList.add('button-fade');

            btn.one('animationend', function () {
                btn.removeClass('button-fade');
                el.style.animationDelay = '';
                el.style.opacity = '1';
            });
        });

        // Страховка: если карточка была display:none, анимация вообще не стартует
        setTimeout(function () { forceVisible(currentContainer); }, 800);
    }

    // ========== ЭЛЕМЕНТЫ ИНТЕРФЕЙСА ==========
    function capitalize(str) {
        if (!str) return str;
        return str.charAt(0).toUpperCase() + str.slice(1);
    }
    function getButtonDisplayName(btn, allButtons) {
        var btnId = getButtonId(btn);
        var renamedButtons = getRenamedButtons();
        if (renamedButtons.hasOwnProperty(btnId)) {
            if (renamedButtons[btnId] === '') {
                return '<span style="opacity:0.5"><i>(без текста)</i></span>';
            }
            return renamedButtons[btnId];
        }
        var text = btn.find('span').text().trim();
        var classes = btn.attr('class') || '';
        var subtitle = btn.attr('data-subtitle') || '';

        if (btnId === 'button--rating') {
            return 'Оценить';
        }

        if (!text) {
            var viewClass = classes.split(' ').find(function (c) {
                return c.indexOf('view--') === 0 || c.indexOf('button--') === 0;
            });
            if (viewClass) {
                text = viewClass.replace('view--', '').replace('button--', '').replace(/_/g, ' ');
                text = capitalize(text);
            } else {
                text = 'Кнопка';
            }
            return text;
        }

        var sameTextCount = 0;
        allButtons.forEach(function (otherBtn) {
            if (otherBtn.find('span').text().trim() === text) {
                sameTextCount++;
            }
        });

        if (sameTextCount > 1) {
            if (subtitle) {
                return text + ' <span style="opacity:0.5">(' + subtitle.substring(0, 30) + ')</span>';
            }

            var viewClass2 = classes.split(' ').find(function (c) {
                return c.indexOf('view--') === 0;
            });
            if (viewClass2) {
                var identifier = viewClass2.replace('view--', '').replace(/_/g, ' ');
                identifier = capitalize(identifier);
                return text + ' <span style="opacity:0.5">(' + identifier + ')</span>';
            }
        }

        return text;
    }

    // ========== СОХРАНЕНИЕ ПОРЯДКА ==========
    function saveOrder() {
        var order = [];
        currentButtons.forEach(function (btn) {
            order.push(getButtonId(btn));
        });
        setCustomOrder(order);
    }
    function saveItemOrder() {
        var order = [];
        var items = $('.menu-edit-list .menu-edit-list__item').not('.colored-logos-switch, .viewmode-switch, .color-reset-button');

        items.each(function () {
            var $item = $(this);
            var itemType = $item.data('itemType');

            if (itemType === 'color') {
                order.push({
                    type: 'color',
                    id: $item.data('colorId')
                });
            } else if (itemType === 'button') {
                order.push({
                    type: 'button',
                    id: $item.data('buttonId')
                });
            }
        });

        setItemOrder(order);
    }

    // ========== ГЛАВНАЯ ФУНКЦИЯ РЕДАКТОРА ==========
    function openEditor(cardElement, focusedButtonId, pageName) {
        if (!cardElement || !cardElement.length || !cardElement[0]) {
            return;
        }
        currentContainer = cardElement;
        lastCardContainer = cardElement;

        if (pageName) {
            currentPageName = pageName;
        } else {
            var enabled = Lampa.Controller.enabled();
            currentPageName = enabled ? enabled.name : 'content';
        }
        if (!focusedButtonId) {
            var focused = cardElement.find('.full-start__button.focus');
            if (focused && focused.length) {
                currentFocusedButtonId = getButtonId(focused);
            }
        } else {
            currentFocusedButtonId = focusedButtonId;
        }
        var targetContainer = cardElement.find('.full-start-new__buttons');
        if (!targetContainer.length) {
            Lampa.Noty.show('В карточке нет кнопок');
            return;
        }

        var categories = categorizeButtons(cardElement);
        var allButtons = []
            .concat(categories.online)
            .concat(categories.torrent)
            .concat(categories.trailer)
            .concat(categories.rating)
            .concat(categories.favorite)
            .concat(categories.subscribe)
            .concat(categories.book)
            .concat(categories.reaction)
            .concat(categories.other);

        allButtons = sortByCustomOrder(allButtons);
        allButtons = mergeOriginalButtons(allButtons);
        allButtons = sortByCustomOrder(allButtons);
        allButtonsCache = allButtons;

        var colors = getColors();
        var buttonsInColors = [];
        colors.forEach(function (color) {
            buttonsInColors = buttonsInColors.concat(color.buttons);
        });

        var filteredButtons = allButtons.filter(function (btn) {
            return buttonsInColors.indexOf(getButtonId(btn)) === -1;
        });

        currentButtons = filteredButtons;

        // Строим интерфейс
        var list = $('<div class="menu-edit-list"></div>');
        var hidden = getHiddenButtons();
        var itemOrder = getItemOrder();
        var currentMode = getViewMode();
        var modeBtn = $('<div class="selector viewmode-switch">' +
            '<div style="text-align: center; padding: 1em;">Вид кнопок: ' + MODES[currentMode] + '</div>' +
            '</div>');

        modeBtn.on('hover:enter', function () {
            var modes = Object.keys(MODES);
            var idx = modes.indexOf(currentMode);
            idx = (idx + 1) % modes.length;
            currentMode = modes[idx];
            setViewMode(currentMode);
            $(this).find('div').text('Вид кнопок: ' + MODES[currentMode]);

            if (currentContainer) {
                var target = currentContainer.find('.full-start-new__buttons');
                target.removeClass('icons-only always-text');
                if (currentMode === 'icons') target.addClass('icons-only');
                if (currentMode === 'always') target.addClass('always-text');
            }
        });

        list.append(modeBtn);
        var coloredLogos = getColoredLogos();
        var logosBtn = $('<div class="selector colored-logos-switch">' +
            '<div style="text-align: center; padding: 1em;">Цветные лого: ' + (coloredLogos ? 'Да' : 'Нет') + '</div>' +
            '</div>');

        logosBtn.on('hover:enter', function () {
            var newValue = !coloredLogos;
            setColoredLogos(newValue);
            coloredLogos = newValue;
            $(this).find('div').text('Цветные лого: ' + (coloredLogos ? 'Да' : 'Нет'));
        });

        list.append(logosBtn);

        // Переключатель «Фокус на первой кнопке» (при открытии карточки)
        var focusFirstOnOpen = getFocusFirstOnOpen();
        var focusSwitch = $('<div class="selector focus-first-switch">' +
            '<div style="text-align: center; padding: 1em;">Фокус на первой кнопке: ' + (focusFirstOnOpen ? 'Да' : 'Нет') + '</div>' +
            '</div>');

        focusSwitch.on('hover:enter', function () {
            focusFirstOnOpen = !focusFirstOnOpen;
            setFocusFirstOnOpen(focusFirstOnOpen);
            $(this).find('div').text('Фокус на первой кнопке: ' + (focusFirstOnOpen ? 'Да' : 'Нет'));
            Lampa.Noty.show(focusFirstOnOpen ? 'При открытии карточки — первая кнопка' : 'При открытии карточки — прежний фокус');
        });

        list.append(focusSwitch);
        var header = $('<div class="menu-edit-list__header">' +
            '<div class="menu-edit-list__header-spacer"></div>' +
            '<div class="menu-edit-list__header-move">Сдвиг</div>' +
            '<div class="menu-edit-list__header-edit">Ред</div>' +
            '<div class="menu-edit-list__header-mode">Вид</div>' +
            '<div class="menu-edit-list__header-toggle">Показ</div>' +
            '</div>');
        list.append(header);

        function createColorItem(color) {
            var item = $('<div class="menu-edit-list__item color-item">' +
                '<div class="menu-edit-list__icon">' +
                    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
                        '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>' +
                    '</svg>' +
                '</div>' +
                '<div class="menu-edit-list__title">' + (color.name || 'Цвет') + ' <span style="opacity:0.5">(' + color.buttons.length + ')</span></div>' +
                '<div class="menu-edit-list__move move-up selector">' +
                    '<svg width="22" height="14" viewBox="0 0 22 14" fill="none" xmlns="http://www.w3.org/2000/svg">' +
                        '<path d="M2 12L11 3L20 12" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' +
                    '</svg>' +
                '</div>' +
                '<div class="menu-edit-list__move move-down selector">' +
                    '<svg width="22" height="14" viewBox="0 0 22 14" fill="none" xmlns="http://www.w3.org/2000/svg">' +
                        '<path d="M2 2L11 11L20 2" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' +
                    '</svg>' +
                '</div>' +
                '<div class="menu-edit-list__edit-content selector">' +
                    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                        '<line x1="8" y1="6" x2="21" y2="6"></line>' +
                        '<line x1="8" y1="12" x2="21" y2="12"></line>' +
                        '<line x1="8" y1="18" x2="21" y2="18"></line>' +
                        '<line x1="3" y1="6" x2="3.01" y2="6"></line>' +
                        '<line x1="3" y1="12" x2="3.01" y2="12"></line>' +
                        '<line x1="3" y1="18" x2="3.01" y2="18"></line>' +
                    '</svg>' +
                '</div>' +
                '<div class="menu-edit-list__rename selector">' +
                    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 18" fill="none"><use xlink:href="#sprite-edit"></use></svg>' +
                '</div>' +
                '<div class="menu-edit-list__delete selector">' +
                    '<svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">' +
                        '<rect x="1.89111" y="1.78369" width="21.793" height="21.793" rx="3.5" stroke="currentColor" stroke-width="3"/>' +
                        '<path d="M9.5 9.5L16.5 16.5M16.5 9.5L9.5 16.5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>' +
                    '</svg>' +
                '</div>' +
            '</div>');
            item.data('colorId', color.id);
            item.data('itemType', 'color');
            item.find('.menu-edit-list__edit-content').on('hover:enter', function () {
                Lampa.Modal.close();
                setTimeout(function () {
                    openColorEditDialog(color);
                }, 100);
            });
            item.find('.move-up').on('hover:enter', function () {
                var prev = item.prev();
                while (prev.length && (prev.hasClass('colored-logos-switch') || prev.hasClass('viewmode-switch'))) {
                    prev = prev.prev();
                }
                if (prev.length) {
                    item.insertBefore(prev);
                    saveItemOrder();
                }
            });
            item.find('.move-down').on('hover:enter', function () {
                var next = item.next();
                while (next.length && next.hasClass('color-reset-button')) {
                    next = next.next();
                }
                if (next.length && !next.hasClass('color-reset-button')) {
                    item.insertAfter(next);
                    saveItemOrder();
                }
            });
            item.find('.menu-edit-list__rename').on('hover:enter', function () {
                Lampa.Modal.close();
                setTimeout(function () {
                    Lampa.Input.edit({
                        title: 'Переименовать цвет',
                        value: color.name || '',
                        free: true,
                        nosave: true,
                        nomic: true,
                        placeholder: 'Оставьте пустым для цвета без названия'
                    }, function (newName) {
                        if (newName !== null) {
                            var colorsNow = getColors();
                            var targetColor = colorsNow.find(function (f) { return f.id === color.id; });
                            if (targetColor) {
                                targetColor.name = newName.trim();
                                setColors(colorsNow);
                                Lampa.Noty.show('Цвет переименован');
                            }
                        }
                        openEditor(currentContainer, currentFocusedButtonId, currentPageName);
                    });
                }, 100);
            });
            item.find('.menu-edit-list__delete').on('hover:enter', function () {
                var colorId = color.id;
                var colorButtons = color.buttons.slice();

                deleteColor(colorId);

                var orderNow = getItemOrder();
                var newItemOrder = [];

                for (var i = 0; i < orderNow.length; i++) {
                    if (orderNow[i].type === 'color' && orderNow[i].id === colorId) {
                        continue;
                    }
                    if (orderNow[i].type === 'button') {
                        var isInColor = false;
                        for (var j = 0; j < colorButtons.length; j++) {
                            if (orderNow[i].id === colorButtons[j]) {
                                isInColor = true;
                                break;
                            }
                        }
                        if (isInColor) {
                            continue;
                        }
                    }
                    newItemOrder.push(orderNow[i]);
                }

                setItemOrder(newItemOrder);

                var customOrder = getCustomOrder();
                var newCustomOrder = [];
                for (var k = 0; k < customOrder.length; k++) {
                    var found = false;
                    for (var m = 0; m < colorButtons.length; m++) {
                        if (customOrder[k] === colorButtons[m]) {
                            found = true;
                            break;
                        }
                    }
                    if (!found) {
                        newCustomOrder.push(customOrder[k]);
                    }
                }
                setCustomOrder(newCustomOrder);

                item.remove();
                Lampa.Noty.show('Цвет удален');

                setTimeout(function () {
                    if (currentContainer) {
                        currentContainer.data('buttons-processed', false);
                        reorderButtons(currentContainer);
                        setTimeout(function () {
                            openEditor(currentContainer, currentFocusedButtonId, currentPageName);
                        }, 100);
                    }
                }, 50);
            });

            return item;
        }

        function createButtonItem(btn) {
            var displayName = getButtonDisplayName(btn, currentButtons);
            var icon = btn.find('svg').clone();
            var btnId = getButtonId(btn);
            var isHidden = hidden.indexOf(btnId) !== -1;
            var displayMode = getButtonDisplayMode(btnId);
            var item = $('<div class="menu-edit-list__item' + (isHidden ? ' item-hidden' : '') + '">' +
                '<div class="menu-edit-list__icon"></div>' +
                '<div class="menu-edit-list__title">' + displayName + '</div>' +
                '<div class="menu-edit-list__move move-up selector">' +
                    '<svg width="22" height="14" viewBox="0 0 22 14" fill="none" xmlns="http://www.w3.org/2000/svg">' +
                        '<path d="M2 12L11 3L20 12" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' +
                    '</svg>' +
                '</div>' +
                '<div class="menu-edit-list__move move-down selector">' +
                    '<svg width="22" height="14" viewBox="0 0 22 14" fill="none" xmlns="http://www.w3.org/2000/svg">' +
                        '<path d="M2 2L11 11L20 2" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' +
                    '</svg>' +
                '</div>' +
                '<div class="menu-edit-list__rename selector">' +
                    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 18" fill="none"><use xlink:href="#sprite-edit"></use></svg>' +
                '</div>' +
                '<div class="menu-edit-list__display-mode selector" data-mode="' + displayMode + '">' +
                    '<svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">' +
                        '<rect x="1.89111" y="1.78369" width="21.793" height="21.793" rx="3.5" stroke="currentColor" stroke-width="3"/>' +
                        '<text x="13" y="17" text-anchor="middle" fill="currentColor" font-size="12" font-weight="bold" class="mode-number">' + displayMode + '</text>' +
                    '</svg>' +
                '</div>' +
                '<div class="menu-edit-list__toggle toggle selector">' +
                    '<svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">' +
                        '<rect x="1.89111" y="1.78369" width="21.793" height="21.793" rx="3.5" stroke="currentColor" stroke-width="3"/>' +
                        '<path d="M7.44873 12.9658L10.8179 16.3349L18.1269 9.02588" stroke="currentColor" stroke-width="3" class="dot" opacity="' + (isHidden ? '0' : '1') + '" stroke-linecap="round"/>' +
                    '</svg>' +
                '</div>' +
            '</div>');
            item.find('.menu-edit-list__icon').append(icon);
            item.data('button', btn);
            item.data('buttonId', btnId);
            item.data('itemType', 'button');
            item.find('.menu-edit-list__display-mode').on('hover:enter', function () {
                var currentModeBtn = parseInt($(this).attr('data-mode')) || 1;
                var newMode = currentModeBtn >= 3 ? 1 : currentModeBtn + 1;

                $(this).attr('data-mode', newMode);
                $(this).find('.mode-number').text(newMode);

                setButtonDisplayMode(btnId, newMode);

                btn.removeClass('button-mode-1 button-mode-2 button-mode-3');
                btn.addClass('button-mode-' + newMode);

                applyButtonDisplayModes([btn]);
            });
            item.find('.move-up').on('hover:enter', function () {
                var prev = item.prev();
                while (prev.length && (prev.hasClass('colored-logos-switch') || prev.hasClass('viewmode-switch'))) {
                    prev = prev.prev();
                }
                if (prev.length) {
                    item.insertBefore(prev);
                    var btnIndex = currentButtons.indexOf(btn);
                    if (btnIndex > 0) {
                        currentButtons.splice(btnIndex, 1);
                        currentButtons.splice(btnIndex - 1, 0, btn);
                    }
                    saveItemOrder();
                }
            });
            item.find('.move-down').on('hover:enter', function () {
                var next = item.next();
                while (next.length && next.hasClass('color-reset-button')) {
                    next = next.next();
                }
                if (next.length && !next.hasClass('color-reset-button')) {
                    item.insertAfter(next);
                    var btnIndex = currentButtons.indexOf(btn);
                    if (btnIndex < currentButtons.length - 1) {
                        currentButtons.splice(btnIndex, 1);
                        currentButtons.splice(btnIndex + 1, 0, btn);
                    }
                    saveItemOrder();
                }
            });
            item.find('.menu-edit-list__rename').on('hover:enter', function () {
                var currentName = getButtonDisplayName(btn, currentButtons).replace(/<[^>]*>/g, '');
                currentName = currentName.replace('(без текста)', '').trim();

                Lampa.Modal.close();
                setTimeout(function () {
                    Lampa.Input.edit({
                        free: true,
                        title: 'Новое название кнопки',
                        nosave: true,
                        value: currentName,
                        nomic: true,
                        placeholder: 'Оставьте пустым для удаления текста'
                    }, function (newName) {
                        if (newName !== null) {
                            var renamedButtons = getRenamedButtons();
                            renamedButtons[btnId] = newName.trim();
                            setRenamedButtons(renamedButtons);
                            Lampa.Noty.show('Кнопка переименована');
                        }
                        openEditor(currentContainer, currentFocusedButtonId, currentPageName);
                    });
                }, 100);
            });
            item.find('.toggle').on('hover:enter', function () {
                var hiddenNow = getHiddenButtons();
                var index = hiddenNow.indexOf(btnId);

                if (index !== -1) {
                    hiddenNow.splice(index, 1);
                    btn.removeClass('hidden');
                    item.removeClass('item-hidden');
                    item.find('.dot').attr('opacity', '1');
                } else {
                    hiddenNow.push(btnId);
                    btn.addClass('hidden');
                    // v2.3.0: .focus не снимаем вручную — фокус уведёт
                    // removeFocusFromHidden() через контроллер при закрытии редактора.
                    item.addClass('item-hidden');
                    item.find('.dot').attr('opacity', '0');
                }

                setHiddenButtons(hiddenNow);
            });

            return item;
        }

        if (itemOrder.length > 0) {
            itemOrder.forEach(function (item) {
                if (item.type === 'color') {
                    var color = colors.find(function (f) { return f.id === item.id; });
                    if (color) {
                        list.append(createColorItem(color));
                    }
                } else if (item.type === 'button') {
                    var btn = currentButtons.find(function (b) { return getButtonId(b) === item.id; });
                    if (btn) {
                        list.append(createButtonItem(btn));
                    }
                }
            });

            currentButtons.forEach(function (btn) {
                var btnId = getButtonId(btn);
                var found = itemOrder.some(function (item) {
                    return item.type === 'button' && item.id === btnId;
                });
                if (!found) {
                    list.append(createButtonItem(btn));
                }
            });

            colors.forEach(function (color) {
                var found = itemOrder.some(function (item) {
                    return item.type === 'color' && item.id === color.id;
                });
                if (!found) {
                    list.append(createColorItem(color));
                }
            });
        } else {
            colors.forEach(function (color) {
                list.append(createColorItem(color));
            });

            currentButtons.forEach(function (btn) {
                list.append(createButtonItem(btn));
            });
        }
        var resetBtn = $('<div class="selector color-reset-button">' +
            '<div style="text-align: center; padding: 1em;">Сбросить по умолчанию</div>' +
        '</div>');

        resetBtn.on('hover:enter', function () {
            Lampa.Storage.set('button_renamed', {});
            Lampa.Storage.set('button_custom_order', []);
            Lampa.Storage.set('button_hidden', []);
            Lampa.Storage.set('button_colors', []);
            Lampa.Storage.set('button_item_order', []);
            Lampa.Storage.set('buttons_viewmode', 'default');
            Lampa.Storage.set('buttons_colored_logos', false);
            Lampa.Storage.set('button_display_modes', {});
            Lampa.Modal.close();
            $('body').removeClass('btns-plugin-open');
            EDITOR_BUSY = false;
            Lampa.Noty.show('Настройки сброшены');

            setTimeout(function () {
                if (currentContainer) {
                    // ФИКС: 'button--edit-order' — не селектор, нужен .button--edit-order
                    currentContainer.find('.button--edit-order').remove();
                    currentContainer.data('buttons-processed', false);

                    var targetContainerNow = currentContainer.find('.full-start-new__buttons');
                    var existingButtons = targetContainerNow.find('.full-start__button').toArray();

                    allButtonsOriginal.forEach(function (originalBtn) {
                        var btnId = getButtonId(originalBtn);
                        var exists = false;

                        for (var i = 0; i < existingButtons.length; i++) {
                            if (getButtonId($(existingButtons[i])) === btnId) {
                                exists = true;
                                break;
                            }
                        }

                        if (!exists) {
                            var clonedBtn = originalBtn.clone(true, true);
                            clonedBtn.css({
                                'opacity': '1',
                                'animation': 'none'
                            });
                            targetContainerNow.append(clonedBtn);
                        }
                    });

                    reorderButtons(currentContainer);
                }
            }, 100);
        });
        list.append(resetBtn);
        $('body').addClass('btns-plugin-open');

        Lampa.Modal.open({
            title: 'Редактор кнопок',
            html: list,
            size: 'small',
            scroll_to_center: true,
            onBack: function () {
                Lampa.Modal.close();
                $('body').removeClass('btns-plugin-open');
                EDITOR_BUSY = false;
                applyChanges();
                // после пересборки строки — заново вешаем прямые обработчики
                setTimeout(function () {
                    if (currentContainer) bindLongDirect(currentContainer);
                }, 500);
            }
        });
    }

    // ========== ОСНОВНАЯ ЛОГИКА ==========
    function applyChanges() {
        if (!currentContainer) return;
        lastCardContainer = currentContainer;

        // ФИКС: помним кнопку, на которой стоял фокус, чтобы вернуть её после пересборки
        var preferredFocusId = null;
        var $curFocus = currentContainer.find('.full-start-new__buttons .full-start__button.focus').first();
        if ($curFocus.length) preferredFocusId = getButtonId($curFocus);
        if (!preferredFocusId && currentFocusedButtonId) preferredFocusId = currentFocusedButtonId;

        var categories = categorizeButtons(currentContainer);
        var allButtons = []
            .concat(categories.online)
            .concat(categories.torrent)
            .concat(categories.trailer)
            .concat(categories.rating)
            .concat(categories.favorite)
            .concat(categories.subscribe)
            .concat(categories.book)
            .concat(categories.reaction)
            .concat(categories.other);

        allButtons = sortByCustomOrder(allButtons);
        allButtons = mergeOriginalButtons(allButtons);
        allButtons = sortByCustomOrder(allButtons);
        allButtonsCache = allButtons;

        var colors = getColors();
        var colorsUpdated = false;

        colors.forEach(function (color) {
            var updatedButtons = [];
            var usedButtons = [];

            color.buttons.forEach(function (oldBtnId) {
                var found = false;

                for (var i = 0; i < allButtons.length; i++) {
                    var btn = allButtons[i];
                    var newBtnId = getButtonId(btn);

                    if (usedButtons.indexOf(newBtnId) !== -1) continue;

                    if (newBtnId === oldBtnId) {
                        updatedButtons.push(newBtnId);
                        usedButtons.push(newBtnId);
                        found = true;
                        break;
                    }
                }

                if (!found) {
                    for (var j = 0; j < allButtons.length; j++) {
                        var btn2 = allButtons[j];
                        var newBtnId2 = getButtonId(btn2);

                        if (usedButtons.indexOf(newBtnId2) !== -1) continue;

                        var text = btn2.find('span').text().trim();
                        var classes = btn2.attr('class') || '';

                        if ((oldBtnId.indexOf('modss') !== -1 || oldBtnId.indexOf('MODS') !== -1) &&
                            (classes.indexOf('modss') !== -1 || text.indexOf('MODS') !== -1)) {
                            updatedButtons.push(newBtnId2);
                            usedButtons.push(newBtnId2);
                            found = true;
                            break;
                        } else if ((oldBtnId.indexOf('showy') !== -1 || oldBtnId.indexOf('Showy') !== -1) &&
                                   (classes.indexOf('showy') !== -1 || text.indexOf('Showy') !== -1)) {
                            updatedButtons.push(newBtnId2);
                            usedButtons.push(newBtnId2);
                            found = true;
                            break;
                        }
                    }
                }

                if (!found) {
                    updatedButtons.push(oldBtnId);
                }
            });

            if (updatedButtons.length !== color.buttons.length ||
                updatedButtons.some(function (id, i) { return id !== color.buttons[i]; })) {
                color.buttons = updatedButtons;
                colorsUpdated = true;
            }
        });

        if (colorsUpdated) {
            setColors(colors);
        }

        var buttonsInColors = [];
        colors.forEach(function (color) {
            buttonsInColors = buttonsInColors.concat(color.buttons);
        });

        var filteredButtons = allButtons.filter(function (btn) {
            return buttonsInColors.indexOf(getButtonId(btn)) === -1;
        });

        currentButtons = filteredButtons;
        applyHiddenButtons(filteredButtons);
        applyButtonDisplayModes(filteredButtons);

        var targetContainer = currentContainer.find('.full-start-new__buttons');
        if (!targetContainer.length) return;
        // ФИКС: отсоединяем только управляемые кнопки, «Продолжить просмотр» и чужие остаются
        detachManagedButtons(currentContainer);

        var itemOrder = getItemOrder();
        var visibleButtons = [];

        applyRenamedButtons(allButtons);
        applyButtonDisplayModes(allButtons);

        if (itemOrder.length > 0) {
            var addedColors = [];
            var addedButtons = [];

            itemOrder.forEach(function (item) {
                if (item.type === 'color') {
                    var color = colors.find(function (f) { return f.id === item.id; });
                    if (color) {
                        var colorBtn = createColorButton(color);
                        targetContainer.append(colorBtn);
                        visibleButtons.push(colorBtn);
                        addedColors.push(color.id);
                    }
                } else if (item.type === 'button') {
                    var btnId = item.id;
                    if (buttonsInColors.indexOf(btnId) === -1) {
                        var btn = currentButtons.find(function (b) { return getButtonId(b) === btnId; });
                        if (btn && !btn.hasClass('hidden')) {
                            targetContainer.append(btn);
                            visibleButtons.push(btn);
                            addedButtons.push(btnId);
                        }
                    }
                }
            });

            currentButtons.forEach(function (btn) {
                var btnId = getButtonId(btn);
                if (addedButtons.indexOf(btnId) === -1 && !btn.hasClass('hidden') && buttonsInColors.indexOf(btnId) === -1) {
                    var insertBefore = null;
                    var btnType = getButtonType(btn);
                    var typeOrder = ['online', 'torrent', 'trailer', 'rating', 'favorite', 'subscribe', 'book', 'reaction', 'other'];
                    var btnTypeIndex = typeOrder.indexOf(btnType);
                    if (btnTypeIndex === -1) btnTypeIndex = 999;

                    if (btnId === 'modss_online_button' || btnId === 'showy_online_button') {
                        var firstNonPriority = targetContainer.find('.full-start__button').not('.button--edit-order, .button--color').filter(function () {
                            var id = getButtonId($(this));
                            return id !== 'modss_online_button' && id !== 'showy_online_button';
                        }).first();

                        if (firstNonPriority.length) {
                            insertBefore = firstNonPriority;
                        }

                        if (btnId === 'showy_online_button') {
                            var modsBtn = targetContainer.find('.full-start__button').filter(function () {
                                return getButtonId($(this)) === 'modss_online_button';
                            });
                            if (modsBtn.length) {
                                insertBefore = modsBtn.next();
                                if (!insertBefore.length || insertBefore.hasClass('button--edit-order')) {
                                    insertBefore = null;
                                }
                            }
                        }
                    } else {
                        targetContainer.find('.full-start__button').not('.button--edit-order, .button--color').each(function () {
                            var existingBtn = $(this);
                            var existingId = getButtonId(existingBtn);

                            if (existingId === 'modss_online_button' || existingId === 'showy_online_button') {
                                return true;
                            }

                            var existingType = getButtonType(existingBtn);
                            var existingTypeIndex = typeOrder.indexOf(existingType);
                            if (existingTypeIndex === -1) existingTypeIndex = 999;

                            if (btnTypeIndex < existingTypeIndex) {
                                insertBefore = existingBtn;
                                return false;
                            }
                        });
                    }

                    if (insertBefore && insertBefore.length) {
                        btn.insertBefore(insertBefore);
                    } else {
                        targetContainer.append(btn);
                    }
                    visibleButtons.push(btn);
                }
            });

            colors.forEach(function (color) {
                if (addedColors.indexOf(color.id) === -1) {
                    var colorBtn = createColorButton(color);
                    targetContainer.append(colorBtn);
                    visibleButtons.push(colorBtn);
                }
            });
        } else {
            currentButtons.forEach(function (btn) {
                var btnId = getButtonId(btn);
                if (!btn.hasClass('hidden') && buttonsInColors.indexOf(btnId) === -1) {
                    targetContainer.append(btn);
                    visibleButtons.push(btn);
                }
            });

            colors.forEach(function (color) {
                var colorBtn = createColorButton(color);
                targetContainer.append(colorBtn);
                visibleButtons.push(colorBtn);
            });
        }
        var viewmode = getViewMode();
        targetContainer.removeClass('icons-only always-text');
        if (viewmode === 'icons') targetContainer.addClass('icons-only');
        if (viewmode === 'always') targetContainer.addClass('always-text');
        applyButtonAnimation(visibleButtons);
        saveOrder();

        if (getColoredLogos()) {
            setTimeout(function () {
                replaceIcons();
                setupIconObserver();
            }, 100);
        }

        // ФИКС: пересобрали строку — чиним видимость и фокус, отдаём управление Lampa
        setTimeout(function () {
            moveForeignToEnd(currentContainer);
            normalizeButtonsRow(currentContainer);
            setupButtonsObserver(currentContainer);
            setupButtonNavigation(currentContainer, preferredFocusId);
        }, 100);
    }

    // ========== ЦВЕТА ==========
    function createColorButton(color) {
        var firstBtnId = color.buttons[0];
        var firstBtn = findButton(firstBtnId);
        var icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
            '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>' +
            '</svg>';

        if (firstBtn) {
            var btnIcon = firstBtn.find('svg').first();
            if (btnIcon.length) {
                icon = btnIcon.prop('outerHTML');
            }
        }

        var hasName = color.name && color.name.trim();
        var btn = $('<div class="full-start__button selector button--color' + (!hasName ? ' color--no-name' : '') +
            '" data-color-id="' + color.id + '">' +
            icon +
            (hasName ? '<span>' + color.name + '</span>' : '') +
            '</div>');
        btn.on('hover:enter', function () {
            openColorMenu(color);
        });
        return btn;
    }
    function openColorMenu(color) {
        var items = [];

        color.buttons.forEach(function (btnId) {
            var btn = findButton(btnId);
            if (btn) {
                var displayName = getButtonDisplayName(btn, allButtonsOriginal);
                var iconElement = btn.find('svg').first();
                var icon = iconElement.length ? iconElement.prop('outerHTML') : '';
                var subtitle = btn.attr('data-subtitle') || '';

                var item = {
                    title: displayName.replace(/<[^>]*>/g, ''),
                    button: btn,
                    btnId: btnId
                };

                if (icon) {
                    item.template = 'selectbox_icon';
                    item.icon = icon;
                }

                if (subtitle) {
                    item.subtitle = subtitle;
                }

                items.push(item);
            }
        });
        Lampa.Select.show({
            title: color.name || 'Цвет',
            items: items,
            onSelect: function (item) {
                item.button.trigger('hover:enter');
            },
            onBack: function () {
                Lampa.Controller.toggle('full_start');
            }
        });
    }
    function openColorEditDialog(color) {
        var list = $('<div class="menu-edit-list"></div>');

        color.buttons.forEach(function (btnId) {
            var btn = findButton(btnId);
            if (btn) {
                var displayName = getButtonDisplayName(btn, allButtonsOriginal);
                var iconElement = btn.find('svg').first();
                var icon = iconElement.length ? iconElement.clone() : $('<svg></svg>');
                var item = $('<div class="menu-edit-list__item">' +
                    '<div class="menu-edit-list__icon"></div>' +
                    '<div class="menu-edit-list__title">' + displayName + '</div>' +
                    '<div class="menu-edit-list__move move-up selector">' +
                        '<svg width="22" height="14" viewBox="0 0 22 14" fill="none" xmlns="http://www.w3.org/2000/svg">' +
                            '<path d="M2 12L11 3L20 12" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' +
                        '</svg>' +
                    '</div>' +
                    '<div class="menu-edit-list__move move-down selector">' +
                        '<svg width="22" height="14" viewBox="0 0 22 14" fill="none" xmlns="http://www.w3.org/2000/svg">' +
                            '<path d="M2 2L11 11L20 2" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' +
                        '</svg>' +
                    '</div>' +
                    '<div class="menu-edit-list__rename selector">' +
                        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 18" fill="none"><use xlink:href="#sprite-edit"></use></svg>' +
                    '</div>' +
                '</div>');
                item.find('.menu-edit-list__icon').append(icon);
                item.data('btnId', btnId);
                item.find('.move-up').on('hover:enter', function () {
                    var prev = item.prev();
                    if (prev.length) {
                        item.insertBefore(prev);
                        saveColorButtonOrder(color, list);
                    }
                });
                item.find('.move-down').on('hover:enter', function () {
                    var next = item.next();
                    if (next.length) {
                        item.insertAfter(next);
                        saveColorButtonOrder(color, list);
                    }
                });
                item.find('.menu-edit-list__rename').on('hover:enter', function () {
                    var currentName = getButtonDisplayName(btn, allButtonsOriginal).replace(/<[^>]*>/g, '');
                    Lampa.Modal.close();
                    setTimeout(function () {
                        Lampa.Input.edit({
                            free: true,
                            title: 'Новое название кнопки',
                            nosave: true,
                            value: currentName,
                            nomic: true,
                            placeholder: 'Оставьте пустым для удаления текста'
                        }, function (newName) {
                            if (newName !== null) {
                                var renamedButtons = getRenamedButtons();
                                renamedButtons[btnId] = newName.trim();
                                setRenamedButtons(renamedButtons);
                                Lampa.Noty.show('Кнопка переименована');
                            }
                            openColorEditDialog(color);
                        });
                    }, 100);
                });
                list.append(item);
            }
        });
        Lampa.Modal.open({
            title: 'Порядок кнопок в цвете',
            html: list,
            size: 'small',
            scroll_to_center: true,
            onBack: function () {
                Lampa.Modal.close();
                updateColorIcon(color);
                openEditor(currentContainer, currentFocusedButtonId, currentPageName);
            }
        });
    }
    function saveColorButtonOrder(color, list) {
        var newOrder = [];
        list.find('.menu-edit-list__item').each(function () {
            var btnId = $(this).data('btnId');
            newOrder.push(btnId);
        });

        color.buttons = newOrder;

        var colors = getColors();
        for (var i = 0; i < colors.length; i++) {
            if (colors[i].id === color.id) {
                colors[i].buttons = newOrder;
                break;
            }
        }
        setColors(colors);

        updateColorIcon(color);
    }
    function updateColorIcon(color) {
        if (!color.buttons || color.buttons.length === 0) return;

        var colorBtn = currentContainer.find('.button--color[data-color-id="' + color.id + '"]');
        if (colorBtn.length) {
            var firstBtnId = color.buttons[0];
            var firstBtn = findButton(firstBtnId);

            if (firstBtn) {
                var iconElement = firstBtn.find('svg').first();
                if (iconElement.length) {
                    var btnIcon = iconElement.clone();
                    colorBtn.find('svg').replaceWith(btnIcon);
                }
            } else {
                var defaultIcon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
                    '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>' +
                    '</svg>';
                colorBtn.find('svg').replaceWith(defaultIcon);
            }
        }
    }
    function createColor(name, buttonIds) {
        var colors = getColors();
        var color = {
            id: 'color_' + Date.now(),
            name: name,
            buttons: buttonIds
        };
        colors.push(color);
        setColors(colors);
        return color;
    }
    function deleteColor(colorId) {
        var colors = getColors();
        colors = colors.filter(function (f) { return f.id !== colorId; });
        setColors(colors);
    }
    function reorderButtons(container) {
        var targetContainer = container.find('.full-start-new__buttons');
        if (!targetContainer.length) return false;

        currentContainer = container;
        lastCardContainer = container;

        // Это свежее открытие карточки (постер фильма/сериала)?
        var isNewCard = !container.data('btns-opened');
        container.data('btns-opened', true);

        // ФИКС: помним, где стоял фокус до пересборки
        var preferredFocusId = null;
        var $curFocus = targetContainer.find('.full-start__button.focus').first();
        if ($curFocus.length && document.contains($curFocus[0])) preferredFocusId = getButtonId($curFocus);

        // ФИКС: 'button--edit-order' — не селектор (второй аргумент find() это context).
        // Было: container.find('button--edit-order', 'button--color', 'button--play').remove();
        container.find('.button--edit-order').remove();

        setTimeout(function () {
            var categories = categorizeButtons(container);

            var allButtons = []
                .concat(categories.online)
                .concat(categories.torrent)
                .concat(categories.trailer)
                .concat(categories.rating)
                .concat(categories.favorite)
                .concat(categories.subscribe)
                .concat(categories.book)
                .concat(categories.reaction)
                .concat(categories.other);
            allButtons = sortByCustomOrder(allButtons);
            if (allButtonsOriginal.length === 0) {
                allButtons.forEach(function (btn) {
                    allButtonsOriginal.push(btn.clone(true, true));
                });
            }
            allButtons = mergeOriginalButtons(allButtons);
            allButtons = sortByCustomOrder(allButtons);
            allButtonsCache = allButtons;

            var colors = getColors();
            var buttonsInColors = [];
            colors.forEach(function (color) {
                buttonsInColors = buttonsInColors.concat(color.buttons);
            });
            var filteredButtons = allButtons.filter(function (btn) {
                return buttonsInColors.indexOf(getButtonId(btn)) === -1;
            });
            currentButtons = filteredButtons;
            applyHiddenButtons(filteredButtons);
            applyButtonDisplayModes(filteredButtons);
            // ФИКС: было targetContainer.children().detach() — это уносило кнопки
            // «Продолжить просмотр» и кнопки других плагинов. Теперь убираем только свои.
            detachManagedButtons(container);

            var visibleButtons = [];
            var itemOrder = getItemOrder();

            applyRenamedButtons(allButtons);
            applyButtonDisplayModes(allButtons);

            if (itemOrder.length > 0) {
                var addedColors = [];
                var addedButtons = [];

                itemOrder.forEach(function (item) {
                    if (item.type === 'color') {
                        var color = colors.find(function (f) { return f.id === item.id; });
                        if (color) {
                            var colorBtn = createColorButton(color);
                            targetContainer.append(colorBtn);
                            visibleButtons.push(colorBtn);
                            addedColors.push(color.id);
                        }
                    } else if (item.type === 'button') {
                        var btn = filteredButtons.find(function (b) { return getButtonId(b) === item.id; });
                        if (btn && !btn.hasClass('hidden')) {
                            targetContainer.append(btn);
                            visibleButtons.push(btn);
                            addedButtons.push(getButtonId(btn));
                        }
                    }
                });

                filteredButtons.forEach(function (btn) {
                    var btnId = getButtonId(btn);
                    if (addedButtons.indexOf(btnId) === -1 && !btn.hasClass('hidden')) {
                        var insertBefore = null;
                        var btnType = getButtonType(btn);
                        var typeOrder = ['online', 'torrent', 'trailer', 'rating', 'favorite', 'subscribe', 'book', 'reaction', 'other'];
                        var btnTypeIndex = typeOrder.indexOf(btnType);
                        if (btnTypeIndex === -1) btnTypeIndex = 999;

                        if (btnId === 'modss_online_button' || btnId === 'showy_online_button') {
                            var firstNonPriority = targetContainer.find('.full-start__button').not('.button--edit-order, .button--color').filter(function () {
                                var id = getButtonId($(this));
                                return id !== 'modss_online_button' && id !== 'showy_online_button';
                            }).first();

                            if (firstNonPriority.length) {
                                insertBefore = firstNonPriority;
                            }

                            if (btnId === 'showy_online_button') {
                                var modsBtn = targetContainer.find('.full-start__button').filter(function () {
                                    return getButtonId($(this)) === 'modss_online_button';
                                });
                                if (modsBtn.length) {
                                    insertBefore = modsBtn.next();
                                    if (!insertBefore.length || insertBefore.hasClass('button--edit-order')) {
                                        insertBefore = null;
                                    }
                                }
                            }
                        } else {
                            targetContainer.find('.full-start__button').not('.button--edit-order, .button--color').each(function () {
                                var existingBtn = $(this);
                                var existingId = getButtonId(existingBtn);

                                if (existingId === 'modss_online_button' || existingId === 'showy_online_button') {
                                    return true;
                                }

                                var existingType = getButtonType(existingBtn);
                                var existingTypeIndex = typeOrder.indexOf(existingType);
                                if (existingTypeIndex === -1) existingTypeIndex = 999;

                                if (btnTypeIndex < existingTypeIndex) {
                                    insertBefore = existingBtn;
                                    return false;
                                }
                            });
                        }

                        if (insertBefore && insertBefore.length) {
                            btn.insertBefore(insertBefore);
                        } else {
                            targetContainer.append(btn);
                        }
                        visibleButtons.push(btn);
                    }
                });

                colors.forEach(function (color) {
                    if (addedColors.indexOf(color.id) === -1) {
                        var colorBtn = createColorButton(color);
                        targetContainer.append(colorBtn);
                        visibleButtons.push(colorBtn);
                    }
                });
            } else {
                colors.forEach(function (color) {
                    var colorBtn = createColorButton(color);
                    targetContainer.append(colorBtn);
                    visibleButtons.push(colorBtn);
                });

                filteredButtons.forEach(function (btn) {
                    if (!btn.hasClass('hidden')) {
                        targetContainer.append(btn);
                        visibleButtons.push(btn);
                    }
                });
            }
            var viewmode = getViewMode();
            targetContainer.removeClass('icons-only always-text');
            if (viewmode === 'icons') targetContainer.addClass('icons-only');
            if (viewmode === 'always') targetContainer.addClass('always-text');
            applyButtonAnimation(visibleButtons);

            if (getColoredLogos()) {
                setTimeout(function () {
                    replaceIcons();
                    setupIconObserver();
                }, 100);
            }

            // Строка пересобрана — нормализуем её (в т.ч. кнопки чужих плагинов),
            // проявляем невидимые и возвращаем фокус на видимую кнопку.
            // Только что открыли карточку → фокус на первую кнопку строки
            var forceFirstNow = isNewCard && getFocusFirstOnOpen();

            setTimeout(function () {
                moveForeignToEnd(container);
                normalizeButtonsRow(container);
                removeOrderButtons(container);
                setupButtonsObserver(container);
                setupButtonNavigation(container, forceFirstNow ? null : preferredFocusId, forceFirstNow);

                // v2.3.0: страховка только если фокуса НЕТ НИГДЕ видимого.
                // Раньше условие «фокус не в нашей строке» отбирало фокус даже у
                // кнопки Play, куда пользователь уже успел уйти сам.
                if (forceFirstNow) {
                    setTimeout(function () {
                        try {
                            if (!isCardControllerActive() || overlayOpen() || LONG_PRESS_ACTIVE) return;
                            var f = document.querySelector('.selector.focus');
                            if (f && document.contains(f)) {
                                var r = f.getBoundingClientRect();
                                var s = window.getComputedStyle(f);
                                if (r.width > 1 && r.height > 1 && s.display !== 'none' && s.visibility !== 'hidden') return;
                            }
                            focusFirstButton(container);
                        } catch (e) {}
                    }, 1200);
                }
            }, 100);
        }, 150);
        return true;
    }

    // ========== НАВИГАЦИЯ И ОБНОВЛЕНИЕ ==========
    function setupButtonNavigation(container, preferredFocusId, forceFirst) {
        forceVisible(container);
        removeFocusFromHidden(container);

        // v2.3.0: если карточка не активна — только визуальные правки выше,
        // контроллер и фокус не трогаем (иначе ломается Назад и уводится фокус).
        if (!container || !container.length) return;
        if (!isCardControllerActive() || overlayOpen() || LONG_PRESS_ACTIVE) return;

        var $rowsHere = rowsOf(container);
        var $nowFocus = $rowsHere.find('.full-start__button.focus');
        var focusAlive = $nowFocus.length && !$nowFocus.hasClass('hidden') &&
                         $nowFocus[0].getBoundingClientRect().width > 1;

        // Один критический toggle на пересборку: collectionSet ПЛЮС collectionFocus
        // внутри Lampa идут парой. Без force-тротла фокус не восстанавливался вообще.
        if (!focusAlive) restoreCardController(true);

        // Фокус двигаем в следующем тике — чтобы toggle успел пересобрать коллекцию.
        // (collectionSet сбрасывает фокус — двигать надо строго ПОСЛЕ него, один раз.)
        setTimeout(function () {
            if (!isCardControllerActive() || overlayOpen() || LONG_PRESS_ACTIVE) return;

            var rowNow = container.find('.full-start-new__buttons');
            if (!rowNow.length || !document.contains(rowNow[0])) return;

            // Свежее открытие карточки: фокус — на первую кнопку, всегда.
            if (forceFirst) {
                var $f = firstVisibleButton(container);
                if ($f && $f.length) { setFocusSafe($f, rowNow); return; }
            } else {
                var $focused = rowNow.find('.full-start__button.focus');
                if ($focused.length && !$focused.hasClass('hidden') && $focused[0].getBoundingClientRect().width > 1) return;
            }

            var $target = null;
            if (preferredFocusId) {
                $target = rowNow.find('.full-start__button').filter(function () {
                    return getButtonId($(this)) === preferredFocusId && !$(this).hasClass('hidden');
                }).first();
            }
            if (!$target || !$target.length) {
                $target = firstVisibleButton(container);
            }
            if ($target && $target.length) setFocusSafe($target, rowNow);
        }, 60);
    }

    // v2.3.0: фоновое освежение БЕЗ toggle и фокуса. Раньше здесь был второй
    // setupButtonNavigation параллельно с завершением reorder — два toggle и два
    // перемещения фокуса гонялись друг с другом: фокус «появлялся и исчезал».
    // Владельцем фокуса после пересборки является только setupButtonNavigation
    // из завершения reorder/applyChanges.
    function refreshController() {
        if (!currentContainer) return;

        setTimeout(function () {
            try {
                moveForeignToEnd(currentContainer);
                normalizeButtonsRow(currentContainer);
                setupButtonsObserver(currentContainer);
            } catch (e) {}
        }, 50);
    }

    // ========== ОТКРЫТИЕ РЕДАКТОРА ПО ЗАЖАТИЮ ==========
    var EDITOR_BUSY = false;
    var DEBUG = false;

    function dlog() {
        if (DEBUG) { try { console.log.apply(console, arguments); } catch (e) {} }
    }

    function getShowOrderButton() {
        // Кнопка «Порядок» отключена по умолчанию — долгого зажатия хватает
        return Lampa.Storage.get('buttons_show_order_btn', false) === true;
    }
    function setShowOrderButton(v) {
        Lampa.Storage.set('buttons_show_order_btn', !!v);
    }

    // При открытии карточки фокус — на первую кнопку строки
    function getFocusFirstOnOpen() {
        return Lampa.Storage.get('buttons_focus_first_on_open', true) !== false;
    }
    function setFocusFirstOnOpen(v) {
        Lampa.Storage.set('buttons_focus_first_on_open', !!v);
    }

    // Первая реальная (видимая, неслужебная) кнопка строки
    function firstVisibleButton(container) {
        var rows = rowsOf(container);
        var $found = $();
        if (!rows.length) return $found;

        rows.each(function () {
            // v2.3.0: opacity НЕ проверяем — во время анимации появления она 0,
            // но кнопка уже в коллекции Lampa и фокусируема. Проверяем display/rect.
            var $c = $(this).children('.full-start__button').filter(function () {
                var $b = $(this);
                if ($b.hasClass('hidden')) return false;
                if ($b.hasClass('button--edit-order')) return false;
                if ($b.hasClass('button--play')) return false;
                var st = window.getComputedStyle(this);
                if (st.display === 'none' || st.visibility === 'hidden') return false;
                return this.getBoundingClientRect().width > 1;
            }).first();

            if ($c.length) { $found = $c; return false; }
        });

        return $found;
    }

    function focusFirstButton(container) {
        var $b = firstVisibleButton(container);
        if (!$b.length) return false;
        var $row = rowsOf(container).first();
        return setFocusSafe($b, $row.length ? $row : $b.parent());
    }

    /* Кнопка «Порядок» убрана (зажатию хватает). подчищаем её остатки от прошлых версий. */
    function removeOrderButtons(container) {
        var rows = rowsOf(container);
        if (!rows.length) return;
        rows.find('.button--edit-order').each(function () {
            var $el = $(this);
            if ($el.attr('data-btns-order') === '1' ||
                $el.attr('data-stable-id') === 'button_edit_order' ||
                $el.data('btns-long-ok')) {
                $el.remove();
            }
        });
    }

    // Контейнер карточки: пробуем несколько вариантов на случай разных сборок
    function cardContainerFrom(el) {
        var $el = $(el);
        var candidates = [
            $el.closest('.full-start__body').first(),
            $el.closest('.full-start-new').first(),
            $el.closest('.full-start').first(),
            $el.closest('.full-start-card').first(),
            $el.closest('.activity').first(),
            rowsOf(null).first().parent()
        ];
        for (var i = 0; i < candidates.length; i++) {
            var c = candidates[i];
            if (c && c.length && c.find('.full-start-new__buttons').length) return c;
        }
        var row = rowsOf(null).first();
        return row.length ? row.parent() : null;
    }

    function tryOpenEditor(el, reason) {
        dlog('[BtnsEditor] открытие через', reason, el);
        if (EDITOR_BUSY) { dlog('[BtnsEditor] уже открывается/открыт — пропуск'); return; }

        var container = (lastCardContainer && lastCardContainer.length && document.contains(lastCardContainer[0]))
            ? lastCardContainer
            : cardContainerFrom(el);

        if (!container || !container.length) {
            console.warn('[BtnsEditor] не найден контейнер карточки');
            try { Lampa.Noty.show('Не нашёл карточку для редактора'); } catch (e) {}
            return;
        }

        if (!container.find('.full-start-new__buttons').length) {
            try { Lampa.Noty.show('В карточке нет кнопок'); } catch (e) {}
            return;
        }

        EDITOR_BUSY = true;
        setTimeout(function () { EDITOR_BUSY = false; }, 700);

        try {
            openEditor(container);
        } catch (err) {
            console.error('[BtnsEditor] openEditor error:', err);
            try { Lampa.Noty.show('Ошибка редактора: ' + (err && err.message ? err.message : err)); } catch (e) {}
        }
    }

    /* Способ 1 — ПРЯМОЙ binding на каждой кнопке. Именно так работало в оригинале,
       и именно он срабатывает, если Lampa вызывает hover:long без всплытия. */
    function bindLongDirect(container) {
        var scope = (container && container.length) ? container : $(document);
        scope.find('.full-start__button').addBack('.full-start__button').each(function () {
            var $b = $(this);
            if ($b.data('btns-long-ok')) return;
            $b.data('btns-long-ok', true);
            $b.on('hover:long', function () { tryOpenEditor(this, 'hover:long direct'); });
        });
    }

    /* Способ 2 — делегирование (ловит кнопки, добавленные после нас) */
    function bindLongDelegated(container) {
        if (!container || !container.length) return;
        try {
            container.off('hover:long', '.full-start__button')
                     .on('hover:long', '.full-start__button', function () {
                         tryOpenEditor(this, 'hover:long delegated');
                     });
        } catch (e) {}
        // и на document — на случай, если событие всплывает выше контейнера
        try {
            $(document).off('hover:long', '.full-start__button')
                       .on('hover:long', '.full-start__button', function () {
                           tryOpenEditor(this, 'hover:long document');
                       });
        } catch (e) {}
    }

    /* Способ 3 — собственное долгое нажатие мышью/пальцем/тачпадом.
       Не зависит от модуля hover Lampa вообще. */
    function bindNativeLongPress(container) {
        if (!container || !container.length) return;
        var timer = null, node = null;

        function cancel() {
            clearTimeout(timer);
            timer = null;
            node = null;
            LONG_PRESS_ACTIVE = false;
        }

        // Только один тип событий: иначе pointerdown + touchstart заводят два таймера
        // и обычный тап случайно открывает редактор.
        var hasPointer = !!(window.PointerEvent || ('onpointerdown' in window));
        var downEv = hasPointer ? 'pointerdown' : 'touchstart mousedown';
        var upEv = hasPointer ? 'pointerup pointerleave pointercancel' : 'touchend touchcancel mouseup mouseleave';

        container.on(downEv, '.full-start__button', function () {
            var self = this;
            clearTimeout(timer);
            node = self;
            LONG_PRESS_ACTIVE = true;
            timer = setTimeout(function () {
                if (node === self) {
                    tryOpenEditor(self, 'native longpress');
                    try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) {}
                }
                LONG_PRESS_ACTIVE = false;
            }, 600);
        });

        container.on(upEv, '.full-start__button', cancel);
    }

    /* Способ 4 — видимая кнопка «Порядок» в строке. Гарантированный вход в редактор,
       даже если на конкретном ТВ долгое нажатие не работает в принципе. */
    function createOrderButton() {
        var btn = $('<div class="full-start__button selector button--edit-order" data-btns-order="1" data-stable-id="button_edit_order">' +
            '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
                '<line x1="4" y1="7" x2="20" y2="7"></line>' +
                '<line x1="4" y1="12" x2="15" y2="12"></line>' +
                '<line x1="4" y1="17" x2="10" y2="17"></line>' +
                '<circle cx="18" cy="17" r="2.4"></circle>' +
            '</svg>' +
            '<span>Порядок</span>' +
        '</div>');

        btn.on('hover:enter', function () { tryOpenEditor(this, 'button Порядок'); });
        btn.on('hover:long', function () { tryOpenEditor(this, 'button Порядок long'); });
        return btn;
    }

    function appendOrderButton(container) {
        if (!getShowOrderButton()) return;
        var rows = rowsOf(container);
        if (!rows.length) return;

        rows.each(function () {
            var $row = $(this);
            if ($row.find('.button--edit-order').length) return;
            $row.append(createOrderButton());
        });
    }

    // ========== ИНИЦИАЛИЗАЦИЯ ==========
    function init() {
        var style = $('<style>' +
            '@keyframes button-fade-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }' +

            '.btns-plugin-open .modal .modal__content { max-width: 27.5em !important; width: 27.5em !important; top: 5% !important; margin-left: auto !important; margin-right: auto !important; left: 50% !important; transform: translateX(-50%) !important; position: relative !important; }' +
            '.btns-plugin-open .modal .modal__body { max-height: 78vh !important; overflow-y: auto !important; }' +
            '@media screen and (max-width: 520px) { .btns-plugin-open .modal .modal__content { width: 96vw !important; max-width: 96vw !important; left: 2vw !important; transform: none !important; margin-left: 0 !important; margin-right: 0 !important; } }' +

            // ФИКС 1: кнопка больше не может остаться прозрачной навсегда
            '.full-start-new__buttons .full-start__button { opacity: 1; animation: none; }' +
            '.full-start__button.button-fade { animation: button-fade-in 0.3s ease both; }' +
            '.full-start__button.hidden { display: none !important; }' +

            '.button--color { cursor: pointer; }' +
            '.full-start-new__buttons { ' +
                'display: flex !important; ' +
                'flex-direction: row !important; ' +
                'flex-wrap: wrap !important; ' +
                'gap: 0.5em !important; ' +
            '}' +
            '.full-start-new__buttons.icons-only .full-start__button:not(.button--color):not(.button-mode-2):not(.button-mode-3) span,' +
            '.full-start-new__buttons.icons-only .button--color:not(.button-mode-2):not(.button-mode-3) span {' +
                'display: none !important;' +
            '}' +
            '.full-start-new__buttons.always-text .full-start__button:not(.button-mode-1):not(.button-mode-2) span {' +
                'display: block !important;' +
            '}' +
            '.full-start-new__buttons .full-start__button.button-mode-1 span {' +
                'display: none !important;' +
            '}' +
            '.full-start-new__buttons .full-start__button.button-mode-2 span {' +
                'display: none !important;' +
            '}' +
            '.full-start-new__buttons .full-start__button.button-mode-2.focus span,' +
            '.full-start-new__buttons .full-start__button.button-mode-2.hover span,' +
            '.full-start-new__buttons .full-start__button.button-mode-2:hover span {' +
                'display: inline !important;' +
            '}' +
            '.full-start-new__buttons.icons-only .full-start__button.button-mode-2.focus span,' +
            '.full-start-new__buttons.icons-only .full-start__button.button-mode-2.hover span,' +
            '.full-start-new__buttons.icons-only .full-start__button.button-mode-2:hover span {' +
                'display: inline !important;' +
            '}' +
            '.full-start-new__buttons .full-start__button.button-mode-3 span {' +
                'display: inline !important;' +
            '}' +
            '.colored-logos-switch, .viewmode-switch, .focus-first-switch { background: rgba(100,100,255,0.3); margin: 0 0 1em 0; border-radius: 0.3em; }' +
            '.colored-logos-switch.focus, .viewmode-switch.focus, .focus-first-switch.focus { border: 3px solid rgba(255,255,255,0.8); }' +
            '.button--edit-order { cursor: pointer; }' +
            '.menu-edit-list .viewmode-switch + .colored-logos-switch { margin-top: 0; }' +
            '.menu-edit-list__delete, .menu-edit-list__rename, .menu-edit-list__edit-content { width: 2.4em; height: 2.4em; display: flex; align-items: center; justify-content: center; cursor: pointer; }' +
            '.menu-edit-list__delete svg, .menu-edit-list__rename svg, .menu-edit-list__edit-content svg { width: 1.2em !important; height: 1.2em !important; }' +
            '.menu-edit-list__delete.focus, .menu-edit-list__rename.focus, .menu-edit-list__edit-content.focus { border: 2px solid rgba(255,255,255,0.8); border-radius: 0.3em; }' +
            '.color-item .menu-edit-list__move { margin-right: 0; }' +
            '.color-reset-button { background: rgba(200,100,100,0.3); margin-top: 1em; border-radius: 0.3em; }' +
            '.color-reset-button.focus { border: 3px solid rgba(255,255,255,0.8); }' +
            '.menu-edit-list__toggle.focus { border: 2px solid rgba(255,255,255,0.8); border-radius: 0.3em; }' +
            '.menu-edit-list__display-mode { width: 1.95em; height: 1.95em; display: flex; align-items: center; justify-content: center; cursor: pointer; margin-right: 0.2em; }' +
            '.menu-edit-list__display-mode svg { width: 1.0em !important; height: 1.0em !important; }' +
            '.menu-edit-list__display-mode.focus { border: 2px solid rgba(255,255,255,0.8); border-radius: 0.3em; background: rgba(255,255,255,0.9); }' +
            '.menu-edit-list__display-mode.focus svg { color: #000 !important; }' +
            '.menu-edit-list__display-mode.focus rect { stroke: #000 !important; }' +
            '.menu-edit-list__display-mode.focus text { fill: #000 !important; }' +
            '.menu-edit-list__header { display: flex; align-items: center; padding: 0 0.8em; margin-bottom: 0.5em; opacity: 0.6; font-size: 0.85em; }' +
            '.menu-edit-list__header-spacer { flex: 1; }' +
            '.menu-edit-list__header-move { width: 5.3em; text-align: center; margin-left: 0.3em; }' +
            '.menu-edit-list__header-edit { width: 2.9em; text-align: center; margin-right: -0.3em; }' +
            '.menu-edit-list__header-mode { width: 2.9em; text-align: center; margin-left: 0.2em; }' +
            '.menu-edit-list__header-toggle { width: 2.4em; text-align: center; margin-right: -0.3em; }' +
            '.menu-edit-list__item.item-hidden { opacity: 0.45; filter: grayscale(1); }' +
            '.menu-edit-list__item.item-hidden .menu-edit-list__title { opacity: 0.65; }' +
            '.menu-edit-list__item.item-hidden .menu-edit-list__icon { opacity: 0.55; }' +
            '.button--color.color--no-name { min-width: 3.5em; max-width: 3.5em; justify-content: center; }' +
            '.button--color.color--no-name > span { display: none; }' +
            '.button-empty span { display: none !important; }' +
        '</style>');
        $('body').append(style);

        // Слушаем событие "full" для перехвата рендера карточки
        Lampa.Listener.follow('full', function (e) {
            if (e.type !== 'complite') return;
            var container = e.object.activity.render();
            var targetContainer = container.find('.full-start-new__buttons');
            if (targetContainer.length) {
                targetContainer.addClass('buttons-loading');
            }
            setTimeout(function () {
                try {
                    if (!container.data('buttons-processed')) {
                        container.data('buttons-processed', true);
                        if (reorderButtons(container)) {
                            if (targetContainer.length) {
                                setTimeout(function () {
                                    targetContainer.removeClass('buttons-loading');
                                }, 200);
                                // v2.3.0: refreshController() здесь убран — он дублировал
                                // setupButtonNavigation из завершения reorder и устраивал
                                // гонку двух toggle (фокус мигал и исчезал).
                            }
                        }
                    }
                } catch (err) {
                    if (targetContainer.length) {
                        targetContainer.removeClass('buttons-loading');
                    }
                }
            }, 400);

            // ФИКС v2.1.1: поднятие редактора по зажатию — тремя способами сразу.
            // Делегирование ОДНО не работает в тех сборках Lampa, где hover:long
            // вызывается через triggerHandler (без всплытия) — нужен и прямой binding.
            setTimeout(function () {
                try {
                    bindLongDirect(container);
                    bindLongDelegated(container);
                    bindNativeLongPress(container);
                } catch (e) {
                    console.error('[BtnsEditor] bind hover:long failed', e);
                }
            }, 100);

            // вторая попытка — после пересборки строки редактором
            setTimeout(function () {
                try { bindLongDirect(container); } catch (e) {}
            }, 900);
        });

        // ФИКС: при возврате из онлайн-плагина / плеера / между activity
        // приводим строку и фокус в порядок.
        // ВАЖНО: вмешиваемся ТОЛЬКО если фокус сейчас отсутствует либо стоит
        // в нашей строке кнопок — иначе можно украсть фокус у чужой активности.
        Lampa.Listener.follow('activity', function (e) {
            if (e.type !== 'start' && e.type !== 'complite') return;
            setTimeout(function () {
                try {
                    if (overlayOpen()) return;
                    var rows = $('.full-start-new__buttons');
                    if (!rows.length) return;

                    var $focused = $(document.querySelector('.selector.focus'));
                    if ($focused.length && $focused.closest('.full-start-new__buttons').length === 0) return;

                    normalizeButtonsRow(null);
                    forceVisible(null);
                    removeFocusFromHidden(null);

                    var $btnFocus = rows.find('.full-start__button.focus');
                    if (!$btnFocus.length || $btnFocus.hasClass('hidden') || $btnFocus[0].getBoundingClientRect().width < 2) {
                        setupButtonNavigation(lastCardContainer || rows.first().parent(), null);
                    }
                } catch (err) {}
            }, 350);
        });

        startFocusWatchdog();
    }

    // ========== ЭКСПОРТ ФУНКЦИИ ДЛЯ ВНЕШНЕГО ВЫЗОВА ==========
    window.openButtonEditor = function () {
        var activeCard = $('.full-start-card.active, .full-start-card.focus, .activity-container .active');
        if (!activeCard.length) {
            var row = $('.full-start-new__buttons').first();
            if (row.length) activeCard = row.parent();
        }
        if (activeCard && activeCard.length) {
            tryOpenEditor(activeCard[0], 'window.openButtonEditor');
        } else {
            Lampa.Noty.show('Откройте карточку контента');
        }
    };

    window.cardButtonsEditor = {
        open: window.openButtonEditor,

        // Ручной вызов «починить фокус» — можно повесить на любую кнопку/жест
        repairFocus: function () {
            normalizeButtonsRow(null);
            forceVisible(null);
            removeFocusFromHidden(null);
            setupButtonNavigation(currentContainer || $('.full-start-new__buttons').first().parent(), null);
        },

        // Заново навесить долгое нажатие (если кнопки пересобрал другой плагин)
        rebind: function () {
            bindLongDirect(lastCardContainer);
            bindLongDelegated(lastCardContainer);
            bindNativeLongPress(lastCardContainer);
            removeOrderButtons(lastCardContainer);
            return 'обработчики перенавешены';
        },

        // Поставить фокус на первую кнопку текущей карточки вручную
        focusFirst: function () {
            return focusFirstButton(lastCardContainer) ? 'готово' : 'не вышло (карточка не активна или кнопок нет)';
        },

        // Диагностика: что видит плагин
        info: function () {
            var rows = rowsOf(null);
            return {
                rows_found: rows.length,
                buttons_in_row: rows.find('.full-start__button').length,
                managed: rows.find('.full-start__button').filter(function () {
                    return isManagedButton($(this));
                }).length,
                foreign: rows.find('.full-start__button').filter(function () {
                    return !isManagedButton($(this));
                }).map(function () { return (this.className || '').replace(/full-start__button\s*/g, ''); }),
                long_bound: rows.find('.full-start__button').filter(function () {
                    return !!$(this).data('btns-long-ok');
                }).length,
                order_btn: rows.find('.button--edit-order').length,
                watchdog: !!window.__btnsFocusWatchdog,
                editor_busy: EDITOR_BUSY,
                controller: cardControllerName(),
                focus_visible: (function () {
                    var f = document.querySelector('.selector.focus');
                    if (!f || !document.contains(f)) return 'none';
                    var r = f.getBoundingClientRect();
                    return (r.width > 1 ? 'yes' : 'zero-rect') + ' ' + (f.className || '').slice(0, 60);
                })()
            };
        },

        set debug(on) { DEBUG = !!on; console.log('[BtnsEditor] debug =', DEBUG); },
        get debug() { return DEBUG; }
    };

    // Если карточка уже открыта до готовности Lampa — подхватим её
    setTimeout(function () {
        try {
            if (!document.querySelector('.full-start-new__buttons')) return;
            bindLongDelegated($(document.body));
            bindNativeLongPress($(document.body));
            bindLongDirect(null);
            removeOrderButtons(null);
        } catch (e) {}
    }, 3000);

    // Не выходим навсегда, если Lampa ещё не готова на момент загрузки скрипта
    function bootWhenReady(cb) {
        if (typeof Lampa !== 'undefined' && typeof $ !== 'undefined') { cb(); return; }

        var tries = 0;
        var t = setInterval(function () {
            tries++;
            if (typeof Lampa !== 'undefined' && typeof $ !== 'undefined') {
                clearInterval(t);
                console.log('[BtnsEditor] Lampa подоспела — запускаю плагин');
                cb();
            } else if (tries > 60) {
                clearInterval(t);
                console.warn('[BtnsEditor] Lampa не найдена за 30с — плагин не запущен.');
            }
        }, 500);
    }

    bootWhenReady(init);

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {};
    }
})();
