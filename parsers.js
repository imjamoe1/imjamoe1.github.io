(function () {
    'use strict';

    function translate() {
      Lampa.Lang.add({
        lme_parser: { ru: 'Каталог парсеров', en: 'Parsers catalog', uk: 'Каталог парсерів', zh: '解析器目录' },
        lme_parser_description: { ru: 'Выберите парсер или добавьте свой. Доступно: ', en: 'Select a parser or add your own. Available: ', uk: 'Виберіть парсер або додайте власний. Доступно: ', zh: '选择或添加解析器。可用：' },
        lme_parser_current: { ru: 'Текущий выбор:', en: 'Current selection:', uk: 'Поточний вибір:', zh: '当前选择：' },
        lme_parser_selected: { ru: 'Выбрано', en: 'Selected', uk: 'Обрано', zh: '已选择' },
        lme_parser_refresh: { ru: 'Обновить проверку', en: 'Refresh check', uk: 'Оновити перевірку', zh: '刷新检测' },
        lme_parser_none: { ru: 'Не выбран', en: 'Not selected', uk: 'Не вибрано', zh: '未选择' },
        lme_parser_none_description: { ru: 'Без активного парсера', en: 'No active parser', uk: 'Без активного парсера', zh: '未启用解析器' },
        lme_parser_health: { ru: 'Индикация состояния парсеров', en: 'Parser health indicator', uk: 'Індикація стану парсерів', zh: '解析器状态指示' },
        lme_parser_status_ok: { ru: 'Доступен', en: 'Available', uk: 'Доступний', zh: '可用' },
        lme_parser_status_auth: { ru: 'Ошибка ключа', en: 'Auth error', uk: 'Помилка ключа', zh: '密钥错误' },
        lme_parser_status_network: { ru: 'Недоступен', en: 'Unavailable', uk: 'Недоступний', zh: '不可用' },
        lme_parser_status_unknown: { ru: 'Не проверен', en: 'Unchecked', uk: 'Не перевірено', zh: '未检查' },
        lme_parser_status_checking: { ru: 'Проверка...', en: 'Checking...', uk: 'Перевірка...', zh: '检查中...' },
        lme_parser_add: { ru: '＋ Добавить свой парсер', en: '＋ Add custom parser', uk: '＋ Додати власний парсер', zh: '＋ 添加自定义解析器' },
        lme_parser_delete: { ru: 'Удалить', en: 'Delete', uk: 'Видалити', zh: '删除' },
        lme_parser_show: { ru: 'Показать удалённые', en: 'Show deleted', uk: 'Показати видалені', zh: '显示已删除' },
        lme_parser_unhide: { ru: 'Вернуть', en: 'Restore', uk: 'Повернути', zh: '恢复' },
        lme_parser_name: { ru: 'Название', en: 'Name', uk: 'Назва', zh: '名称' },
        lme_parser_url: { ru: 'Ссылка / адрес парсера', en: 'Parser URL / address', uk: 'Посилання / адреса парсера', zh: '解析器地址' },
        lme_parser_key: { ru: 'API-ключ (если нужен)', en: 'API key (if required)', uk: 'API-ключ (якщо потрібен)', zh: 'API密钥（如需要）' },
        lme_parser_type: { ru: 'Тип: jackett или prowlarr', en: 'Type: jackett or prowlarr', uk: 'Тип: jackett або prowlarr', zh: '类型：jackett 或 prowlarr' },
        lme_parser_save: { ru: 'Сохранить', en: 'Save', uk: 'Зберегти', zh: '保存' },
        lme_parser_cancel: { ru: 'Отмена', en: 'Cancel', uk: 'Скасувати', zh: '取消' },
        lme_parser_added: { ru: 'Парсер добавлен', en: 'Parser added', uk: 'Парсер додано', zh: '解析器已添加' },
        lme_parser_invalid: { ru: 'Укажите название и корректный адрес парсера', en: 'Enter a name and a valid parser address', uk: 'Вкажіть назву та коректну адресу парсера', zh: '请输入名称和有效地址' },
        lme_pubtorr: { ru: 'Каталог TorrServer', en: 'TorrServer catalog', uk: 'Каталог TorrServer', zh: '解析器目录' },
        lme_pubtorr_description: { ru: 'Бесплатные серверы от проекта LME', en: 'Free servers from the LME project', uk: 'Безкоштовні сервери від проєкту LME', zh: '来自 LME 项目的免费服务器 ' },
        lme_pubtorr_firstrun: {
          "ru": "Привет! Ты установил плагин LME PubTorr, учти что если стоит Mods's то в разделе парсеров будет ошибка, которая не влияет на работу. Хочешь избавиться - оставь или LME PubTorr или Mods's.",
          "en": "Hello! You have installed the LME PubTorr plugin. Note that if Mods's is enabled, there will be an error in the parsers section that does not affect functionality. If you want to get rid of it, keep either LME PubTorr or Mods's.",
          "uk": "Привіт! Ви встановили плагін LME PubTorr, врахуйте, що якщо активовано Mods's, то в розділі парсерів буде помилка, яка не впливає на роботу. Якщо хочете позбутися - залиште або LME PubTorr, або Mods's.",
          "zh": "你好！你安装了LME PubTorr插件，请注意，如果启用了Mods's，解析器部分将出现错误，但这不会影响功能。如果你想摆脱它，请保留LME PubTorr或Mods's。"
        }
      });
    }
    var Lang = { translate: translate };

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

    var STORAGE_KEY = 'lme_url_two';
    var CUSTOM_KEY = 'lme_parser_custom_v1';
    var DELETED_KEY = 'lme_parser_deleted_v1';
    var HEALTH_KEY = 'lme_parser_health';
    var NO_PARSER_ID = 'no_parser';

    var STATUS = { ok: 'ok', authError: 'auth_error', networkError: 'network_error', unknown: 'unknown', checking: 'checking' };
    var cache = { data: {}, TTL: 10 * 60 * 1000 };

    function getCustomParsers() {
      var list = Lampa.Storage.get(CUSTOM_KEY, []);
      return Array.isArray(list) ? list : [];
    }
    function getDeletedIds() {
      var list = Lampa.Storage.get(DELETED_KEY, []);
      return Array.isArray(list) ? list : [];
    }
    function allParsers() { return parsersInfo.concat(getCustomParsers()); }
    function isDeleted(id) { return getDeletedIds().indexOf(id) !== -1; }
    function visibleParsers() { return allParsers().filter(function (p) { return !isDeleted(p.id); }); }
    function deletedParsers() { return allParsers().filter(function (p) { return isDeleted(p.id); }); }

    function getSelectedParserId() { return Lampa.Storage.get(STORAGE_KEY, NO_PARSER_ID); }
    function getParserById(id) { return allParsers().find(function (p) { return p.id === id; }); }
    function getProtocol() {
      if (Lampa.Utils && typeof Lampa.Utils.protocol === 'function') return Lampa.Utils.protocol();
      return location.protocol === 'https:' ? 'https://' : 'http://';
    }
    function createHealthCheckUrl(parser) {
      if (!parser || !parser.settings || !parser.settings.url) return null;
      var s = parser.settings;
      var type = s.parser_torrent_type || 'jackett';
      var raw = s.url;
      var hasProtocol = /^https?:\/\//i.test(raw);
      var base = hasProtocol ? raw.replace(/\/+$/, '') : getProtocol() + raw.replace(/\/+$/, '');
      var key = s.key || '';
      var path = type === 'prowlarr' ? '/api/v1/health' : '/api/v2.0/indexers/status:healthy/results';
      return base + path + '?apikey=' + encodeURIComponent(key);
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
          if (!force && cached && Date.now() < cached.expiresAt) { results[id] = cached.status; resolve(); return; }
          if (!url) { results[id] = STATUS.unknown; resolve(); return; }
          $.ajax({
            url: url, method: 'GET', timeout: 6000,
            success: function (r, t, xhr) {
              var st = statusFromXhr(xhr);
              results[id] = st;
              if (xhr && (xhr.status === 200 || xhr.status === 401)) cache.data[id + '::' + url] = { status: st, expiresAt: Date.now() + cache.TTL };
              resolve();
            },
            error: function (xhr) { results[id] = statusFromXhr(xhr); resolve(); }
          });
        });
      });
      return Promise.all(requests).then(function () { return results; });
    }

    function applySelectedParser(id) {
      var parser = getParserById(id);
      if (!parser || !parser.settings) return false;
      var s = parser.settings;
      var type = s.parser_torrent_type || 'jackett';
      Lampa.Storage.set(type === 'prowlarr' ? 'prowlarr_url' : 'jackett_url', s.url);
      Lampa.Storage.set(type === 'prowlarr' ? 'prowlarr_key' : 'jackett_key', s.key || '');
      Lampa.Storage.set('parser_torrent_type', type);
      return true;
    }

    function statusClass(status) {
      var map = {};
      map[STATUS.ok] = 'status-ok';
      map[STATUS.authError] = 'status-auth-error';
      map[STATUS.networkError] = 'status-network-error';
      map[STATUS.checking] = 'status-checking';
      return map[status] || 'status-unknown';
    }
    function applyStatus(item, status) {
      item.removeClass('status-ok status-auth-error status-network-error status-unknown status-checking');
      item.addClass(statusClass(status));
    }
    function updateCurrent(modal, id, parsers) {
      var p = parsers.find(function (x) { return x.id === id; });
      modal.find('.pubtorr-parser-modal__current-value').text(p ? p.name : Lampa.Lang.translate('lme_parser_none'));
    }
    function updateSettingsLabel(id) {
      var p = getParserById(id);
      $('.pubtorr-parser-selected').text(Lampa.Lang.translate('lme_parser_selected') + ': ' + (p ? p.name : Lampa.Lang.translate('lme_parser_none')));
    }
    function deleteParserById(id) {
      var deleted = getDeletedIds();
      if (deleted.indexOf(id) === -1) deleted.push(id);
      Lampa.Storage.set(DELETED_KEY, deleted);
      if (getSelectedParserId() === id) Lampa.Storage.set(STORAGE_KEY, NO_PARSER_ID);
    }
    function restoreParserById(id) {
      var deleted = getDeletedIds().filter(function (x) { return x !== id; });
      Lampa.Storage.set(DELETED_KEY, deleted);
    }

    function hidePublicJackettItem() {
      $('div[data-name], .settings-item, .settings__item').filter(function () {
        var t = $(this).text() || '';
        return /Публичные\s*JACKett/i.test(t) || /jac\.red/i.test(t);
      }).hide();
    }
    function startHidePublicJackett() {
      hidePublicJackettItem();
      setTimeout(hidePublicJackettItem, 300);
      setTimeout(hidePublicJackettItem, 1000);
      if (window.MutationObserver) {
        var timer = null;
        new MutationObserver(function () {
          if (timer) return;
          timer = setTimeout(function () { timer = null; hidePublicJackettItem(); }, 200);
        }).observe(document.body, { childList: true, subtree: true });
      }
    }

    function decorateLink($item, status) {
      $item.find('.parser-inline-dot, .parser-inline-dot-front').remove();
      var $dot = $('<span class="parser-inline-dot-front"></span>').addClass(statusClass(status));
      $item.prepend($dot);
    }
    function processParserLinks() {
      var urls = [];
      var main = Lampa.Storage.get('jackett_url', '');
      var extra = Lampa.Storage.get('jackett_url_two', '');
      if (main) urls.push(main);
      if (extra) urls.push(extra);
      if (!urls.length) return;
      var parsers = allParsers().filter(function (p) { return p.settings && p.settings.url; });
      if (!parsers.length) return;
      var candidates = $('.torrent-item, .parser-item, .source-item, .parser__item, .source, .selector');
      var pairs = [];
      candidates.each(function () {
        var $el = $(this);
        if ($el.find('.parser-inline-dot-front').length) return;
        var text = ($el.text() || '') + ' ' + ($el.attr('data-url') || '');
        var found = parsers.find(function (p) {
          return text.indexOf(p.settings.url) !== -1 || urls.some(function (u) { return text.indexOf(u) !== -1; });
        });
        if (found) pairs.push({ $el: $el, parser: found });
      });
      if (!pairs.length) return;
      pairs.forEach(function (pair) { decorateLink(pair.$el, STATUS.checking); });
      checkAlive(pairs.map(function (p) { return p.parser; }), false).then(function (map) {
        pairs.forEach(function (pair) { decorateLink(pair.$el, map[pair.parser.id] || STATUS.unknown); });
      });
    }
    function attachStatusToLinks() {
      Lampa.Listener.follow('parser', function (e) { if (e && e.object) setTimeout(processParserLinks, 80); });
      Lampa.Listener.follow('torrent', function () { setTimeout(processParserLinks, 150); });
      if (window.MutationObserver) {
        var timer = null;
        new MutationObserver(function () {
          if (timer) return;
          timer = setTimeout(function () { timer = null; processParserLinks(); }, 250);
        }).observe(document.body, { childList: true, subtree: true });
      }
      setTimeout(processParserLinks, 600);
    }

    function openAddParser() {
      var html = $('<div class="pubtorr-parser-form">' +
        '<label class="selector"><span>' + Lampa.Lang.translate('lme_parser_name') + '</span>' +
        '<input class="pubtorr-input parser-name" type="text" /></label>' +
        '<label class="selector"><span>' + Lampa.Lang.translate('lme_parser_url') + '</span>' +
        '<input class="pubtorr-input parser-url" type="text" placeholder="https://example.com" /></label>' +
        '<label class="selector"><span>' + Lampa.Lang.translate('lme_parser_key') + '</span>' +
        '<input class="pubtorr-input parser-key" type="text" /></label>' +
        '<label class="selector"><span>' + Lampa.Lang.translate('lme_parser_type') + '</span>' +
        '<select class="pubtorr-input parser-type">' +
        '<option value="jackett">Jackett</option><option value="prowlarr">Prowlarr</option>' +
        '</select></label>' +
        '<div class="pubtorr-form-actions">' +
        '<div class="selector pubtorr-parser-action parser-save">' + Lampa.Lang.translate('lme_parser_save') + '</div>' +
        '<div class="selector pubtorr-parser-action parser-cancel">' + Lampa.Lang.translate('lme_parser_cancel') + '</div>' +
        '</div></div>');

      html.find('.parser-save').on('hover:enter', function () {
        var name = $.trim(html.find('.parser-name').val() || '');
        var url = $.trim(html.find('.parser-url').val() || '');
        var key = $.trim(html.find('.parser-key').val() || '');
        var type = html.find('.parser-type').val() || 'jackett';
        if (!name || !url || !/^(https?:\/\/)?[a-z0-9.-]+(?::\d+)?(?:\/.*)?$/i.test(url)) {
          if (Lampa.Noty) Lampa.Noty.show(Lampa.Lang.translate('lme_parser_invalid'));
          return;
        }
        url = url.replace(/\/+$/, '');
        var custom = getCustomParsers();
        custom.push({
          id: 'custom_' + Date.now().toString(36),
          name: name,
          settings: { url: url, key: key, parser_torrent_type: type }
        });
        Lampa.Storage.set(CUSTOM_KEY, custom);
        Lampa.Modal.close();
        openParserModal(false);
        if (Lampa.Noty) Lampa.Noty.show(Lampa.Lang.translate('lme_parser_added'));
      });

      html.find('.parser-cancel').on('hover:enter', function () {
        Lampa.Modal.close();
        openParserModal(false);
      });

      Lampa.Modal.open({
        title: Lampa.Lang.translate('lme_parser_add'),
        html: html,
        size: 'medium',
        select: html.find('label.selector').first(),
        onBack: function () { Lampa.Modal.close(); openParserModal(false); }
      });

      setTimeout(function () {
        Lampa.Controller.collectionSet(html);
        Lampa.Controller.collectionFocus(html.find('label.selector').first(), html);
      }, 50);
    }

    function openParserModal(showDeleted) {
      var parsers = showDeleted ? deletedParsers() : visibleParsers();
      var selectedId = getSelectedParserId();

      var modal = $('<div class="pubtorr-parser-modal">' +
        '<div class="pubtorr-parser-modal__head">' +
        '<div class="pubtorr-parser-modal__current">' +
        '<div class="pubtorr-parser-modal__current-label">' + Lampa.Lang.translate('lme_parser_current') + '</div>' +
        '<div class="pubtorr-parser-modal__current-value"></div></div>' +
        '<div class="pubtorr-parser-modal__actions">' +
        '<div class="selector pubtorr-parser-action parser-refresh">' + Lampa.Lang.translate('lme_parser_refresh') + '</div>' +
        '</div></div>' +
        '<div class="pubtorr-parser-modal__tools">' +
        '<div class="selector pubtorr-parser-action parser-add">' + Lampa.Lang.translate('lme_parser_add') + '</div>' +
        '<div class="selector pubtorr-parser-action parser-deleted">' +
        (showDeleted ? Lampa.Lang.translate('lme_parser_cancel') : Lampa.Lang.translate('lme_parser_show')) + '</div></div>' +
        '<div class="pubtorr-parser-modal__list"></div>' +
        '</div>');

      var list = modal.find('.pubtorr-parser-modal__list');

      function renderList() {
        list.empty();

        if (!showDeleted && selectedId === NO_PARSER_ID) {
          var none = $('<div class="pubtorr-parser-modal__item pubtorr-parser-modal__item--none selector status-unknown" data-parser-id="' +
            NO_PARSER_ID + '"><div class="pubtorr-parser-modal__name">' +
            Lampa.Lang.translate('lme_parser_none') + '</div></div>');

          none.on('hover:enter', function () {
            Lampa.Storage.set(STORAGE_KEY, NO_PARSER_ID);
            updateCurrent(modal, NO_PARSER_ID, []);
            updateSettingsLabel(NO_PARSER_ID);
            selectedId = NO_PARSER_ID;
            renderList();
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
            '<div class="pubtorr-parser-modal__manage"></div>' +
            '</div>');

          item.find('.pubtorr-parser-modal__name').text(parser.name);
          item.find('.pubtorr-parser-modal__address').text(parser.settings ? parser.settings.url : '');

          if (showDeleted) {
            var restore = $('<span class="parser-inline-action selector">' + Lampa.Lang.translate('lme_parser_unhide') + '</span>');
            restore.on('hover:enter', function (e) {
              e.stopPropagation();
              restoreParserById(parser.id);
              Lampa.Modal.close();
              openParserModal(true);
            });
            item.find('.pubtorr-parser-modal__manage').append(restore);
          } else {
            item.on('hover:enter', function () {
              Lampa.Storage.set(STORAGE_KEY, parser.id);
              selectedId = parser.id;
              updateCurrent(modal, parser.id, parsers);
              updateSettingsLabel(parser.id);
              applySelectedParser(parser.id);
              renderList();
            });

            var del = $('<span class="parser-inline-action selector parser-delete">' + Lampa.Lang.translate('lme_parser_delete') + '</span>');
            del.on('hover:enter', function (e) {
              e.stopPropagation();
              deleteParserById(parser.id);
              Lampa.Modal.close();
              openParserModal(false);
            });
            item.find('.pubtorr-parser-modal__manage').append(del);
          }

          if (parser.id === selectedId && !showDeleted) item.addClass('is-selected');
          list.append(item);
        });

        if (showDeleted && !parsers.length) {
          list.append($('<div class="pubtorr-parser-modal__empty">' + Lampa.Lang.translate('lme_parser_none') + '</div>'));
        }

        setTimeout(function () {
          Lampa.Controller.collectionSet(modal);
          var first = list.find('.pubtorr-parser-modal__item').first();
          if (first.length) Lampa.Controller.collectionFocus(first, modal);
        }, 30);
      }

      renderList();
      updateCurrent(modal, selectedId, allParsers());

      modal.find('.parser-add').on('hover:enter', function () {
        Lampa.Modal.close();
        openAddParser();
      });

      modal.find('.parser-deleted').on('hover:enter', function () {
        Lampa.Modal.close();
        openParserModal(!showDeleted);
      });

      modal.find('.parser-refresh').on('hover:enter', function () {
        runChecks(true);
      });

      Lampa.Modal.open({
        title: Lampa.Lang.translate('lme_parser'),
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
        if (showDeleted) return;
        var checkList = parsers.slice();
        checkList.forEach(function (p) {
          applyStatus(list.find('[data-parser-id="' + p.id + '"]'), STATUS.checking);
        });
        checkAlive(checkList, force).then(function (map) {
          checkList.forEach(function (p) {
            var item = list.find('[data-parser-id="' + p.id + '"]');
            if (item.length) applyStatus(item, map[p.id] || STATUS.unknown);
          });
        });
      }
      runChecks(false);
    }

    function parserSetting() {
      Lampa.SettingsApi.addParam({
        component: 'parser',
        param: { name: 'lme_parser_manage', type: 'button' },
        field: {
          name: Lampa.Lang.translate('lme_parser'),
          description: Lampa.Lang.translate('lme_parser_description') + visibleParsers().length +
            '<div class="pubtorr-parser-selected"></div>'
        },
        onChange: function () { openParserModal(false); },
        onRender: function (item) {
          updateSettingsLabel(getSelectedParserId());
          setTimeout(function () {
            var parserUse = $('div[data-name="parser_use"]').first();
            if (parserUse.length) item.insertAfter(parserUse);
            if (Lampa.Storage.field('parser_use')) item.show(); else item.hide();
          });
        }
      });
    }

    Lampa.Platform.tv();
    function add() {
      Lang.translate();

      Lampa.Template.add('pubtorr_style', '<style>' +
        '.pubtorr-parser-modal{--pubtorr-status-ok:#19c37d;--pubtorr-status-auth:#ff4d4f;--pubtorr-status-network:#ff4d4f;--pubtorr-status-unknown:#8c8c8c;--pubtorr-status-checking:#f5a623;--pubtorr-selected-border:#fff;display:flex;flex-direction:column;gap:1em}' +
        '.pubtorr-parser-modal__head,.pubtorr-parser-modal__tools,.pubtorr-form-actions{display:flex;align-items:center;justify-content:space-between;gap:.7em;flex-wrap:wrap}' +
        '.pubtorr-parser-modal__current-label{font-size:.9em;opacity:.7}' +
        '.pubtorr-parser-modal__current-value{font-size:1.1em}' +
        '.pubtorr-parser-action,.parser-inline-action{padding:.55em .85em;border-radius:.6em;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16)}' +
        '.pubtorr-parser-action.focus,.parser-inline-action.focus{border-color:#fff}' +
        '.pubtorr-parser-modal__list{display:flex;flex-direction:column;gap:.55em}' +

        // строка
        '.pubtorr-parser-modal__item{position:relative;display:flex;align-items:center;justify-content:space-between;gap:.8em;flex-wrap:wrap;padding:.8em 1em .8em 2em;border-radius:.7em;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}' +
        '.pubtorr-parser-modal__item.is-selected,.pubtorr-parser-modal__item.focus{border-color:var(--pubtorr-selected-border)}' +

        // ОДНА точка — ::before самой строки (селектор с высокой специфичностью, чтобы не перекрывался)
        '.pubtorr-parser-modal .pubtorr-parser-modal__item::before{content:""!important;position:absolute!important;left:.85em;top:50%;width:.55em;height:.55em;border-radius:50%;background:var(--parser-status,var(--pubtorr-status-unknown));transform:translateY(-50%);display:block!important}' +

        // гасим только ::after строки и псевдоэлементы вложенных блоков (НЕ трогая ::before строки)
        '.pubtorr-parser-modal .pubtorr-parser-modal__item::after{content:none!important;display:none!important}' +
        '.pubtorr-parser-modal .pubtorr-parser-modal__item > *::before,.pubtorr-parser-modal .pubtorr-parser-modal__item > *::after{content:none!important;display:none!important}' +
        '.pubtorr-parser-modal .pubtorr-parser-modal__item .pubtorr-parser-modal__dot,.pubtorr-parser-modal .pubtorr-parser-modal__item .parser-inline-dot,.pubtorr-parser-modal .pubtorr-parser-modal__item .parser-inline-dot-front{display:none!important}' +

        // «Не выбран» — без точки
        '.pubtorr-parser-modal .pubtorr-parser-modal__item--none{padding-left:1em}' +
        '.pubtorr-parser-modal .pubtorr-parser-modal__item--none::before{content:none!important;display:none!important}' +

        '.pubtorr-parser-modal__info{display:flex;flex-direction:column;gap:.2em;min-width:8em;flex:1}' +
        '.pubtorr-parser-modal__name{font-size:1em}' +
        '.pubtorr-parser-modal__address{font-size:.78em;opacity:.65;overflow-wrap:anywhere}' +
        '.pubtorr-parser-modal__manage{display:flex;gap:.45em;flex-wrap:wrap}' +
        '.parser-inline-action{font-size:.8em;padding:.35em .55em;cursor:pointer}' +
        '.parser-delete{color:#ff7777}' +
        '.pubtorr-parser-modal__empty{padding:.8em 1em;opacity:.6;font-size:.9em}' +

        // цвет точки по статусу
        '.pubtorr-parser-modal__item.status-ok{--parser-status:var(--pubtorr-status-ok)}' +
        '.pubtorr-parser-modal__item.status-auth-error{--parser-status:var(--pubtorr-status-auth)}' +
        '.pubtorr-parser-modal__item.status-network-error{--parser-status:var(--pubtorr-status-network)}' +
        '.pubtorr-parser-modal__item.status-unknown{--parser-status:var(--pubtorr-status-unknown)}' +
        '.pubtorr-parser-modal__item.status-checking{--parser-status:var(--pubtorr-status-checking)}' +

        // точка на ссылках в списках (вне модалки)
        '.parser-inline-dot-front{display:inline-block;width:.6em;height:.6em;border-radius:50%;margin-right:.5em;vertical-align:middle;background:#888}' +
        '.parser-inline-dot-front.status-ok{background:#19c37d}' +
        '.parser-inline-dot-front.status-auth-error{background:#ff4d4f}' +
        '.parser-inline-dot-front.status-network-error{background:#ff4d4f}' +
        '.parser-inline-dot-front.status-unknown{background:#888}' +
        '.parser-inline-dot-front.status-checking{background:#f5a623}' +

        '.pubtorr-parser-form{display:flex;flex-direction:column;gap:.8em}' +
        '.pubtorr-parser-form label{display:flex;flex-direction:column;gap:.35em;font-size:.9em;padding:.4em;border:1px solid transparent;border-radius:.45em}' +
        '.pubtorr-parser-form label.focus{border-color:#fff}' +
        '.pubtorr-input{width:100%;box-sizing:border-box;padding:.7em;border-radius:.45em;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);color:inherit;font:inherit}' +
        '.pubtorr-form-actions{justify-content:flex-start}' +
        '.pubtorr-form-actions .pubtorr-parser-action{min-width:6em;text-align:center}' +
        '</style>');

      $('body').append(Lampa.Template.get('pubtorr_style', {}, true));

      parserSetting();
      attachStatusToLinks();
      startHidePublicJackett();
    }

    if (window.appready) add();
    else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') add(); });

})();
