(function () {
  const DEBUG = true;

  function log(...args) {
    if (DEBUG) console.log('[Wyzie Subs]', ...args);
  }

  const cache = {};
  const network = new Lampa.Reguest();
  const API_KEY = "wyzie-9cy5uc876vzjt3cc9qh7kostpsanyn3w";
  const STORAGE_KEY = 'wyzie_subs_cache';

  function getStoredSubs(tmdbId) {
    const stored = Lampa.Storage.get(STORAGE_KEY, '{}');
    const parsed = typeof stored === 'string' ? JSON.parse(stored) : stored;
    return parsed[tmdbId] || null;
  }

  function setStoredSubs(tmdbId, subs) {
    const stored = Lampa.Storage.get(STORAGE_KEY, '{}');
    const parsed = typeof stored === 'string' ? JSON.parse(stored) : stored;
    parsed[tmdbId] = subs;
    Lampa.Storage.set(STORAGE_KEY, parsed);
  }

  async function fetchSubs(tmdbId, season, episode, languages = ['en', 'uk']) {
    log('fetchSubs called:', { tmdbId, season, episode, languages });
    const key = `${tmdbId}_${season || 0}_${episode || 0}_${languages.join(',')}`;

    if (cache[key]) {
      log('Returning cached subtitles for key:', key);
      return cache[key];
    }

    const allSubs = [];

    for (const lang of languages) {
      try {
        const url = season && episode
          ? `https://sub.wyzie.io/search?id=${tmdbId}&season=${season}&episode=${episode}&language=${lang}&key=${API_KEY}`
          : `https://sub.wyzie.io/search?id=${tmdbId}&language=${lang}&key=${API_KEY}`;

        log('Fetching URL:', url);

        const osSubs = await new Promise((resolve, reject) => {
          network.silent(url, (data) => {
            log('API response for', lang, ':', data);
            const subs = Array.isArray(data) ? data : [];
            log('Subtitles found for', lang, ':', subs.length);
            resolve(subs);
          }, (e) => {
            log('Error fetching subtitles for', lang, ':', e);
            reject(e);
          }, false, {
            dataType: 'json',
            timeout: 10000
          });
        });

        allSubs.push(...osSubs);
      } catch (e) {
        log('Error fetching subtitles for', lang, ':', e);
      }
    }

    return (cache[key] = allSubs);
  }

  let loadedSubs = null;

  // Получить video элемент и textTracks
  function getVideo() {
    return Lampa.PlayerVideo && Lampa.PlayerVideo.video ? Lampa.PlayerVideo.video() : null;
  }

  function getNativeSubs() {
    const video = getVideo();
    return video && video.textTracks ? video.textTracks : [];
  }

  // Добавить субтитры в панель Lampa (кнопка C)
  function addToPanel() {
    if (!loadedSubs || !loadedSubs.length) return;
    if (!Lampa.PlayerPanel || !Lampa.PlayerPanel.setSubs) {
      log('PlayerPanel.setSubs not available');
      return;
    }

    // Сначала берём нативные субтитры из видео (если есть)
    const native = getNativeSubs();
    const newSubs = [];

    // Нативные дорожки (встроенные в поток)
    for (let i = 0; i < native.length; i++) {
      const t = native[i];
      const elem = {
        index: i,
        language: t.language || '',
        label: t.label || t.language || ('Sub ' + (i + 1)),
        ghost: false,
        selected: t.mode === 'showing' || t.selected === true
      };
      Object.defineProperty(elem, "mode", {
        set: function (v) {
          if (v) {
            for (let j = 0; j < native.length; j++) {
              native[j].mode = 'disabled';
              native[j].selected = false;
            }
            if (native[i]) {
              native[i].mode = 'showing';
              native[i].selected = true;
            }
          }
        },
        get: function () {}
      });
      newSubs.push(elem);
    }

    // Внешние субтитры от Wyzie (метод link)
    loadedSubs.forEach(function (s) {
      const elem = {
        index: -1, // внешние
        language: s.lang || '',
        label: s.label || s.lang || 'Subtitle',
        ghost: true,
        selected: false,
        url: s.url,
        method: 'link'
      };
      Object.defineProperty(elem, "mode", {
        set: function (v) {
          if (v) {
            // Отключаем нативные
            for (let j = 0; j < native.length; j++) {
              native[j].mode = 'disabled';
              native[j].selected = false;
            }
            // Для внешних Lampa сама обработает через setSubs
          }
        },
        get: function () {}
      });
      newSubs.push(elem);
    });

    log('Setting panel subs:', newSubs);
    try {
      Lampa.PlayerPanel.setSubs(newSubs);
    } catch (e) {
      log('Error setSubs:', e);
    }
  }

  log('Plugin initialized, setting up listeners');

  try {
    // 1) На create — добавляем субтитры в data для внешних плееров
    Lampa.Player.listener.follow("create", async ({ data }) => {
      log('Player create event fired');

      const activity = Lampa.Activity.active?.();
      const movie = activity?.movie;

      if (!activity || !movie) {
        log('Missing required data, aborting');
        return;
      }

      const tmdbId = movie.id || movie.tmdb_id;
      const isSeries = !!movie.first_air_date;
      const playdata = Lampa.Player.playdata?.() || {};
      const season = isSeries ? playdata?.season : undefined;
      const episode = isSeries ? playdata?.episode : undefined;

      log('Media info:', { tmdbId, isSeries, season, episode });

      if (!tmdbId) {
        log('No TMDB ID found, aborting');
        return;
      }

      const storageKey = `${tmdbId}_${season || 0}_${episode || 0}`;
      let storedSubs = getStoredSubs(storageKey);

      if (storedSubs) {
        log('Loaded subtitles from Storage:', storedSubs);
        loadedSubs = storedSubs;
      } else {
        try {
          const osSubs = await fetchSubs(tmdbId, season, episode, ['en', 'uk']);
          log('Wyzie Subtitles received:', osSubs);

          const filtered = osSubs
            .filter((s) => s.url && (s.language === 'en' || s.language === 'uk'))
            .map((s) => ({
              method: "link",
              label: s.display || s.language,
              url: s.url,
              lang: s.language,
            }));

          log('Filtered subtitles:', filtered);

          if (filtered.length) {
            loadedSubs = filtered;
            setStoredSubs(storageKey, filtered);
            log('Subtitles saved to Storage');
          }
        } catch (e) {
          log('Error fetching subtitles:', e);
        }
      }

      if (loadedSubs) {
        data.subtitles = data.subtitles || [];
        loadedSubs.forEach((s) => {
          if (!data.subtitles.find((x) => x.url === s.url)) {
            data.subtitles.push(s);
          }
        });

        if (data.playlist && Array.isArray(data.playlist)) {
          data.playlist.forEach((item) => {
            item.subtitles = item.subtitles || [];
            loadedSubs.forEach((s) => {
              if (!item.subtitles.find((x) => x.url === s.url)) {
                item.subtitles.push(s);
              }
            });
          });
        }

        log('Subtitles added to data and playlist:', data.subtitles);
      }
    });

    // 2) На start — добавляем в панель субтитров (кнопка C)
    Lampa.Player.listener.follow("start", async () => {
      log('Player start event fired');

      // Ждём немного, чтобы видео и textTracks инициализировались
      setTimeout(() => {
        addToPanel();
      }, 300);
    });

    // 3) На canplay — тоже добавляем (на случай, если start сработал раньше)
    if (Lampa.PlayerVideo && Lampa.PlayerVideo.listener) {
      Lampa.PlayerVideo.listener.follow('canplay', () => {
        log('canplay event fired');
        setTimeout(() => addToPanel(), 200);
      });
    }

    // 4) При destroy — очищаем
    Lampa.Player.listener.follow("destroy", () => {
      log('Player destroy event fired');
      loadedSubs = null;
    });

    log('Listeners attached successfully');
  } catch (e) {
    log('Error attaching listeners:', e);
  }
})();
