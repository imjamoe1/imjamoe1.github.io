(function () {
    'use strict';

    var DEBUG = true;
    function log() {
      if (DEBUG) console.log.apply(console.log, ['[Wyzie Subs]'].concat(Array.prototype.slice.call(arguments)));
    }

    var connect_host = '{localhost}';
    var API_KEY = 'wyzie-9cy5uc876vzjt3cc9qh7kostpsanyn3w';
    var STORAGE_KEY = 'wyzie_subs_cache';
    var network = new Lampa.Reguest();
    var cache = {};
    var loadedSubs = null;     // внешние субтитры Wyzie
    var ffprobeStreams = null; // streams из ffprobe (для нативных)
    var inited = false;

    // ---------- Storage ----------
    function getStoredSubs(key) {
      try {
        var stored = Lampa.Storage.get(STORAGE_KEY, '{}');
        var parsed = typeof stored === 'string' ? JSON.parse(stored) : stored;
        return parsed[key] || null;
      } catch (e) { return null; }
    }
    function setStoredSubs(key, subs) {
      try {
        var stored = Lampa.Storage.get(STORAGE_KEY, '{}');
        var parsed = typeof stored === 'string' ? JSON.parse(stored) : stored;
        parsed[key] = subs;
        Lampa.Storage.set(STORAGE_KEY, parsed);
      } catch (e) {}
    }

    // ---------- Wyzie API ----------
    function fetchWyzie(tmdbId, season, episode, languages) {
      var key = tmdbId + '_' + (season || 0) + '_' + (episode || 0) + '_' + languages.join(',');
      if (cache[key]) return Promise.resolve(cache[key]);

      var allSubs = [];
      var chain = Promise.resolve();

      languages.forEach(function (lang) {
        chain = chain.then(function () {
          return new Promise(function (resolve) {
            var url = (season && episode)
              ? 'https://sub.wyzie.io/search?id=' + tmdbId + '&season=' + season + '&episode=' + episode + '&language=' + lang + '&key=' + API_KEY
              : 'https://sub.wyzie.io/search?id=' + tmdbId + '&language=' + lang + '&key=' + API_KEY;

            log('Wyzie fetch:', url);

            try {
              network.silent(url, function (data) {
                var subs = Array.isArray(data) ? data : [];
                allSubs.push.apply(allSubs, subs);
                resolve();
              }, function (e) {
                log('Wyzie error', lang, e);
                resolve();
              }, false, { dataType: 'json', timeout: 10000 });
            } catch (e) {
              log('Wyzie exception', e);
              resolve();
            }
          });
        });
      });

      return chain.then(function () {
        cache[key] = allSubs;
        return allSubs;
      });
    }

    function mapWyzie(subs) {
      return subs
        .filter(function (s) { return s.url && (s.language === 'en' || s.language === 'uk' || s.language === 'ru'); })
        .map(function (s) {
          return {
            method: 'link',
            label: s.display || s.language,
            url: s.url,
            lang: s.language
          };
        });
    }

    // ---------- ffprobe (как в первом файле) ----------
    function requestStreams(params, callback) {
      // 1) ffprobe уже есть (торрент или онлайн с ffprobe)
      if (params.ffprobe && params.path && params.path.split('.').pop() !== 'mp4') {
        setTimeout(function () { callback({ streams: params.ffprobe }); }, 200);
        return;
      }
      // 2) торрент — WebSocket
      if (params.torrent_hash) {
        if (connect_host == '{localhost}') connect_host = '185.204.0.61';
        var ws = new WebSocket('ws://' + connect_host + ':8080/?' + params.torrent_hash + '&index=' + params.id);
        ws.addEventListener('message', function (event) {
          ws.close();
          var json = {};
          try { json = JSON.parse(event.data); } catch (e) {}
          if (json.streams) callback(json);
        });
        return;
      }
      // 3) онлайн — пробуем по URL
      if (params.url) {
        if (connect_host == '{localhost}') connect_host = '185.204.0.61';
        var ws2 = new WebSocket('ws://' + connect_host + ':8080/?url=' + encodeURIComponent(params.url));
        ws2.addEventListener('message', function (event) {
          ws2.close();
          var json = {};
          try { json = JSON.parse(event.data); } catch (e) {}
          if (json.streams) callback(json);
        });
        return;
      }
    }

    // ---------- video helpers ----------
    function getVideo() {
      try { return Lampa.PlayerVideo && Lampa.PlayerVideo.video ? Lampa.PlayerVideo.video() : null; }
      catch (e) { return null; }
    }
    function getNativeSubs() {
      var v = getVideo();
      return (v && v.textTracks) ? v.textTracks : [];
    }

    // ---------- panel ----------
    function buildPanelSubs() {
      var native = getNativeSubs();
      var newSubs = [];

      // Сопоставление нативных дорожек с ffprobe
      var parseSubs = [];
      var minus = 1;
      if (ffprobeStreams) {
        parseSubs = ffprobeStreams.filter(function (a) { return a.codec_type === 'subtitle'; });
        minus = ffprobeStreams.filter(function (a) { return a.codec_type === 'audio'; }).length + 1;
      }

      // Нативные дорожки
      for (var i = 0; i < native.length; i++) {
        var t = native[i];
        var lang = (t.language || '').toLowerCase();
        var label = (t.label || '').trim();

        // Если ffprobe дал название — берём его
        if (parseSubs.length) {
          var ff = parseSubs.find(function (x) { return x.index === i + minus; }) || parseSubs[i];
          if (ff && ff.tags) {
            lang = (ff.tags.language || lang || '').toLowerCase();
            label = ff.tags.title || ff.tags.handler_name || label;
          }
        }

        if (!label) label = lang || ('Sub ' + (i + 1));

        (function (idx, langVal, labelVal) {
          var elem = {
            index: idx,
            language: langVal,
            label: labelVal,
            ghost: false,
            selected: native[idx].mode === 'showing' || native[idx].selected === true
          };
          Object.defineProperty(elem, 'mode', {
            set: function (v) {
              if (v) {
                for (var j = 0; j < native.length; j++) {
                  native[j].mode = 'disabled';
                  native[j].selected = false;
                }
                if (native[idx]) {
                  native[idx].mode = 'showing';
                  native[idx].selected = true;
                }
              }
            },
            get: function () {}
          });
          newSubs.push(elem);
        })(i, lang, label);
      }

      // Внешние (Wyzie)
      if (loadedSubs && loadedSubs.length) {
        loadedSubs.forEach(function (s) {
          newSubs.push({
            index: -1,
            language: s.lang || '',
            label: s.label || s.lang || 'Subtitle',
            ghost: true,
            selected: false,
            url: s.url,
            method: 'link'
          });
        });
      }

      return newSubs;
    }

    function applyPanelSubs() {
      if (!Lampa.PlayerPanel || !Lampa.PlayerPanel.setSubs) {
        log('PlayerPanel.setSubs not available');
        return;
      }
      var subs = buildPanelSubs();
      if (subs.length) {
        log('setSubs:', subs);
        try { Lampa.PlayerPanel.setSubs(subs); } catch (e) { log('setSubs error', e); }
      }
    }

    // ---------- main flow ----------
    function start(data) {
      inited = true;
      log('start', data);

      // 1) ffprobe streams
      requestStreams(data, function (result) {
        if (!inited) return;
        ffprobeStreams = result.streams || null;
        log('ffprobe streams:', ffprobeStreams);

        // 2) Wyzie (если есть tmdbId)
        var activity = Lampa.Activity && Lampa.Activity.active ? Lampa.Activity.active() : null;
        var movie = activity && activity.movie ? activity.movie : null;
        var tmdbId = movie ? (movie.id || movie.tmdb_id) : null;
        var isSeries = movie ? !!movie.first_air_date : false;
        var playdata = (Lampa.Player && Lampa.Player.playdata) ? (Lampa.Player.playdata() || {}) : {};
        var season = isSeries ? playdata.season : undefined;
        var episode = isSeries ? playdata.episode : undefined;

        if (tmdbId) {
          var storageKey = tmdbId + '_' + (season || 0) + '_' + (episode || 0);
          var stored = getStoredSubs(storageKey);
          if (stored) {
            loadedSubs = stored;
            log('Wyzie from storage:', loadedSubs.length);
            applyPanelSubs();
          } else {
            fetchWyzie(tmdbId, season, episode, ['en', 'uk', 'ru']).then(function (subs) {
              if (!inited) return;
              loadedSubs = mapWyzie(subs);
              log('Wyzie loaded:', loadedSubs.length);
              if (loadedSubs.length) setStoredSubs(storageKey, loadedSubs);
              applyPanelSubs();
            }).catch(function (e) { log('Wyzie fetch fail', e); });
          }
        } else {
          applyPanelSubs();
        }

        // 3) на canplay — пересобираем панель (textTracks могут появиться позже)
        if (Lampa.PlayerVideo && Lampa.PlayerVideo.listener) {
          Lampa.PlayerVideo.listener.follow('canplay', function () {
            log('canplay');
            setTimeout(applyPanelSubs, 200);
          });
          Lampa.PlayerVideo.listener.follow('subs', function () {
            log('subs event');
            setTimeout(applyPanelSubs, 100);
          });
        }
      });
    }

    function destroy() {
      inited = false;
      loadedSubs = null;
      ffprobeStreams = null;
      log('destroy');
    }

    // ---------- listeners ----------
    try {
      Lampa.Player.listener.follow('start', function (data) { start(data); });
      Lampa.Player.listener.follow('destroy', function () { destroy(); });

      // Для внешних плееров — добавляем в data.subtitles
      Lampa.Player.listener.follow('create', function (payload) {
        var data = payload && payload.data ? payload.data : null;
        if (!data) return;

        var activity = Lampa.Activity && Lampa.Activity.active ? Lampa.Activity.active() : null;
        var movie = activity && activity.movie ? activity.movie : null;
        var tmdbId = movie ? (movie.id || movie.tmdb_id) : null;
        if (!tmdbId) return;

        var isSeries = !!movie.first_air_date;
        var playdata = (Lampa.Player && Lampa.Player.playdata) ? (Lampa.Player.playdata() || {}) : {};
        var season = isSeries ? playdata.season : undefined;
        var episode = isSeries ? playdata.episode : undefined;
        var storageKey = tmdbId + '_' + (season || 0) + '_' + (episode || 0);

        var stored = getStoredSubs(storageKey);
        var apply = function (subs) {
          if (!subs || !subs.length) return;
          data.subtitles = data.subtitles || [];
          subs.forEach(function (s) {
            if (!data.subtitles.find(function (x) { return x.url === s.url; })) {
              data.subtitles.push(s);
            }
          });
          if (data.playlist && Array.isArray(data.playlist)) {
            data.playlist.forEach(function (item) {
              item.subtitles = item.subtitles || [];
              subs.forEach(function (s) {
                if (!item.subtitles.find(function (x) { return x.url === s.url; })) {
                  item.subtitles.push(s);
                }
              });
            });
          }
        };

        if (stored) {
          loadedSubs = stored;
          apply(stored);
        } else {
          fetchWyzie(tmdbId, season, episode, ['en', 'uk', 'ru']).then(function (subs) {
            var mapped = mapWyzie(subs);
            loadedSubs = mapped;
            if (mapped.length) setStoredSubs(storageKey, mapped);
            apply(mapped);
          }).catch(function () {});
        }
      });

      log('Listeners attached');
    } catch (e) {
      log('Listener attach error', e);
    }
})();
