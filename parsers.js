
(function () {
    'use strict';

    if (window.plugin_lmepublictorr_ready) return;
    window.plugin_lmepublictorr_ready = true;

    var STORAGE_KEY = 'lme_url_two';
    var CUSTOM_KEY = 'lme_parser_custom_v1';
    var HIDDEN_KEY = 'lme_parser_hidden_v1';
    var HEALTH_KEY = 'lme_parser_health';
    var NO_PARSER_ID = 'no_parser';

    var parsersInfo = [
        { id: 'lampa_app', name: 'Lampa.app', settings: { url: 'lampa.app', key: '', parser_torrent_type: 'jackett' } },
        { id: 'jacred_viewbox_dev', name: 'Viewbox', settings: { url: 'jacred.viewbox.dev', key: 'viewbox', parser_torrent_type: 'jackett' } },
        { id: 'unknown', name: 'Unknown', settings: { url: '188.119.113.252:9117', key: '1', parser_torrent_type: 'jackett' } },
        { id: 'trs_my_to', name: 'Trs.my.to', settings: { url: 'trs.my.to:9118', key: '', parser_torrent_type: 'jackett' } },
        { id: 'jacred_my_to', name: 'Jacred.my.to', settings: { url: 'jacred.my.to', key: '', parser_torrent_type: 'jackett' } },
        { id: 'jacred', name: 'Jac.red', settings: { url: 'jac.red', key: '', parser_torrent_type: 'jackett' } },
        { id: 'JaCred_su', name: 'JacRed.su', settings: { url: 'jacred.su', key: '', parser_torrent_type: 'jackett' } },
        { id: 'jac_red_ru', name: 'jac-red.ru', settings: { url: 'jac-red.ru', key: '', parser_torrent_type: 'jackett' } }
    ];

    var STATUS = {
        ok: 'ok',
        authError: 'auth_error',
        networkError: 'network_error',
        unknown: 'unknown',
        checking: 'checking'
    };

    var cache = { data: {}, TTL: 10 * 60 * 1000 };

    function tr(key) {
        return Lampa.Lang.translate(key);
    }

    function translate() {
        Lampa.Lang.add({
            lme_parser: { ru: 'Каталог парсеров', en: 'Parsers catalog', uk: 'Каталог парсерів', zh: '解析器目录' },
            lme_parser_description: { ru: 'Выберите парсер или добавьте свой. Доступно: ', en: 'Select a parser or add your own. Available: ', uk: 'Виберіть парсер або додайте власний. Доступно: ', zh: '选择或添加解析器。可用：' },
            lme_parser_current: { ru: 'Текущий выбор:', en: 'Current selection:', uk: 'Поточний вибір:', zh: '当前选择：' },
            lme_parser_selected: { ru: 'Выбрано', en: 'Selected', uk: 'Обрано', zh: '已选择' },
            lme_parser_refresh: { ru: 'Обновить проверку', en: 'Refresh check', uk: 'Оновити перевірку', zh: '刷新检测' },
            lme_parser_none: { ru: 'Не выбран', en: 'Not selected', uk: 'Не вибрано', zh: '未选择' },
            lme_parser_health: { ru: 'Индикация состояния парсеров', en: 'Parser health indicator', uk: 'Індикація стану парсерів', zh: '解析器状态指示' },
            lme_parser_status_ok: { ru: 'Доступен', en: 'Available', uk: 'Доступний', zh: '可用' },
            lme_parser_status_auth: { ru: 'Ошибка ключа', en: 'Auth error', uk: 'Помилка ключа', zh: '密钥错误' },
            lme_parser_status_network: { ru: 'Недоступен', en: 'Unavailable', uk: 'Недоступний', zh: '不可用' },
            lme_parser_status_unknown: { ru: 'Не проверен', en: 'Unchecked', uk: 'Не перевірено', zh: '未检查' },
            lme_parser_status_checking: { ru: 'Проверка...', en: 'Checking...', uk: 'Перевірка...', zh: '检查中...' },
            lme_parser_add: { ru: '＋ Добавить свой парсер', en: '＋ Add custom parser', uk: '＋ Додати власний парсер', zh: '＋ 添加自定义解析器' },
            lme_parser_hide: { ru: 'Скрыть', en: 'Hide', uk: 'Приховати', zh: '隐藏' },
            lme_parser_show: { ru: 'Показать скрытые', en: 'Show hidden', uk: 'Показати приховані', zh: '显示隐藏项' },
            lme_parser_unhide: { ru: 'Вернуть', en: 'Restore', uk: 'Повернути', zh: '恢复' },
            lme_parser_delete: { ru: 'Удалить', en: 'Delete', uk: 'Видалити', zh: '删除' },
            lme_parser_name: { ru: 'Название', en: 'Name', uk: 'Назва', zh: '名称' },
            lme_parser_url: { ru: 'Ссылка / адрес парсера', en: 'Parser URL / address', uk: 'Посилання / адреса парсера', zh: '解析器地址' },
            lme_parser_key: { ru: 'API-ключ (если нужен)', en: 'API key (if required)', uk: 'API-ключ (якщо потрібен)', zh: 'API密钥（如需要）' },
            lme_parser_type: { ru: 'Тип: jackett или prowlarr', en: 'Type: jackett or prowlarr', uk: 'Тип: jackett або prowlarr', zh: '类型：jackett 或 prowlarr' },
            lme_parser_save: { ru: 'Сохранить', en: 'Save', uk: 'Зберегти', zh: '保存' },
            lme_parser_cancel: { ru: 'Отмена', en: 'Cancel', uk: 'Скасувати', zh: '取消' },
            lme_parser_added: { ru: 'Парсер добавлен', en: 'Parser added', uk: 'Парсер додано', zh: '解析器已添加' },
            lme_parser_invalid: { ru: 'Укажите название и корректный адрес парсера', en: 'Enter a name and a valid parser address', uk: 'Вкажіть назву та коректну адресу парсера', zh: '请输入名称和有效地址' },
            lme_parser_confirm_delete: { ru: 'Удалить пользовательский парсер?', en: 'Delete this custom parser?', uk: 'Видалити користувацький парсер?', zh: '删除此自定义解析器？' }
        });
    }

    function getCustomParsers() {
        var list = Lampa.Storage.get(CUSTOM_KEY, []);
        return Array.isArray(list) ? list : [];
    }

    function getHiddenParsers() {
        var list = Lampa.Storage.get(HIDDEN_KEY, []);
        return Array.isArray(list) ? list : [];
    }

    function allParsers() {
        return parsersInfo.concat(getCustomParsers());
    }

    function visibleParsers() {
        var hidden = getHiddenParsers();
        return allParsers().filter(function (parser) {
            return hidden.indexOf(parser.id) === -1;
        });
    }

    function getSelectedParserId() {
        return Lampa.Storage.get(STORAGE_KEY, NO_PARSER_ID);
    }

    function getParserById(id) {
        return allParsers().find(function (parser) { return parser.id === id; });
    }

    function getProtocol() {
        if (Lampa.Utils && typeof Lampa.Utils.protocol === 'function') return Lampa.Utils.protocol();
        return location.protocol === 'https:' ? 'https://' : 'http://';
    }

    function createHealthCheckUrl(parser) {
        if (!parser || !parser.settings || !parser.settings.url) return null;
        var settings = parser.settings;
        var type = settings.parser_torrent_type || 'jackett';
        var raw = settings.url;
        var hasProtocol = /^https?:\/\//i.test(raw);
        var base = hasProtocol ? raw.replace(/\/+$/, '') : getProtocol() + raw.replace(/\/+$/, '');
        var apiKey = settings.key || '';
        var path = type === 'prowlarr' ? '/api/v1/health' : '/api/v2.0/indexers/status:healthy/results';
        return base + path + '?apikey=' + encodeURIComponent(apiKey);
    }

    function statusFromXhr(xhr) {
        if (!xhr) return STATUS.networkError;
        if (xhr.status === 200) return STATUS.ok;
        if (xhr.status === 401) return STATUS.authError;
        return STATUS.networkError;
    }

    function checkAlive(parsers, force) {
        var results = {};
        var requests = parsers.map(function (parser) {
            return new Promise(function (resolve) {
                var url = createHealthCheckUrl(parser);
                var id = parser.id || parser.name || 'unknown';
                var cached = cache.data[id + '::' + url];

                if (!force && cached && Date.now() < cached.expiresAt) {
                    results[id] = cached.status;
                    resolve();
                    return;
                }

                if (!url) {
                    results[id] = STATUS.unknown;
                    resolve();
                    return;
                }

                $.ajax({
                    url: url,
                    method: 'GET',
                    timeout: 6000,
                    success: function (response, textStatus, xhr) {
                        var status = statusFromXhr(xhr);
                        results[id] = status;

                        if (xhr && (xhr.status === 200 || xhr.status === 401)) {
                            cache.data[id + '::' + url] = {
                                status: status,
                                expiresAt: Date.now() + cache.TTL
                            };
                        }

                        resolve();
                    },
                    error: function (xhr) {
                        results[id] = statusFromXhr(xhr);
                        resolve();
                    }
                });
            });
        });

        return Promise.all(requests).then(function () {
            return results;
        });
    }

    function applySelectedParser(id) {
        var parser = getParserById(id);
        if (!parser || !parser.settings) return false;

        var settings = parser.settings;
        var type = settings.parser_torrent_type || 'jackett';

        Lampa.Storage.set(type === 'prowlarr' ? 'prowlarr_url' : 'jackett_url', settings.url);
        Lampa.Storage.set(type === 'prowlarr' ? 'prowlarr_key' : 'jackett_key', settings.key || '');
        Lampa.Storage.set('parser_torrent_type', type);

        return true;
    }

    function statusLabel(status) {
        var labels = {};
        labels[STATUS.ok] = 'lme_parser_status_ok';
        labels[STATUS.authError] = 'lme_parser_status_auth';
        labels[STATUS.networkError] = 'lme_parser_status_network';
        labels[STATUS.checking] = 'lme_parser_status_checking';

        return tr(labels[status] || 'lme_parser_status_unknown');
    }

    function applyStatus(item, status) {
        item.removeClass('status-ok status-auth-error status-network-error status-unknown status-checking');

        var cls = {};
        cls[STATUS.ok] = 'status-ok';
        cls[STATUS.authError] = 'status-auth-error';
        cls[STATUS.networkError] = 'status-network-error';
        cls[STATUS.checking] = 'status-checking';

        item.addClass(cls[status] || 'status-unknown');
        item.find('.pubtorr-parser-modal__status').text(statusLabel(status));
    }

    function updateCurrent(modal, id, parsers) {
        var parser = parsers.find(function (item) {
            return item.id === id;
        });

        modal.find('.pubtorr-parser-modal__current-value').text(
            parser ? parser.name : tr('lme_parser_none')
        );
    }

    function updateSettingsLabel(id) {
        var parser = getParserById(id);

        $('.pubtorr-parser-selected').text(
            tr('lme_parser_selected') + ': ' +
            (parser ? parser.name : tr('lme_parser_none'))
        );
    }

    function openAddParser() {
        var html = $('<div class="pubtorr-parser-form">' +
            '<label>' + tr('lme_parser_name') +
            '<input class="pubtorr-input parser-name" type="text" /></label>' +

            '<label>' + tr('lme_parser_url') +
            '<input class="pubtorr-input parser-url" type="text" placeholder="https://example.com" /></label>' +

            '<label>' + tr('lme_parser_key') +
            '<input class="pubtorr-input parser-key" type="text" /></label>' +

            '<label>' + tr('lme_parser_type') +
            '<select class="pubtorr-input parser-type">' +
            '<option value="jackett">Jackett</option>' +
            '<option value="prowlarr">Prowlarr</option>' +
            '</select></label>' +

            '<div class="pubtorr-form-actions">' +
            '<div class="selector pubtorr-parser-action parser-save">' +
            tr('lme_parser_save') + '</div>' +
            '<div class="selector pubtorr-parser-action parser-cancel">' +
            tr('lme_parser_cancel') + '</div></div></div>');

        html.find('.parser-save').on('hover:enter', function () {
            var name = $.trim(html.find('.parser-name').val() || '');
            var url = $.trim(html.find('.parser-url').val() || '');
            var key = $.trim(html.find('.parser-key').val() || '');
            var type = html.find('.parser-type').val() || 'jackett';

            if (!name || !url ||
                !/^(https?:\/\/)?[a-z0-9.-]+(?::\d+)?(?:\/.*)?$/i.test(url)) {
                if (Lampa.Noty) Lampa.Noty.show(tr('lme_parser_invalid'));
                return;
            }

            url = url.replace(/\/+$/, '');

            var custom = getCustomParsers();
            var id = 'custom_' + Date.now().toString(36);

            custom.push({
                id: id,
                name: name,
                settings: {
                    url: url,
                    key: key,
                    parser_torrent_type: type
                }
            });

            Lampa.Storage.set(CUSTOM_KEY, custom);

            Lampa.Modal.close();
            openParserModal();

            if (Lampa.Noty) Lampa.Noty.show(tr('lme_parser_added'));
        });

        html.find('.parser-cancel').on('hover:enter', function () {
            Lampa.Modal.close();
            openParserModal();
        });

        Lampa.Modal.open({
            title: tr('lme_parser_add'),
            html: html,
            size: 'medium',
            onBack: function () {
                Lampa.Modal.close();
                openParserModal();
            }
        });
    }

    function openParserModal(showHidden) {
        var hidden = getHiddenParsers();

        var parsers = showHidden
            ? allParsers().filter(function (p) {
                return hidden.indexOf(p.id) !== -1;
            })
            : visibleParsers();

        var selectedId = getSelectedParserId();

        var modal = $('<div class="pubtorr-parser-modal">' +
            '<div class="pubtorr-parser-modal__head">' +
            '<div class="pubtorr-parser-modal__current">' +
            '<div class="pubtorr-parser-modal__current-label">' +
            tr('lme_parser_current') + '</div>' +
            '<div class="pubtorr-parser-modal__current-value"></div>' +
            '</div>' +

            '<div class="pubtorr-parser-modal__actions">' +
            '<div class="selector pubtorr-parser-action parser-refresh">' +
            tr('lme_parser_refresh') + '</div>' +
            '</div></div>' +

            '<div class="pubtorr-parser-modal__tools">' +
            '<div class="selector pubtorr-parser-action parser-add">' +
            tr('lme_parser_add') + '</div>' +

            '<div class="selector pubtorr-parser-action parser-hidden">' +
            (showHidden ? tr('lme_parser_cancel') : tr('lme_parser_show')) +
            '</div></div>' +

            '<div class="pubtorr-parser-modal__list"></div>' +

            '<div class="pubtorr-parser-modal__legend">' +
            '<span class="status-ok">' + tr('lme_parser_status_ok') + '</span>' +
            '<span class="status-auth-error">' + tr('lme_parser_status_auth') + '</span>' +
            '<span class="status-network-error">' + tr('lme_parser_status_network') + '</span>' +
            '<span class="status-unknown">' + tr('lme_parser_status_unknown') + '</span>' +
            '</div></div>');

        var list = modal.find('.pubtorr-parser-modal__list');

        function renderList() {
            list.empty();

            if (!showHidden) {
                var none = $('<div class="pubtorr-parser-modal__item selector status-unknown" data-parser-id="' +
                    NO_PARSER_ID + '">' +
                    '<div class="pubtorr-parser-modal__name">' +
                    tr('lme_parser_none') + '</div>' +
                    '<div class="pubtorr-parser-modal__status"></div></div>');

                none.on('hover:enter', function () {
                    Lampa.Storage.set(STORAGE_KEY, NO_PARSER_ID);
                    updateCurrent(modal, NO_PARSER_ID, []);
                    updateSettingsLabel(NO_PARSER_ID);
                });

                list.append(none);
            }

            parsers.forEach(function (parser) {
                var item = $('<div class="pubtorr-parser-modal__item selector status-unknown" data-parser-id="' +
                    parser.id + '">' +
                    '<div class="pubtorr-parser-modal__info">' +
                    '<div class="pubtorr-parser-modal__name"></div>' +
                    '<div class="pubtorr-parser-modal__address"></div>' +
                    '</div>' +
                    '<div class="pubtorr-parser-modal__status"></div>' +
                    '<div class="pubtorr-parser-modal__manage"></div>' +
                    '</div>');

                item.find('.pubtorr-parser-modal__name').text(parser.name);
                item.find('.pubtorr-parser-modal__address').text(parser.settings.url);

                if (showHidden) {
                    var restore = $('<span class="selector parser-inline-action">' +
                        tr('lme_parser_unhide') + '</span>');

                    restore.on('hover:enter', function () {
                        var arr = getHiddenParsers().filter(function (id) {
                            return id !== parser.id;
                        });

                        Lampa.Storage.set(HIDDEN_KEY, arr);
                        Lampa.Modal.close();
                        openParserModal(false);
                    });

                    item.find('.pubtorr-parser-modal__manage').append(restore);
                } else {
                    var hide = $('<span class="selector parser-inline-action">' +
                        tr('lme_parser_hide') + '</span>');

                    hide.on('hover:enter', function () {
                        var arr = getHiddenParsers();

                        if (arr.indexOf(parser.id) === -1) arr.push(parser.id);

                        Lampa.Storage.set(HIDDEN_KEY, arr);

                        if (getSelectedParserId() === parser.id) {
                            Lampa.Storage.set(STORAGE_KEY, NO_PARSER_ID);
                        }

                        Lampa.Modal.close();
                        openParserModal(false);
                    });

                    item.find('.pubtorr-parser-modal__manage').append(hide);

                    if (parser.id.indexOf('custom_') === 0) {
                        var del = $('<span class="selector parser-inline-action parser-delete">' +
                            tr('lme_parser_delete') + '</span>');

                        del.on('hover:enter', function () {
                            var arr = getCustomParsers().filter(function (p) {
                                return p.id !== parser.id;
                            });

                            Lampa.Storage.set(CUSTOM_KEY, arr);

                            if (getSelectedParserId() === parser.id) {
                                Lampa.Storage.set(STORAGE_KEY, NO_PARSER_ID);
                            }

                            Lampa.Modal.close();
                            openParserModal(false);
                        });

                        item.find('.pubtorr-parser-modal__manage').append(del);
                    }

                    item.on('hover:enter', function () {
                        Lampa.Storage.set(STORAGE_KEY, parser.id);
                        updateCurrent(modal, parser.id, parsers);
                        updateSettingsLabel(parser.id);
                        applySelectedParser(parser.id);

                        list.find('.pubtorr-parser-modal__item').removeClass('is-selected');
                        item.addClass('is-selected');
                    });
                }

                if (parser.id === selectedId) item.addClass('is-selected');

                list.append(item);
            });
        }

        renderList();
        updateCurrent(modal, selectedId, allParsers());

        modal.find('.parser-add').on('hover:enter', function () {
            Lampa.Modal.close();
            openAddParser();
        });

        modal.find('.parser-hidden').on('hover:enter', function () {
            Lampa.Modal.close();
            openParserModal(!showHidden);
        });

        modal.find('.parser-refresh').on('hover:enter', function () {
            runChecks(true);
        });

        Lampa.Modal.open({
            title: tr('lme_parser'),
            html: modal,
            size: 'medium',
            scroll_to_center: true,
            select: list.find('.pubtorr-parser-modal__item').first(),
            onBack: function () {
                Lampa.Modal.close();
                Lampa.Controller.toggle('settings_component');
            }
        });

        function runChecks(force) {
            var healthEnabled = Lampa.Storage.get(HEALTH_KEY, true);

            if (!healthEnabled || showHidden) return;

            var checkList = parsers.slice();

            checkList.forEach(function (parser) {
                var item = list.find('[data-parser-id="' + parser.id + '"]');
                applyStatus(item, STATUS.checking);
            });

            checkAlive(checkList, force).then(function (map) {
                checkList.forEach(function (parser) {
                    var item = list.find('[data-parser-id="' + parser.id + '"]');

                    if (item.length) {
                        applyStatus(item, map[parser.id] || STATUS.unknown);
                    }
                });
            });
        }

        runChecks(false);
    }

    function parserSetting() {
        Lampa.SettingsApi.addParam({
            component: 'parser',

            param: {
                name: 'lme_parser_manage',
                type: 'button'
            },

            field: {
                name: tr('lme_parser'),
                description: tr('lme_parser_description') +
                    visibleParsers().length +
                    '<div class="pubtorr-parser-selected"></div>'
            },

            onChange: function () {
                openParserModal(false);
            },

            onRender: function (item) {
                updateSettingsLabel(getSelectedParserId());

                setTimeout(function () {
                    var parserUse = $('div[data-name="parser_use"]').first();

                    if (parserUse.length) item.insertAfter(parserUse);

                    if (Lampa.Storage.field('parser_use')) {
                        item.show();
                    } else {
                        item.hide();
                    }
                });
            }
        });

        Lampa.SettingsApi.addParam({
            component: 'parser',

            param: {
                name: HEALTH_KEY,
                type: 'trigger',
                'default': true
            },

            field: {
                name: tr('lme_parser_health')
            },

            onRender: function (item) {
                setTimeout(function () {
                    var manage = $('div[data-name="lme_parser_manage"]').first();

                    if (manage.length) item.insertAfter(manage);

                    if (Lampa.Storage.field('parser_use')) {
                        item.show();
                    } else {
                        item.hide();
                    }
                });
            }
        });
    }

    function add() {
        translate();

        Lampa.Template.add('pubtorr_style', '<style>' +
            '.pubtorr-parser-modal{display:flex;flex-direction:column;gap:1em}' +
            '.pubtorr-parser-modal__head,.pubtorr-parser-modal__tools,.pubtorr-form-actions{display:flex;align-items:center;justify-content:space-between;gap:.7em;flex-wrap:wrap}' +
            '.pubtorr-parser-modal__current-label{font-size:.9em;opacity:.7}' +
            '.pubtorr-parser-modal__current-value{font-size:1.1em}' +
            '.pubtorr-parser-action,.parser-inline-action{padding:.55em .85em;border-radius:.6em;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16)}' +
            '.pubtorr-parser-action.focus,.parser-inline-action.focus{border-color:#fff}' +
            '.pubtorr-parser-modal__list{display:flex;flex-direction:column;gap:.55em}' +
            '.pubtorr-parser-modal__item{position:relative;display:flex;align-items:center;justify-content:space-between;gap:.8em;flex-wrap:wrap;padding:.8em 1em .8em 1.8em;border-radius:.7em;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}' +
            '.pubtorr-parser-modal__item:before{content:"";position:absolute;left:.8em;top:50%;width:.55em;height:.55em;border-radius:50%;background:var(--parser-status,#888);transform:translateY(-50%)}' +
            '.pubtorr-parser-modal__item.is-selected,.pubtorr-parser-modal__item.focus{border-color:#fff}' +
            '.pubtorr-parser-modal__info{display:flex;flex-direction:column;gap:.2em;min-width:8em;flex:1}' +
            '.pubtorr-parser-modal__name{font-size:1em}' +
            '.pubtorr-parser-modal__address,.pubtorr-parser-modal__status{font-size:.78em;opacity:.65;overflow-wrap:anywhere}' +
            '.pubtorr-parser-modal__manage{display:flex;gap:.45em;flex-wrap:wrap}' +
            '.parser-inline-action{font-size:.8em;padding:.35em .55em}' +
            '.parser-delete{color:#ff7777}' +
            '.pubtorr-parser-modal__legend{display:flex;gap:.7em 1em;flex-wrap:wrap;font-size:.8em;opacity:.7}' +
            '.pubtorr-parser-modal__legend span:before{content:"";display:inline-block;width:.5em;height:.5em;border-radius:50%;margin-right:.4em;background:var(--parser-status,#888)}' +
            '.status-ok{--parser-status:#19c37d}' +
            '.status-auth-error{--parser-status:#ff4d4f}' +
            '.status-network-error{--parser-status:#ff4d4f}' +
            '.status-unknown{--parser-status:#888}' +
            '.status-checking{--parser-status:#f5a623}' +
            '.pubtorr-parser-form{display:flex;flex-direction:column;gap:.8em}' +
            '.pubtorr-parser-form label{display:flex;flex-direction:column;gap:.35em;font-size:.9em}' +
            '.pubtorr-input{width:100%;box-sizing:border-box;padding:.7em;border-radius:.45em;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);color:inherit;font:inherit}' +
            '.pubtorr-form-actions{justify-content:flex-start}' +
            '.pubtorr-form-actions .pubtorr-parser-action{min-width:6em;text-align:center}' +
            '</style>');

        $('body').append(Lampa.Template.get('pubtorr_style', {}, true));

        parserSetting();
    }

    Lampa.Platform.tv();

    if (window.appready) {
        add();
    } else {
        Lampa.Listener.follow('app', function (event) {
            if (event.type === 'ready') add();
        });
    }
})();
