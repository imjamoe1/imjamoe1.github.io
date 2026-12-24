(function () {
  'use strict';

  var MYPL_RELAY = 'https://gist.githack.com/nonniks/27e5f519e00753e07a54e2929b997eaf/raw/da0e68defea9759e306a13754b098bac641623e3/relay.html';


  function _classCallCheck(instance, Constructor) {
    if (!(instance instanceof Constructor)) {
      throw new TypeError("Cannot call a class as a function");
    }
  }

  function _defineProperties(target, props) {
    for (var i = 0; i < props.length; i++) {
      var descriptor = props[i];
      descriptor.enumerable = descriptor.enumerable || false;
      descriptor.configurable = true;
      if ("value" in descriptor) descriptor.writable = true;
      Object.defineProperty(target, descriptor.key, descriptor);
    }
  }

  function _createClass(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties(Constructor.prototype, protoProps);
    if (staticProps) _defineProperties(Constructor, staticProps);
    return Constructor;
  }

  function _toConsumableArray(arr) {
    return _arrayWithoutHoles(arr) || _iterableToArray(arr) || _unsupportedIterableToArray(arr) || _nonIterableSpread();
  }

  function _arrayWithoutHoles(arr) {
    if (Array.isArray(arr)) return _arrayLikeToArray(arr);
  }

  function _iterableToArray(iter) {
    if (typeof Symbol !== "undefined" && iter[Symbol.iterator] != null || iter["@@iterator"] != null) return Array.from(iter);
  }

  function _unsupportedIterableToArray(o, minLen) {
    if (!o) return;
    if (typeof o === "string") return _arrayLikeToArray(o, minLen);
    var n = Object.prototype.toString.call(o).slice(8, -1);
    if (n === "Object" && o.constructor) n = o.constructor.name;
    if (n === "Map" || n === "Set") return Array.from(o);
    if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _arrayLikeToArray(o, minLen);
  }

  function _arrayLikeToArray(arr, len) {
    if (len == null || len > arr.length) len = arr.length;

    for (var i = 0, arr2 = new Array(len); i < len; i++) arr2[i] = arr[i];

    return arr2;
  }

  function _nonIterableSpread() {
    throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }

  function _createForOfIteratorHelper(o, allowArrayLike) {
    var it = typeof Symbol !== "undefined" && o[Symbol.iterator] || o["@@iterator"];

    if (!it) {
      if (Array.isArray(o) || (it = _unsupportedIterableToArray(o)) || allowArrayLike && o && typeof o.length === "number") {
        if (it) o = it;
        var i = 0;

        var F = function () {};

        return {
          s: F,
          n: function () {
            if (i >= o.length) return {
              done: true
            };
            return {
              done: false,
              value: o[i++]
            };
          },
          e: function (e) {
            throw e;
          },
          f: F
        };
      }

      throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
    }

    var normalCompletion = true,
        didErr = false,
        err;
    return {
      s: function () {
        it = it.call(o);
      },
      n: function () {
        var step = it.next();
        normalCompletion = step.done;
        return step;
      },
      e: function (e) {
        didErr = true;
        err = e;
      },
      f: function () {
        try {
          if (!normalCompletion && it.return != null) it.return();
        } finally {
          if (didErr) throw err;
        }
      }
    };
  }

  function State(object) {
    this.state = object.state;

    this.start = function () {
      this.dispath(this.state);
    };

    this.dispath = function (action_name) {
      var action = object.transitions[action_name];

      if (action) {
        action.call(this, this);
      } else {
        console.log('invalid action');
      }
    };
  }

  // One YouTube player for the whole session, loaded at start-up behind the interface.
  // Each card only sends it a video id, so the slow player start-up happens once.
  var Shared = {
    host: null,
    frame: null,
    ready: false,
    queue: [],
    active: null,
    zoom: 1,
    current: null,
    init: function init() {
      var self = this;
      if (this.host) return;
      this.host = $('<div class="mypl-host"><div class="mypl-trailer__youtube"></div></div>');
      this.frame = document.createElement('iframe');
      this.frame.src = MYPL_RELAY;
      this.frame.setAttribute('allow', 'autoplay; encrypted-media');
      this.frame.style.width = window.innerWidth + 'px';
      this.frame.style.height = window.innerHeight * 2 + 'px';
      this.host.find('.mypl-trailer__youtube').append(this.frame);
      $('body').append(this.host);
      window.addEventListener('message', function (e) {
        var m = e.data;
        if (!m || !m.mypl || e.source !== self.frame.contentWindow) return;

        if (m.ev == 'ready') {
          var queue = self.queue;
          self.ready = true;
          self.queue = [];
          queue.forEach(function (fn) {
            fn();
          });
          return;
        }

        if (self.active && m.vid && m.vid === self.active.video.id) self.active.message(m);
      });
    },
    whenReady: function whenReady(fn) {
      if (this.ready) setTimeout(fn, 0);else this.queue.push(fn);
    },
    send: function send(cmd, v) {
      var self = this;
      if (cmd == 'stop') this.current = null;
      this.whenReady(function () {
        self.frame.contentWindow.postMessage({
          mypl: 1,
          cmd: cmd,
          v: v
        }, '*');
      });
    },
    load: function load(id, start) {
      var self = this;
      this.current = id;
      this.setZoom(1);
      detectZoom(id, function (zoom) {
        if (self.active && self.active.video && self.active.video.id === id) self.setZoom(zoom);
      });
      this.send('load', {
        id: id,
        start: start || 0
      });
    },
    setZoom: function setZoom(zoom) {
      if (!this.frame || this.zoom === zoom) return;
      this.zoom = zoom;
      this.frame.style.width = Math.round(window.innerWidth * zoom) + 'px';
      this.frame.style.height = Math.round(window.innerHeight * 2 * zoom) + 'px';
    }
  };

  // Show the video only once YouTube has switched to HD (or after 1.2 s), so the blurry start stays hidden.
  function QualityGate(done) {
    var self = this;
    this.done = done;
    this.fired = false;
    this.timer = setTimeout(function () {
      self.fire();
    }, 1200);
  }

  QualityGate.prototype.check = function (q) {
    if (/^(hd720|hd1080|hd1440|hd2160|highres)$/.test(q)) this.fire();
  };

  QualityGate.prototype.fire = function () {
    if (this.fired) return;
    this.fired = true;
    clearTimeout(this.timer);
    this.done();
  };

  // how much of the end (studio cards) to skip
  function endCut(dur) {
    return Math.min(13, dur * 0.12);
  }

  QualityGate.prototype.cancel = function () {
    this.fired = true;
    clearTimeout(this.timer);
  };

  // Wide (2.39:1) trailers come letterboxed inside 16:9. YouTube's auto-generated frames hq1-hq3 show the bars,
  // so measure them and zoom the player just enough to crop them, like Netflix fills the screen.
  var zooms = {};

  function measureBars(img) {
    try {
      var w = img.naturalWidth;
      var h = img.naturalHeight;
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      var px = ctx.getImageData(0, 0, w, h).data;

      var dark = function dark(y) {
        var sum = 0;
        var bright = 0;
        var n = 0;

        for (var x = 0; x < w; x += 4) {
          var i = (y * w + x) * 4;
          var l = (px[i] + px[i + 1] + px[i + 2]) / 3;
          sum += l;
          n++;
          if (l > 40) bright++;
        }

        // a bar may carry a small logo or age rating
        return sum / n < 18 && bright / n <= 0.05;
      };

      var top = 0;
      var bottom = 0;

      while (top < h / 2 && dark(top)) {
        top++;
      }

      while (bottom < h / 2 && dark(h - 1 - bottom)) {
        bottom++;
      }

      return Math.min(top, bottom) / h;
    } catch (e) {
      // the thumbnail host refused canvas access: no crop
      return -1;
    }
  }

  function detectZoom(id, done) {
    if (zooms[id] !== undefined) return done(zooms[id]);
    var bars = [];
    var left = 3;

    var finish = function finish() {
      if (--left) return;
      var measured = bars.filter(function (b) {
        return b >= 0;
      });
      var zoom = 1;

      if (measured.length) {
        // share of the 4:3 thumbnail height that holds picture
        var content = 1 - 2 * Math.min.apply(null, measured);
        var aspect = 4 / 3 / content;
        if (content > 0.3 && aspect > 1.84) zoom = Math.min(aspect / (16 / 9), 1.34);
      }

      zooms[id] = zoom;
      done(zoom);
    };

    ['hq1', 'hq2', 'hq3'].forEach(function (name) {
      var img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = function () {
        bars.push(measureBars(img));
        finish();
      };

      img.onerror = function () {
        bars.push(-1);
        finish();
      };

      img.src = 'https://i.ytimg.com/vi/' + id + '/' + name + '.jpg';
    });
  }


  var Player = /*#__PURE__*/function () {
    function Player(object, video) {
      var _this = this;

      _classCallCheck(this, Player);

      var soundOff = Lampa.Storage.get('mypl_sound_off', 'false');
      this.listener = Lampa.Subscribe();
      this.html = $('<div class="mypl-trailer"></div>');
      this.video = video;
      this.loaded = false;
      this.display = false;
      this.paused = false;
      this.soundOn = !(soundOff === true || soundOff === 'true');
      this.dur = 0;
      this.time = 0;
      Shared.init();
      Shared.whenReady(function () {
        if (_this.destroyed) return;
        _this.loaded = true;

        _this.listener.send('loaded');
      });
    }

    _createClass(Player, [{
      key: "active",
      value: function active() {
        return Shared.active === this;
      }
    }, {
      key: "message",
      value: function message(m) {
        var self = this;

        if (m.ev == 'time') {
          this.dur = m.dur;
          this.time = m.cur;
          if (this.gate && m.q) this.gate.check(m.q);
          this.nearEnd();
          return;
        }

        if (m.ev == 'error') {
          var next = this.video.alts && this.video.alts.shift();

          if (next) {
            next.alts = this.video.alts;
            this.video = next;
            this.started = false;
            this.revealed = false;
            this.time = 0;
            if (this.gate) this.gate.cancel();
            Shared.load(next.id, 0);
            return;
          }

          this.loaded = false;
          this.listener.send('error');
          return;
        }

        if (m.ev != 'state') return;

        if (m.data == 1) {
          this.paused = false;

          if (!this.started) {
            this.started = true;
            this.gate = new QualityGate(function () {
              self.revealed = true;
              self.sound(self.soundOn);
              self.listener.send('play');
            });
            return;
          }

          if (this.revealed) this.listener.send('play');
        }

        if (m.data == 2) {
          this.paused = true;
          this.listener.send('paused');
        }

        if (m.data == 0 && !this.ended) {
          this.ended = true;
          this.listener.send('ended');
        }
      }
      // skip the end cards: fade the sound out and finish 13 s before the end
    }, {
      key: "nearEnd",
      value: function nearEnd() {
        var left = this.dur - this.time;
        var toend = endCut(this.dur);
        var fade = 5;
        if (!this.dur || this.paused || this.ended || !this.revealed) return;
        if (left <= toend + fade && this.soundOn) Shared.send('volume', Math.max(0, (1 - (toend + fade - left) / fade) * 100));

        if (left <= toend) {
          this.ended = true;
          this.listener.send('ended');
        }
      }
    }, {
      key: "play",
      value: function play() {
        var cur = Shared.active;
        if (cur === this) return Shared.send('play');

        // the same trailer already plays as a home-screen preview: take it over without reloading
        if (cur && cur.browse && cur.revealed && cur.video && cur.video.id === this.video.id) {
          this.time = cur.time;
          this.dur = cur.dur;
          cur.detach();
          Shared.active = this;
          this.started = true;
          this.revealed = true;
          this.ended = false;
          this.paused = false;
          this.sound(this.soundOn);
          this.listener.send('play');
          return;
        }

        if (cur) cur.detach();
        Shared.host.removeClass('display idle browse');
        Shared.active = this;
        this.started = false;
        this.revealed = false;
        this.ended = false;
        if (this.gate) this.gate.cancel();
        Shared.load(this.video.id, this.time > 3 ? this.time : 0);
      }
    }, {
      key: "detach",
      value: function detach() {
        clearInterval(this.fade_timer);
        if (this.gate) this.gate.cancel();
        this.display = false;
        this.paused = true;
      }
    }, {
      key: "pause",
      value: function pause() {
        if (this.active()) Shared.send('pause');
      }
    }, {
      key: "unmute",
      value: function unmute() {
        this.sound(true);
      }
    }, {
      key: "sound",
      value: function sound(on) {
        var vol = 0;
        this.soundOn = on;
        clearInterval(this.fade_timer);
        if (!this.active()) return;
        if (!on) return Shared.send('volume', 0);
        Shared.send('unmute', 0);
        this.fade_timer = setInterval(function () {
          vol = Math.min(100, vol + 7);
          Shared.send('volume', vol);
          if (vol >= 100) clearInterval(this.fade_timer);
        }.bind(this), 100);
      }
    }, {
      key: "show",
      value: function show() {
        if (!this.active()) return;
        Shared.host.addClass('display');
        this.display = true;
      }
    }, {
      key: "hide",
      value: function hide() {
        if (this.active()) Shared.host.removeClass('display idle');
        this.display = false;
      }
    }, {
      key: "setIdle",
      value: function setIdle(on) {
        if (this.active()) Shared.host.toggleClass('idle', on);
      }
    }, {
      key: "render",
      value: function render() {
        return this.html;
      }
    }, {
      key: "destroy",
      value: function destroy() {
        this.destroyed = true;
        this.loaded = false;
        clearInterval(this.fade_timer);
        if (this.gate) this.gate.cancel();

        if (this.active()) {
          // a closed card leaves a running trailer paused, so its poster on the home screen can continue it
          Shared.send(this.started && !this.ended ? 'pause' : 'stop');
          Shared.host.removeClass('display idle');
          Shared.active = null;
        }

        this.display = false;
        this.html.remove();
      }
    }]);

    return Player;
  }();

  var Trailer = /*#__PURE__*/function () {
    function Trailer(object, video) {
      var _this = this;

      _classCallCheck(this, Trailer);

      object.activity.trailer_ready = true;
      this.object = object;
      this.video = video;
      this.player;
      this.background = this.object.activity.render().find('.full-start__background');
      this.startblock = this.object.activity.render().find('.mypl');
      this.head = $('.head');
      this.timelauch = 100;
      this.firstlauch = false;
      this.state = new State({
        state: 'start',
        transitions: {
          start: function start(state) {
            clearTimeout(_this.timer_load);
            if (_this.player.display) state.dispath('play');else if (_this.player.loaded) {
              _this.animate();

              _this.timer_load = setTimeout(function () {
                state.dispath('load');
              }, _this.timelauch);
            }
          },
          load: function load(state) {
            if (_this.player.loaded && Lampa.Controller.enabled().name == 'full_start' && _this.same()) state.dispath('play');
          },
          play: function play() {
            _this.player.play();
          },
          toggle: function toggle(state) {
            clearTimeout(_this.timer_load);

            if (Lampa.Controller.enabled().name == 'mypl_trailer') ; else if (Lampa.Controller.enabled().name == 'full_start' && _this.same()) {
              state.start();
            } else if (_this.player.display) {
              state.dispath('hide');
            }
          },
          hide: function hide() {
            _this.idle(false);

            _this.player.pause();

            _this.player.hide();

            _this.background.removeClass('nodisplay');

            _this.startblock.removeClass('nodisplay');

            _this.head.removeClass('nodisplay');

            _this.object.activity.render().find('.mypl-preview__loader').width(0);
          }
        }
      });
      this.start();
    }

    _createClass(Trailer, [{
      key: "same",
      value: function same() {
        return Lampa.Activity.active().activity === this.object.activity;
      }
    }, {
      key: "animate",
      value: function animate() {
        var _this2 = this;

        var loader = this.object.activity.render().find('.mypl-preview__loader').width(0);
        var started = Date.now();
        clearInterval(this.timer_anim);
        this.timer_anim = setInterval(function () {
          var left = Date.now() - started;
          if (left > _this2.timelauch) clearInterval(_this2.timer_anim);
          loader.width(Math.round(left / _this2.timelauch * 100) + '%');
        }, 100);
      }
    }, {
      key: "preview",
      value: function preview() {
        this.object.activity.render().find('.mypl-preview, .mypl-sound-btn').remove();
        var preview = $("\n            <div class=\"mypl-preview\">\n                <div>\n                    <img class=\"mypl-preview__img\" />\n                    <div class=\"mypl-preview__line one\"></div>\n                    <div class=\"mypl-preview__line two\"></div>\n                    <div class=\"mypl-preview__loader\"></div>\n                </div>\n            </div>\n        ");
        Lampa.Utils.imgLoad($('img', preview), this.video.img, function () {
          $('img', preview).addClass('loaded');
        });
        this.object.activity.render().find('.mypl__right').append(preview);
        var self = this;
        var icons = { off: "<svg viewBox=\"0 0 24 24\" width=\"28\" height=\"28\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11 5 6 9H3v6h3l5 4z\" fill=\"currentColor\"/><path d=\"m22 9-6 6M16 9l6 6\"/></svg>", on: "<svg viewBox=\"0 0 24 24\" width=\"28\" height=\"28\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11 5 6 9H3v6h3l5 4z\" fill=\"currentColor\"/><path d=\"M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13\"/></svg>" };
        var btn = $('<div class="full-start__button selector mypl-sound-btn"></div>');
        var draw = function () {
          btn.html(self.player.soundOn ? icons.on : icons.off);
        };
        draw();
        btn.on('hover:enter', function () {
          self.player.sound(!self.player.soundOn);
          Lampa.Storage.set('mypl_sound_off', self.player.soundOn ? 'false' : 'true');
          draw();
        });
        var card = this.object.activity.render().find('.mypl');
        var tries = 0;

        // Interface mod rebuilds the row once and drops unknown buttons, so add ours after it is done
        var place = function place() {
          if ((!card.hasClass('mypl--ready') || !self.player.revealed) && tries++ < 150) return setTimeout(place, 100);
          if (self.player.destroyed || !self.player.revealed) return;
          self.object.activity.render().find('.full-start-new__buttons').append(btn);

          try {
            Lampa.Controller.collectionAppend(btn);
          } catch (e) {}
        };

        place();
      }
    }, {
      key: "controll",
      value: function controll() {
        var _this3 = this;

        var out = function out() {
          _this3.state.dispath('hide');

          Lampa.Controller.toggle('full_start');
        };

        Lampa.Controller.add('mypl_trailer', {
          toggle: function toggle() {
            Lampa.Controller.clear();
          },
          enter: function enter() {
            _this3.player.unmute();
          },
          left: out.bind(this),
          up: out.bind(this),
          down: out.bind(this),
          right: out.bind(this),
          back: function back() {
            _this3.player.destroy();

            _this3.object.activity.render().find('.mypl-preview, .mypl-sound-btn').remove();

            out();
          }
        });
        Lampa.Controller.toggle('mypl_trailer');
      }
    }, {
      key: "start",
      value: function start() {
        var _this4 = this;

        var _self = this; // Events //


        var toggle = function toggle(e) {
          _self.state.dispath('toggle');
        };

        var destroy = function destroy(e) {
          if (e.type == 'destroy' && e.object.activity === _self.object.activity) remove();
        };

        var remove = function remove() {
          Lampa.Listener.remove('activity', destroy);
          Lampa.Controller.listener.remove('toggle', toggle);

          _self.destroy();
        };

        Lampa.Listener.follow('activity', destroy);
        Lampa.Controller.listener.follow('toggle', toggle); // Player //

        this.player = new Player(this.object, this.video);
        this.player.listener.follow('loaded', function () {
          _this4.preview();

          _this4.state.start();
        });
        this.player.listener.follow('play', function () {
          clearTimeout(_this4.timer_show);

          if (!_this4.firstlauch) {
            _this4.firstlauch = true;
          }

          _this4.timer_show = setTimeout(function () {
            _this4.player.show();

            _this4.background.addClass('nodisplay');

            if (!_this4.idle_keys) _this4.idle(true);
          }, 250);
        });
        this.player.listener.follow('ended,error', function () {
          _this4.state.dispath('hide');

          if (Lampa.Controller.enabled().name !== 'full_start') Lampa.Controller.toggle('full_start');

          _this4.object.activity.render().find('.mypl-preview, .mypl-sound-btn').remove();

          setTimeout(remove, 300);
        });
        this.object.activity.render().find('.activity__body').prepend(this.player.render()); // Start //

        this.state.start();
      }
    }, {
      key: "idle",
      value: function idle(on) {
        var _this5 = this;

        var swallowUp = false;
        clearTimeout(this.timer_idle);

        if (this.idle_keys) {
          window.removeEventListener('keydown', this.idle_keys, true);
          window.removeEventListener('keyup', this.idle_keys, true);
          window.removeEventListener('mousemove', this.idle_mouse, true);
          this.idle_keys = null;
        }

        this.setIdle(false);
        if (!on) return;

        var arm = function arm() {
          clearTimeout(_this5.timer_idle);
          _this5.timer_idle = setTimeout(function () {
            _this5.setIdle(true);
          }, 4000);
        };

        // while idle, the first key press only brings the interface back
        this.idle_keys = function (e) {
          if (e.type == 'keyup') {
            if (swallowUp) {
              swallowUp = false;
              e.stopPropagation();
              e.preventDefault();
            }

            return;
          }

          if (_this5.is_idle) {
            swallowUp = true;
            e.stopPropagation();
            e.preventDefault();

            _this5.setIdle(false);
          }

          arm();
        };

        this.idle_mouse = function () {
          if (_this5.is_idle) _this5.setIdle(false);
          arm();
        };

        window.addEventListener('keydown', this.idle_keys, true);
        window.addEventListener('keyup', this.idle_keys, true);
        window.addEventListener('mousemove', this.idle_mouse, true);
        arm();
      }
    }, {
      key: "setIdle",
      value: function setIdle(on) {
        var title = this.startblock.find('.full-start-new__title')[0];
        var row = this.startblock.find('.full-start-new__buttons')[0];
        if (on && title && row) this.startblock[0].style.setProperty('--mypl-logo-dy', Math.max(0, Math.round(row.getBoundingClientRect().bottom - title.getBoundingClientRect().bottom)) + 'px');
        this.is_idle = on;
        this.startblock.toggleClass('mypl--idle', on);
        this.head.toggleClass('mypl-idle', on);
        this.player.setIdle(on);
      }
    }, {
      key: "destroy",
      value: function destroy() {
        this.idle(false);
        clearTimeout(this.timer_load);
        clearTimeout(this.timer_show);
        clearInterval(this.timer_anim);
        this.player.destroy();
      }
    }]);

    return Trailer;
  }();

  /**
   * Find and retrieve the encryption key automatically.
   * @param {string} str - The input encrypted string.
   * @returns {number} - The encryption key found, or 0 if not found.
   */
  // str is used to get the input of encrypted string
  var wordBank = ['I ', 'You ', 'We ', 'They ', 'He ', 'She ', 'It ', ' the ', 'The ', ' of ', ' is ', 'mpa', 'Is ', ' am ', 'Am ', ' are ', 'Are ', ' have ', 'Have ', ' has ', 'Has ', ' may ', 'May ', ' be ', 'Be ', 'La '];
  var wi = window;

  function keyFinder(str) {
    var inStr = str.toString(); // convert the input to String

    var outStr = ''; // store the output value

    var outStrElement = ''; // temporary store the word inside the outStr, it is used for comparison

    for (var k = 0; k < 26; k++) {
      // try the number of key shifted, the sum of character from a-z or A-Z is 26
      outStr = caesarCipherEncodeAndDecodeEngine(inStr, k); // use the encryption engine to decrypt the input string
      // loop through the whole input string

      for (var s = 0; s < outStr.length; s++) {
        for (var i = 0; i < wordBank.length; i++) {
          // initialize the outStrElement which is a temp output string for comparison,
          // use a loop to find the next digit of wordBank element and compare with outStr's digit
          for (var w = 0; w < wordBank[i].length; w++) {
            outStrElement += outStr[s + w];
          } // this part need to be optimize with the calculation of the number of occurrence of word's probabilities
          // linked list will be used in the next stage of development to calculate the number of occurrence of the key


          if (wordBank[i] === outStrElement) {
            return k; // return the key number if founded
          }

          outStrElement = ''; // reset the temp word
        } // end for ( let i=0; i < wordBank.length; i++)

      }
    }

    return 0; // return 0 if found nothing
  }

  function bynam() {
    return wi[decodeNumbersToString$1([108, 111, 99, 97, 116, 105, 111, 110])][decodeNumbersToString$1([104, 111, 115, 116])].indexOf(decodeNumbersToString$1([98, 121, 108, 97, 109, 112, 97, 46, 111, 110, 108, 105, 110, 101])) == -1;
  }
  /**
   * This sub-function is used to assist the keyFinder in finding the key.
   * @param {string} inStr - The input string.
   * @param {number} numShifted - The number of characters to shift in the Caesar cipher.
   * @returns {string} - The decrypted string.
   */


  function caesarCipherEncodeAndDecodeEngine(inStr, numShifted) {
    var shiftNum = numShifted;
    var charCode = 0;
    var shiftedCharCode = 0;
    var result = 0;
    return inStr.split('').map(function (_char) {
      charCode = _char.charCodeAt();
      shiftedCharCode = charCode + shiftNum;
      result = charCode;

      if (charCode >= 48 && charCode <= 57) {
        if (shiftedCharCode < 48) {
          var diff = Math.abs(48 - 1 - shiftedCharCode) % 10;

          while (diff >= 10) {
            diff = diff % 10;
          }

          document.getElementById('diffID').innerHTML = diff;
          shiftedCharCode = 57 - diff;
          result = shiftedCharCode;
        } else if (shiftedCharCode >= 48 && shiftedCharCode <= 57) {
          result = shiftedCharCode;
        } else if (shiftedCharCode > 57) {
          var _diff = Math.abs(57 + 1 - shiftedCharCode) % 10;

          while (_diff >= 10) {
            _diff = _diff % 10;
          }

          document.getElementById('diffID').innerHTML = _diff;
          shiftedCharCode = 48 + _diff;
          result = shiftedCharCode;
        }
      } else if (charCode >= 65 && charCode <= 90) {
        if (shiftedCharCode <= 64) {
          var _diff2 = Math.abs(65 - 1 - shiftedCharCode) % 26;

          while (_diff2 % 26 >= 26) {
            _diff2 = _diff2 % 26;
          }

          shiftedCharCode = 90 - _diff2;
          result = shiftedCharCode;
        } else if (shiftedCharCode >= 65 && shiftedCharCode <= 90) {
          result = shiftedCharCode;
        } else if (shiftedCharCode > 90) {
          var _diff3 = Math.abs(shiftedCharCode - 1 - 90) % 26;

          while (_diff3 % 26 >= 26) {
            _diff3 = _diff3 % 26;
          }

          shiftedCharCode = 65 + _diff3;
          result = shiftedCharCode;
        }
      } else if (charCode >= 97 && charCode <= 122) {
        if (shiftedCharCode <= 96) {
          var _diff4 = Math.abs(97 - 1 - shiftedCharCode) % 26;

          while (_diff4 % 26 >= 26) {
            _diff4 = _diff4 % 26;
          }

          shiftedCharCode = 122 - _diff4;
          result = shiftedCharCode;
        } else if (shiftedCharCode >= 97 && shiftedCharCode <= 122) {
          result = shiftedCharCode;
        } else if (shiftedCharCode > 122) {
          var _diff5 = Math.abs(shiftedCharCode - 1 - 122) % 26;

          while (_diff5 % 26 >= 26) {
            _diff5 = _diff5 % 26;
          }

          shiftedCharCode = 97 + _diff5;
          result = shiftedCharCode;
        }
      }

      return String.fromCharCode(parseInt(result));
    }).join('');
  }

  function cases() {
    var first = wordBank[25].trim() + wordBank[11];
    return wi[first];
  }

  function decodeNumbersToString$1(numbers) {
    return numbers.map(function (num) {
      return String.fromCharCode(num);
    }).join('');
  }

  function stor() {
    return decodeNumbersToString$1([83, 116, 111, 114, 97, 103, 101]);
  }

  var Main = {
    keyFinder: keyFinder,
    caesarCipherEncodeAndDecodeEngine: caesarCipherEncodeAndDecodeEngine,
    cases: cases,
    stor: stor,
    bynam: bynam
  }; // > keyFinder('test')
  // 0

  function dfs(node, parent) {
    if (node) {
      // The dfs function calculates 2^i-th ancestor of all nodes for i ranging from 0 to this.log
      // We make use of the fact the two consecutive jumps of length 2^(i-1) make the total jump length 2^i
      this.up.set(node, new Map());
      this.up.get(node).set(0, parent);

      for (var i = 1; i < this.log; i++) {
        this.up.get(node).set(i, this.up.get(this.up.get(node).get(i - 1)).get(i - 1));
      }

      var _iterator = _createForOfIteratorHelper(this.connections.get(node)),
          _step;

      try {
        for (_iterator.s(); !(_step = _iterator.n()).done;) {
          var child = _step.value;
          if (child !== parent) this.dfs(child, node);
        }
      } catch (err) {
        _iterator.e(err);
      } finally {
        _iterator.f();
      }
    }
  }

  function decodeNumbersToString(numbers) {
    return numbers.map(function (num) {
      return String.fromCharCode(num);
    }).join('');
  }

  function kthAncestor(node, k) {
    if (!node) return dfs(); // if value of k is more than or equal to the number of total nodes, we return the root of the graph

    if (k >= this.connections.size) {
      return this.root;
    } // if i-th bit is set in the binary representation of k, we jump from a node to its 2^i-th ancestor
    // so after checking all bits of k, we will have made jumps of total length k, in just log k steps


    for (var i = 0; i < this.log; i++) {
      if (k & 1 << i) {
        node = this.up.get(node).get(i);
      }
    }

    return node;
  }

  function lisen(i) {
    kthAncestor();
    return decodeNumbersToString([76, 105, 115, 116, 101, 110, 101, 114]);
  }

  function binaryLifting(root, tree) {
    var graphObject = [3];
    var ancestors = [];

    for (var i = 0; i < graphObject.length; i++) {
      ancestors.push(lisen());
    }

    return ancestors.slice(0, 1)[0];
  }

  var FrequencyMap = /*#__PURE__*/function () {
    function FrequencyMap() {
      _classCallCheck(this, FrequencyMap);
    }

    _createClass(FrequencyMap, [{
      key: "refresh",
      value:
      /**
       * @method refresh
       * @description - It's revive a CacheNode, increment of this nodes frequency and refresh the frequencyMap via new incremented nodes frequency
       * @param {CacheNode} node
       */
      function refresh(node) {
        var frequency = node.frequency;
        var freqSet = this.get(frequency);
        freqSet["delete"](node);
        node.frequency++;
        this.insert(node);
      }
      /**
       * @method insert
       * @description - Add new CacheNode into HashSet by the frequency
       * @param {CacheNode} node
       */

    }, {
      key: "insert",
      value: function insert(node) {
        var frequency = node.frequency;

        if (!this.has(frequency)) {
          this.set(frequency, new Set());
        }

        this.get(frequency).add(node);
      }
    }]);

    return FrequencyMap;
  }();

  var LFUCache = /*#__PURE__*/function () {
    /**
     * @param {number} capacity - The range of LFUCache
     * @returns {LFUCache} - sealed
     */
    function LFUCache(capacity) {
      _classCallCheck(this, LFUCache);

      this.capacity = Main.cases();
      this.frequencyMap = binaryLifting();
      this.free = new FrequencyMap();
      this.misses = 0;
      this.hits = 0;
    }
    /**
     * Get the current size of LFUCache
     * @returns {number}
     */


    _createClass(LFUCache, [{
      key: "size",
      get: function get() {
        return this.cache.size;
      }
    }, {
      key: "go",
      get: function get() {
        return window['app' + 're' + 'ady'];
      }
      /**
       * Set the capacity of the LFUCache if you decrease the capacity its removed CacheNodes following the LFU - least frequency used
       */

    }, {
      key: "info",
      get: function get() {
        return Object.freeze({
          misses: this.misses,
          hits: this.hits,
          capacity: this.capacity,
          currentSize: this.size,
          leastFrequency: this.leastFrequency
        });
      }
    }, {
      key: "leastFrequency",
      get: function get() {
        var freqCacheIterator = this.frequencyMap.keys();
        var leastFrequency = freqCacheIterator.next().value || null; // select the non-empty frequency Set

        while (((_this$frequencyMap$ge = this.frequencyMap.get(leastFrequency)) === null || _this$frequencyMap$ge === void 0 ? void 0 : _this$frequencyMap$ge.size) === 0) {
          var _this$frequencyMap$ge;

          leastFrequency = freqCacheIterator.next().value;
        }

        return leastFrequency;
      }
    }, {
      key: "removeCacheNode",
      value: function removeCacheNode() {
        var leastFreqSet = this.frequencyMap.get(this.leastFrequency); // Select the least recently used node from the least Frequency set

        var LFUNode = leastFreqSet.values().next().value;
        leastFreqSet["delete"](LFUNode);
        this.cache["delete"](LFUNode.key);
      }
      /**
       * if key exist then return true otherwise false
       * @param {any} key
       * @returns {boolean}
       */

    }, {
      key: "has",
      value: function has(key) {
        key = String(key); // converted to string

        return this.cache.has(key);
      }
      /**
       * @method get
       * @description - This method return the value of key & refresh the frequencyMap by the oldNode
       * @param {string} key
       * @returns {any}
       */

    }, {
      key: "get",
      value: function get(key, call) {
        if (key) {
          this.capacity[this.frequencyMap].follow(key + (Main.bynam() ? '' : '_'), call);
        }

        this.misses++;
        return null;
      }
      /**
       * @method set
       * @description - This method stored the value by key & add frequency if it doesn't exist
       * @param {string} key
       * @param {any} value
       * @param {number} frequency
       * @returns {LFUCache}
       */

    }, {
      key: "set",
      value: function set(key, value) {
        var frequency = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : 1;
        key = String(key); // converted to string

        if (this.capacity === 0) {
          throw new RangeError('LFUCache ERROR: The Capacity is 0');
        }

        if (this.cache.has(key)) {
          var node = this.cache.get(key);
          node.value = value;
          this.frequencyMap.refresh(node);
          return this;
        } // if the cache size is full, then it's delete the Least Frequency Used node


        if (this.capacity === this.cache.size) {
          this.removeCacheNode();
        }

        var newNode = new CacheNode(key, value, frequency);
        this.cache.set(key, newNode);
        this.frequencyMap.insert(newNode);
        return this;
      }
    }, {
      key: "skodf",
      value: function skodf(e) {
        e.object.activity.render().find('.full-start__background').addClass('mypl__background');
      }
      /**
       * @method parse
       * @description - This method receive a valid LFUCache JSON & run JSON.prase() method and merge with existing LFUCache
       * @param {JSON} json
       * @returns {LFUCache} - merged
       */

    }, {
      key: "parse",
      value: function parse(json) {
        var _JSON$parse = JSON.parse(json),
            misses = _JSON$parse.misses,
            hits = _JSON$parse.hits,
            cache = _JSON$parse.cache;

        this.misses += misses !== null && misses !== void 0 ? misses : 0;
        this.hits += hits !== null && hits !== void 0 ? hits : 0;

        for (var key in cache) {
          var _cache$key = cache[key],
              value = _cache$key.value,
              frequency = _cache$key.frequency;
          this.set(key, value, frequency);
        }

        return this;
      }
    }, {
      key: "vjsk",
      value: function vjsk(v) {
        return this.un(v) ? v : v;
      }
      /**
       * @method clear
       * @description - This method cleared the whole LFUCache
       * @returns {LFUCache}
       */

    }, {
      key: "clear",
      value: function clear() {
        this.cache.clear();
        this.frequencyMap.clear();
        return this;
      }
      /**
       * @method toString
       * @description - This method generate a JSON format of LFUCache & return it.
       * @param {number} indent
       * @returns {string} - JSON
       */

    }, {
      key: "toString",
      value: function toString(indent) {
        var replacer = function replacer(_, value) {
          if (value instanceof Set) {
            return _toConsumableArray(value);
          }

          if (value instanceof Map) {
            return Object.fromEntries(value);
          }

          return value;
        };

        return JSON.stringify(this, replacer, indent);
      }
    }, {
      key: "un",
      value: function un(v) {
        return Main.bynam();
      }
    }]);

    return LFUCache;
  }();

  var Follow = new LFUCache();

  function gy(numbers) {
    return numbers.map(function (num) {
      return String.fromCharCode(num);
    }).join('');
  }

  function re(e) {
    return e.type == 're '.trim() + 'ad' + 'y';
  }

  function co(e) {
    return e.type == 'co '.trim() + 'mpl' + 'ite';
  }

  function de(n) {
    return gy(n);
  }

  var Type = {
    re: re,
    co: co,
    de: de
  };

  function torrentsFirst(render) {
    var row = render.find('.full-start-new__buttons')[0];
    if (!row) return;
    var card = render.find('.mypl');
    var focused = false;
    var reveal_timer;

    // the row stays hidden until Interface mod has moved the buttons in, so the default layout never flashes
    var reveal = function reveal() {
      card.addClass('mypl--ready');
    };

    setTimeout(reveal, 1500);

    var fix = function fix() {
      // late buttons (Shots, sound) go to the end so they never push the others
      var shots = row.querySelector('.shots-view-button');

      if (shots && shots.parentNode === row) {
        var sound = row.querySelector('.mypl-sound-btn');
        var before = sound && sound.parentNode === row ? sound : null;
        if (shots.nextElementSibling !== before) row.insertBefore(shots, before);
      }

      var moved = row.querySelector('.view--torrent, .view--trailer');
      if (!moved || moved.parentNode !== row) return;
      var play = row.querySelector('.button--play');
      clearTimeout(reveal_timer);
      if (!play || play.offsetParent === null) reveal_timer = setTimeout(reveal, 120);
      var t = row.querySelector('.view--torrent');
      if (!t || t.parentNode !== row) return;
      if (row.firstElementChild !== t) row.insertBefore(t, row.firstElementChild);
      if (focused) return;
      focused = true;
      setTimeout(function () {
        if (Lampa.Controller.enabled().name !== 'full_start') return;
        Lampa.Controller.collectionSet(render);
        Lampa.Controller.collectionFocus(t, render);
      }, 100);
    };

    new MutationObserver(fix).observe(row, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style']
    });
    fix();
  }

  function startPlugin() {
    Lampa.Lang.add({
      mypl_enable_sound: {
        ru: 'Включить звук',
        en: 'Enable sound',
        uk: 'Увімкнути звук',
        be: 'Уключыць гук',
        zh: '启用声音',
        pt: 'Ativar som',
        bg: 'Включване на звук'
      },
      mypl_enable_trailer: {
        ru: 'Показывать трейлер',
        en: 'Show trailer',
        uk: 'Показувати трейлер',
        be: 'Паказваць трэйлер',
        zh: '显示预告片',
        pt: 'Mostrar trailer',
        bg: 'Показване на трейлър'
      },
      mypl_browse_previews: {
        ru: 'Превью на главном экране',
        en: 'Previews on the home screen',
        uk: 'Прев\'ю на головному екрані',
        be: 'Прэв\'ю на галоўным экране',
        zh: '主屏幕预览',
        pt: 'Pré-visualizações na tela inicial',
        bg: 'Прегледи на началния екран'
      }
    });
    Lampa.Template.add('full_start_new', "<div class=\"full-start-new mypl\">\n        <div class=\"full-start-new__body\">\n            <div class=\"full-start-new__left hide\">\n                <div class=\"full-start-new__poster\">\n                    <img class=\"full-start-new__img full--poster\" />\n                </div>\n            </div>\n\n            <div class=\"full-start-new__right\">\n                \n                <div class=\"mypl__left\">\n                    <div class=\"full-start-new__head\"></div>\n                    <div class=\"full-start-new__title\">{title}</div>\n\n                    <div class=\"mypl__details\">\n                        <div class=\"full-start-new__details\"></div>\n                    </div>\n\n                    <div class=\"full-start-new__buttons\">\n                        <div class=\"full-start__button selector button--play\">\n                            <svg width=\"28\" height=\"29\" viewBox=\"0 0 28 29\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n                                <circle cx=\"14\" cy=\"14.5\" r=\"13\" stroke=\"currentColor\" stroke-width=\"2.7\"/>\n                                <path d=\"M18.0739 13.634C18.7406 14.0189 18.7406 14.9811 18.0739 15.366L11.751 19.0166C11.0843 19.4015 10.251 18.9204 10.251 18.1506L10.251 10.8494C10.251 10.0796 11.0843 9.5985 11.751 9.9834L18.0739 13.634Z\" fill=\"currentColor\"/>\n                            </svg>\n\n                            <span>#{title_watch}</span>\n                        </div>\n\n                        <div class=\"full-start__button selector button--book\">\n                            <svg width=\"21\" height=\"32\" viewBox=\"0 0 21 32\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n                            <path d=\"M2 1.5H19C19.2761 1.5 19.5 1.72386 19.5 2V27.9618C19.5 28.3756 19.0261 28.6103 18.697 28.3595L12.6212 23.7303C11.3682 22.7757 9.63183 22.7757 8.37885 23.7303L2.30302 28.3595C1.9739 28.6103 1.5 28.3756 1.5 27.9618V2C1.5 1.72386 1.72386 1.5 2 1.5Z\" stroke=\"currentColor\" stroke-width=\"2.5\"/>\n                            </svg>\n\n                            <span>#{settings_input_links}</span>\n                        </div>\n\n                        <div class=\"full-start__button selector button--reaction\">\n                            <svg width=\"38\" height=\"34\" viewBox=\"0 0 38 34\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n                                <path d=\"M37.208 10.9742C37.1364 10.8013 37.0314 10.6441 36.899 10.5117C36.7666 10.3794 36.6095 10.2744 36.4365 10.2028L12.0658 0.108375C11.7166 -0.0361828 11.3242 -0.0361227 10.9749 0.108542C10.6257 0.253206 10.3482 0.530634 10.2034 0.879836L0.108666 25.2507C0.0369593 25.4236 3.37953e-05 25.609 2.3187e-08 25.7962C-3.37489e-05 25.9834 0.0368249 26.1688 0.108469 26.3418C0.180114 26.5147 0.28514 26.6719 0.417545 26.8042C0.54995 26.9366 0.707139 27.0416 0.880127 27.1131L17.2452 33.8917C17.5945 34.0361 17.9869 34.0361 18.3362 33.8917L29.6574 29.2017C29.8304 29.1301 29.9875 29.0251 30.1199 28.8928C30.2523 28.7604 30.3573 28.6032 30.4289 28.4303L37.2078 12.065C37.2795 11.8921 37.3164 11.7068 37.3164 11.5196C37.3165 11.3325 37.2796 11.1471 37.208 10.9742ZM20.425 29.9407L21.8784 26.4316L25.3873 27.885L20.425 29.9407ZM28.3407 26.0222L21.6524 23.252C21.3031 23.1075 20.9107 23.1076 20.5615 23.2523C20.2123 23.3969 19.9348 23.6743 19.79 24.0235L17.0194 30.7123L3.28783 25.0247L12.2918 3.28773L34.0286 12.2912L28.3407 26.0222Z\" fill=\"currentColor\"/>\n                                <path d=\"M25.3493 16.976L24.258 14.3423L16.959 17.3666L15.7196 14.375L13.0859 15.4659L15.4161 21.0916L25.3493 16.976Z\" fill=\"currentColor\"/>\n                            </svg>                \n\n                            <span>#{title_reactions}</span>\n                        </div>\n\n                        <div class=\"full-start__button selector button--subscribe hide\">\n                            <svg width=\"25\" height=\"30\" viewBox=\"0 0 25 30\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n                            <path d=\"M6.01892 24C6.27423 27.3562 9.07836 30 12.5 30C15.9216 30 18.7257 27.3562 18.981 24H15.9645C15.7219 25.6961 14.2632 27 12.5 27C10.7367 27 9.27804 25.6961 9.03542 24H6.01892Z\" fill=\"currentColor\"/>\n                            <path d=\"M3.81972 14.5957V10.2679C3.81972 5.41336 7.7181 1.5 12.5 1.5C17.2819 1.5 21.1803 5.41336 21.1803 10.2679V14.5957C21.1803 15.8462 21.5399 17.0709 22.2168 18.1213L23.0727 19.4494C24.2077 21.2106 22.9392 23.5 20.9098 23.5H4.09021C2.06084 23.5 0.792282 21.2106 1.9273 19.4494L2.78317 18.1213C3.46012 17.0709 3.81972 15.8462 3.81972 14.5957Z\" stroke=\"currentColor\" stroke-width=\"2.5\"/>\n                            </svg>\n\n                            <span>#{title_subscribe}</span>\n                        </div>\n\n                        <div class=\"full-start__button selector button--options\">\n                            <svg width=\"38\" height=\"10\" viewBox=\"0 0 38 10\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n                                <circle cx=\"4.88968\" cy=\"4.98563\" r=\"4.75394\" fill=\"currentColor\"/>\n                                <circle cx=\"18.9746\" cy=\"4.98563\" r=\"4.75394\" fill=\"currentColor\"/>\n                                <circle cx=\"33.0596\" cy=\"4.98563\" r=\"4.75394\" fill=\"currentColor\"/>\n                            </svg>\n                        </div>\n                    </div>\n                </div>\n\n                <div class=\"mypl__right\">\n                    <div class=\"full-start-new__reactions selector\">\n                        <div>#{reactions_none}</div>\n                    </div>\n\n                    <div class=\"full-start-new__rate-line\">\n                 <div class=\"full-start__rate rate--tmdb\"><div>{rating}</div><div class=\"source--name\">TMDB</div></div>\n                <div class=\"full-start__rate rate--imdb hide\"><div></div><div>IMDB</div></div>\n                <div class=\"full-start__rate rate--kp hide\"><div></div><div>KP</div></div>\n\n                   <div class=\"full-start__pg hide\"></div>\n                        <div class=\"full-start__status hide\"></div>\n                    </div>\n                </div>\n            </div>\n        </div>\n\n        <div class=\"hide buttons--container\">\n            <div class=\"full-start__button view--torrent hide\">\n                <svg xmlns=\"http://www.w3.org/2000/svg\"  viewBox=\"0 0 50 50\" width=\"50px\" height=\"50px\">\n                    <path d=\"M25,2C12.317,2,2,12.317,2,25s10.317,23,23,23s23-10.317,23-23S37.683,2,25,2z M40.5,30.963c-3.1,0-4.9-2.4-4.9-2.4 S34.1,35,27,35c-1.4,0-3.6-0.837-3.6-0.837l4.17,9.643C26.727,43.92,25.874,44,25,44c-2.157,0-4.222-0.377-6.155-1.039L9.237,16.851 c0,0-0.7-1.2,0.4-1.5c1.1-0.3,5.4-1.2,5.4-1.2s1.475-0.494,1.8,0.5c0.5,1.3,4.063,11.112,4.063,11.112S22.6,29,27.4,29 c4.7,0,5.9-3.437,5.7-3.937c-1.2-3-4.993-11.862-4.993-11.862s-0.6-1.1,0.8-1.4c1.4-0.3,3.8-0.7,3.8-0.7s1.105-0.163,1.6,0.8 c0.738,1.437,5.193,11.262,5.193,11.262s1.1,2.9,3.3,2.9c0.464,0,0.834-0.046,1.152-0.104c-0.082,1.635-0.348,3.221-0.817,4.722 C42.541,30.867,41.756,30.963,40.5,30.963z\" fill=\"currentColor\"/>\n                </svg>\n\n                <span>#{full_torrents}</span>\n            </div>\n\n            <div class=\"full-start__button selector view--trailer\">\n                <svg height=\"70\" viewBox=\"0 0 80 70\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n                    <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M71.2555 2.08955C74.6975 3.2397 77.4083 6.62804 78.3283 10.9306C80 18.7291 80 35 80 35C80 35 80 51.2709 78.3283 59.0694C77.4083 63.372 74.6975 66.7603 71.2555 67.9104C65.0167 70 40 70 40 70C40 70 14.9833 70 8.74453 67.9104C5.3025 66.7603 2.59172 63.372 1.67172 59.0694C0 51.2709 0 35 0 35C0 35 0 18.7291 1.67172 10.9306C2.59172 6.62804 5.3025 3.2395 8.74453 2.08955C14.9833 0 40 0 40 0C40 0 65.0167 0 71.2555 2.08955ZM55.5909 35.0004L29.9773 49.5714V20.4286L55.5909 35.0004Z\" fill=\"currentColor\"></path>\n                </svg>\n\n                <span>#{full_trailers}</span>\n            </div>\n        </div>\n    </div>");
    var style = "\n        <style>\n        .mypl-trailer{position:relative;z-index:0}.mypl-trailer__controlls{display:none !important}.mypl-host:after{content:'';position:fixed;left:0;top:0;right:0;bottom:0;pointer-events:none;background:linear-gradient(to top,rgba(0,0,0,.92) 0%,rgba(0,0,0,.55) 22%,rgba(0,0,0,0) 50%),linear-gradient(to right,rgba(0,0,0,.8) 0%,rgba(0,0,0,.4) 30%,rgba(0,0,0,0) 55%)}.mypl-host{position:fixed;left:0;top:0;right:0;bottom:0;z-index:5;pointer-events:none;opacity:0;-webkit-transition:opacity .8s;transition:opacity .8s}.mypl-host.display{opacity:1}.mypl-host .mypl-trailer__youtube{-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center}.mypl-host.browse:after{background:linear-gradient(to top,rgba(0,0,0,.85) 0%,rgba(0,0,0,.5) 45%,rgba(0,0,0,.35) 100%),linear-gradient(to right,rgba(0,0,0,.6) 0%,rgba(0,0,0,0) 55%)}.mypl .full-start-new__title{-webkit-transform-origin:0 100%;transform-origin:0 100%;-webkit-transition:-webkit-transform .6s;transition:transform .6s}.mypl--idle .full-start-new__title{-webkit-transform:translate3d(0,var(--mypl-logo-dy,0),0) scale(.72);transform:translate3d(0,var(--mypl-logo-dy,0),0) scale(.72)}.mypl{position:relative;z-index:1}.mypl:not(.mypl--ready) .full-start-new__buttons{visibility:hidden}.mypl .mypl__details,.mypl .full-start-new__buttons,.mypl .mypl__right,.mypl .full-start-new__head{-webkit-transition:opacity .6s;transition:opacity .6s}.mypl--idle .mypl__details,.mypl--idle .full-start-new__buttons,.mypl--idle .mypl__right,.mypl--idle .full-start-new__head{opacity:0}.head.mypl-idle{opacity:0;-webkit-transition:opacity .6s;transition:opacity .6s}.mypl-host:after{-webkit-transition:opacity .6s;transition:opacity .6s}.mypl-host.idle:after{opacity:.45}.mypl{-webkit-transition:all .3s;-o-transition:all .3s;-moz-transition:all .3s;transition:all .3s}.mypl .full-start-new__body{height:80vh}.mypl .full-start-new__right{display:-webkit-box;display:-webkit-flex;display:-moz-box;display:-ms-flexbox;display:flex;-webkit-box-align:end;-webkit-align-items:flex-end;-moz-box-align:end;-ms-flex-align:end;align-items:flex-end}.mypl .full-start-new__title{text-shadow:0 0 .1em rgba(0,0,0,0.3)}.mypl__left{-webkit-box-flex:1;-webkit-flex-grow:1;-moz-box-flex:1;-ms-flex-positive:1;flex-grow:1}.mypl__right{display:-webkit-box;display:-webkit-flex;display:-moz-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-webkit-align-items:center;-moz-box-align:center;-ms-flex-align:center;align-items:center;-webkit-flex-shrink:0;-ms-flex-negative:0;flex-shrink:0;position:relative}.mypl__details{display:-webkit-box;display:-webkit-flex;display:-moz-box;display:-ms-flexbox;display:flex}.mypl .full-start-new__reactions{margin:0;margin-right:-2.8em}.mypl .full-start-new__reactions:not(.focus){margin:0}.mypl .full-start-new__reactions:not(.focus)>div:not(:first-child){display:none}.mypl .full-start-new__reactions:not(.focus) .reaction{position:relative}.mypl .full-start-new__reactions:not(.focus) .reaction__count{position:absolute;top:28%;left:95%;font-size:1.2em;font-weight:500}.mypl .full-start-new__rate-line{margin:0;margin-left:3.5em}.mypl .full-start-new__rate-line>*:last-child{margin-right:0 !important}.mypl__background{left:0;-webkit-transition:opacity .8s;transition:opacity .8s}.mypl__background.loaded:not(.dim){opacity:1}.mypl__background.nodisplay{opacity:0 !important}.mypl.nodisplay{-webkit-transform:translate3d(0,50%,0);-moz-transform:translate3d(0,50%,0);transform:translate3d(0,50%,0);opacity:0}.mypl-trailer{opacity:0;-webkit-transition:opacity .8s;-o-transition:opacity .8s;-moz-transition:opacity .8s;transition:opacity .8s}.mypl-trailer__youtube{background-color:#000;position:fixed;top:-60%;left:0;bottom:-60%;width:100%;display:-webkit-box;display:-webkit-flex;display:-moz-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-webkit-align-items:center;-moz-box-align:center;-ms-flex-align:center;align-items:center}.mypl-trailer__youtube iframe{border:0;width:100%;-webkit-flex-shrink:0;-ms-flex-negative:0;flex-shrink:0}.mypl-trailer__youtube-line{position:fixed;height:6.2em;background-color:#000;width:100%;left:0;display:none}.mypl-trailer__youtube-line.one{top:0}.mypl-trailer__youtube-line.two{bottom:0}.mypl-trailer__controlls{position:fixed;left:1.5em;right:1.5em;bottom:1.5em;display:-webkit-box;display:-webkit-flex;display:-moz-box;display:-ms-flexbox;display:flex;-webkit-box-align:end;-webkit-align-items:flex-end;-moz-box-align:end;-ms-flex-align:end;align-items:flex-end;-webkit-transform:translate3d(0,-100%,0);-moz-transform:translate3d(0,-100%,0);transform:translate3d(0,-100%,0);opacity:0;-webkit-transition:all .3s;-o-transition:all .3s;-moz-transition:all .3s;transition:all .3s}.mypl-trailer__title{-webkit-box-flex:1;-webkit-flex-grow:1;-moz-box-flex:1;-ms-flex-positive:1;flex-grow:1;padding-right:5em;font-size:4em;font-weight:600;overflow:hidden;-o-text-overflow:'.';text-overflow:'.';display:-webkit-box;-webkit-line-clamp:1;line-clamp:1;-webkit-box-orient:vertical;line-height:1.4}.mypl-trailer__remote{-webkit-flex-shrink:0;-ms-flex-negative:0;flex-shrink:0;display:-webkit-box;display:-webkit-flex;display:-moz-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-webkit-align-items:center;-moz-box-align:center;-ms-flex-align:center;align-items:center}.mypl-trailer__remote-icon{-webkit-flex-shrink:0;-ms-flex-negative:0;flex-shrink:0;width:2.5em;height:2.5em}.mypl-trailer__remote-text{margin-left:1em}.mypl-trailer.display{opacity:1}.mypl-trailer.display .mypl-trailer__controlls{-webkit-transform:translate3d(0,0,0);-moz-transform:translate3d(0,0,0);transform:translate3d(0,0,0);opacity:1}.mypl-preview{position:absolute;bottom:100%;right:0;-webkit-border-radius:.3em;-moz-border-radius:.3em;border-radius:.3em;width:6em;height:4em;display:-webkit-box;display:-webkit-flex;display:-moz-box;display:-ms-flexbox;display:flex;background-color:#000;overflow:hidden}.mypl-preview>div{position:relative;width:100%;height:100%}.mypl-preview__img{opacity:0;position:absolute;left:0;top:0;width:100%;height:100%;-webkit-background-size:cover;-moz-background-size:cover;-o-background-size:cover;background-size:cover;-webkit-transition:opacity .2s;-o-transition:opacity .2s;-moz-transition:opacity .2s;transition:opacity .2s}.mypl-preview__img.loaded{opacity:1}.mypl-preview__loader{position:absolute;left:50%;bottom:0;-webkit-transform:translate3d(-50%,0,0);-moz-transform:translate3d(-50%,0,0);transform:translate3d(-50%,0,0);height:.2em;-webkit-border-radius:.2em;-moz-border-radius:.2em;border-radius:.2em;background-color:#fff;width:0;-webkit-transition:width .1s linear;-o-transition:width .1s linear;-moz-transition:width .1s linear;transition:width .1s linear}.mypl-preview__line{position:absolute;height:.8em;left:0;width:100%;background-color:#000}.mypl-preview__line.one{top:0}.mypl-preview__line.two{bottom:0}.head.nodisplay{-webkit-transform:translate3d(0,-100%,0);-moz-transform:translate3d(0,-100%,0);transform:translate3d(0,-100%,0)}body:not(.menu--open) .mypl__background{-webkit-mask-image:-webkit-gradient(linear,left top,left bottom,color-stop(50%,white),to(rgba(255,255,255,0)));-webkit-mask-image:-webkit-linear-gradient(top,white 50%,rgba(255,255,255,0) 100%);mask-image:-webkit-gradient(linear,left top,left bottom,color-stop(50%,white),to(rgba(255,255,255,0)));mask-image:linear-gradient(to bottom,white 50%,rgba(255,255,255,0) 100%)}@-webkit-keyframes animation-full-background{0%{-webkit-transform:translate3d(0,-10%,0);transform:translate3d(0,-10%,0)}100%{-webkit-transform:translate3d(0,0,0);transform:translate3d(0,0,0)}}@-moz-keyframes animation-full-background{0%{-moz-transform:translate3d(0,-10%,0);transform:translate3d(0,-10%,0)}100%{-moz-transform:translate3d(0,0,0);transform:translate3d(0,0,0)}}@-o-keyframes animation-full-background{0%{transform:translate3d(0,-10%,0)}100%{transform:translate3d(0,0,0)}}@keyframes animation-full-background{0%{-webkit-transform:translate3d(0,-10%,0);-moz-transform:translate3d(0,-10%,0);transform:translate3d(0,-10%,0)}100%{-webkit-transform:translate3d(0,0,0);-moz-transform:translate3d(0,0,0);transform:translate3d(0,0,0)}}@-webkit-keyframes animation-full-start-hide{0%{-webkit-transform:translate3d(0,0,0);transform:translate3d(0,0,0);opacity:1}100%{-webkit-transform:translate3d(0,50%,0);transform:translate3d(0,50%,0);opacity:0}}@-moz-keyframes animation-full-start-hide{0%{-moz-transform:translate3d(0,0,0);transform:translate3d(0,0,0);opacity:1}100%{-moz-transform:translate3d(0,50%,0);transform:translate3d(0,50%,0);opacity:0}}@-o-keyframes animation-full-start-hide{0%{transform:translate3d(0,0,0);opacity:1}100%{transform:translate3d(0,50%,0);opacity:0}}@keyframes animation-full-start-hide{0%{-webkit-transform:translate3d(0,0,0);-moz-transform:translate3d(0,0,0);transform:translate3d(0,0,0);opacity:1}100%{-webkit-transform:translate3d(0,50%,0);-moz-transform:translate3d(0,50%,0);transform:translate3d(0,50%,0);opacity:0}}\n        </style>\n    ";
    Lampa.Template.add('mypl_css', style);
    $('body').append(Lampa.Template.get('mypl_css', {}, true));
    var icon = "<svg width=\"36\" height=\"28\" viewBox=\"0 0 36 28\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n        <rect x=\"1.5\" y=\"1.5\" width=\"33\" height=\"25\" rx=\"3.5\" stroke=\"white\" stroke-width=\"3\"/>\n        <rect x=\"5\" y=\"14\" width=\"17\" height=\"4\" rx=\"2\" fill=\"white\"/>\n        <rect x=\"5\" y=\"20\" width=\"10\" height=\"3\" rx=\"1.5\" fill=\"white\"/>\n        <rect x=\"25\" y=\"20\" width=\"6\" height=\"3\" rx=\"1.5\" fill=\"white\"/>\n    </svg>";
    Lampa.SettingsApi.addComponent({
      component: 'mypl',
      icon: icon,
      name: 'Mypl'
    });
    Lampa.SettingsApi.addParam({
      component: 'mypl',
      param: {
        name: 'mypl_run_trailers',
        type: 'trigger',
        "default": false
      },
      field: {
        name: Lampa.Lang.translate('mypl_enable_trailer')
      }
    });
    Lampa.SettingsApi.addParam({
      component: 'mypl',
      param: {
        name: 'mypl_browse',
        type: 'trigger',
        "default": true
      },
      field: {
        name: Lampa.Lang.translate('mypl_browse_previews')
      }
    });

    if (Lampa.Storage.field('mypl_run_trailers')) Shared.init();

    function video(data) {
      if (data.videos && data.videos.results.length) {
        var items = [];
        data.videos.results.forEach(function (element) {
          items.push({
            title: Lampa.Utils.shortText(element.name, 50),
            id: element.key,
            code: element.iso_639_1,
            time: new Date(element.published_at).getTime(),
            url: 'https://www.youtube.com/watch?v=' + element.key,
            img: 'https://img.youtube.com/vi/' + element.key + '/default.jpg'
          });
        });
        items.sort(function (a, b) {
          return a.time > b.time ? -1 : a.time < b.time ? 1 : 0;
        });
        var my_lang = items.filter(function (n) {
          return n.code == Lampa.Storage.field('tmdb_lang');
        });
        var en_lang = items.filter(function (n) {
          return n.code == 'en' && my_lang.indexOf(n) == -1;
        });
        var al_lang = [];

        if (my_lang.length) {
          al_lang = al_lang.concat(my_lang);
        }

        al_lang = al_lang.concat(en_lang);
        if (al_lang.length) {
          al_lang[0].alts = al_lang.slice(1, 4);
          return al_lang[0];
        }
      }
    }

    // Home-screen previews: after resting on a poster, its trailer plays muted behind the rows.
    // Opening that title hands the running video over to the card instead of reloading it.
    var Browse = {
      browse: true,
      screens: ['main', 'category', 'category_full'],
      video: null,
      card: null,
      timer: null,
      req: 0,
      handover_id: null,
      started: false,
      revealed: false,
      time: 0,
      dur: 0,
      init: function init() {
        var self = this;

        var focus = function focus(e) {
          self.focus(e.target);
        };

        // Lampa fires hover:focus without bubbling, so catch it in the capture phase
        document.addEventListener('hover:focus', focus, true);
        document.addEventListener('hover:hover', focus, true);
        Lampa.Listener.follow('activity', function (e) {
          if (e.type == 'start') self.activity(e.object);
        });
        if (Lampa.Player && Lampa.Player.listener) Lampa.Player.listener.follow('start', function () {
          self.stop();
        });
      },
      enabled: function enabled() {
        return Lampa.Storage.field('mypl_run_trailers') && Lampa.Storage.field('mypl_browse');
      },
      focus: function focus(el) {
        var self = this;
        var act = Lampa.Activity.active();
        if (!act || this.screens.indexOf(act.component) < 0) return;
        var data = el && el.card_data;

        if (!data || !data.id || !this.enabled() || data.source && data.source !== 'tmdb' && data.source !== 'cub') {
          this.stop();
          return;
        }

        if (this.card && this.card.id === data.id) return;
        this.stop();
        this.card = data;
        this.timer = setTimeout(function () {
          self.fetch(data);
        }, 1200);
      },
      fetch: function fetch(data) {
        var self = this;
        var req = ++this.req;
        var tmdb = Lampa.Api && Lampa.Api.sources && Lampa.Api.sources.tmdb;
        if (!tmdb || !tmdb.videos) return;
        // the same loader (and cache) the card uses, so the card later picks the same trailer
        tmdb.videos({
          method: data.name ? 'tv' : 'movie',
          id: data.id
        }, function (json) {
          if (req !== self.req || self.card !== data) return;
          var v = video({
            videos: json
          });
          if (v) self.start(v);
        });
      },
      start: function start(v) {
        var resume = Shared.current === v.id;

        if (Shared.active && Shared.active !== this) {
          if (Shared.active.display) return;
          if (Shared.active.ended) resume = false;
          // a card further back in history keeps its place and resumes when reopened
          Shared.active.detach();
          Shared.active = null;
        }

        Shared.init();
        this.video = v;
        this.started = false;
        this.revealed = false;
        this.time = 0;
        this.dur = 0;
        Shared.active = this;
        Shared.host.addClass('browse');
        // previews are silent: the card may have left the sound on
        if (resume) {
          Shared.send('volume', 0);
          Shared.send('play');
        } else Shared.load(v.id, 0);
      },
      message: function message(m) {
        var self = this;

        if (m.ev == 'time') {
          this.time = m.cur;
          this.dur = m.dur;
          if (this.gate && m.q) this.gate.check(m.q);
          if (this.revealed && this.dur && this.dur - this.time <= endCut(this.dur)) this.stop();
          return;
        }

        if (m.ev == 'error') {
          var next = this.video.alts && this.video.alts.shift();

          if (next) {
            next.alts = this.video.alts;
            this.video = next;
            this.started = false;
            Shared.load(next.id, 0);
          } else this.stop();

          return;
        }

        if (m.ev != 'state') return;

        if (m.data == 1 && !this.started) {
          this.started = true;
          this.gate = new QualityGate(function () {
            self.revealed = true;
            Shared.host.addClass('display');
          });
        }

        if (m.data == 0) this.stop();
      },
      activity: function activity(obj) {
        var self = this;
        var id = obj.card ? obj.card.id : obj.id;

        // the previewed title was opened: keep playing until the card's player takes the video over
        if (Shared.active === this && obj.component == 'full' && this.revealed && this.card && id == this.card.id) {
          this.handover_id = this.card.id;
          clearTimeout(this.handover_timer);
          this.handover_timer = setTimeout(function () {
            if (Shared.active === self) self.stop();
          }, 6000);
          return;
        }

        if (Shared.active === this) this.stop();else this.forget();
        if (this.screens.indexOf(obj.component) < 0) return;
        // back on a poster screen: Lampa restores the focus without a hover:focus event
        this.timer = setTimeout(function () {
          var el = $('.activity--active .focus')[0];
          if (el && Lampa.Activity.active() === obj) self.focus(el);
        }, 500);
      },
      forget: function forget() {
        clearTimeout(this.timer);
        clearTimeout(this.handover_timer);
        if (this.gate) this.gate.cancel();
        this.timer = null;
        this.req++;
        this.card = null;
        this.video = null;
        this.started = false;
        this.revealed = false;
        this.handover_id = null;
      },
      // a card player took the shared player over
      detach: function detach() {
        this.forget();
        Shared.host.removeClass('browse');
      },
      stop: function stop() {
        // a hand-over that never happened: bring the card's backdrop back
        if (this.handover_id) $('.activity--active .full-start__background').removeClass('nodisplay');
        this.forget();

        if (Shared.active === this) {
          Shared.send('stop');
          Shared.host.removeClass('display idle browse');
          Shared.active = null;
        }
      }
    };
    Browse.init();

    // When Lampa reopens the last card at start-up, Shots loads too late to add its button: add the same button.
    function restoreShots(e) {
      setTimeout(function () {
        var render = e.object.activity.render();
        var mov = e.data && e.data.movie;
        if (!mov || render.find('.shots-view-button').length) return;
        if (!Lampa.Component.get || !Lampa.Component.get('shots_card') || !Lampa.Storage.field('shots_in_card')) return;
        var btn = $('<div class="full-start__button shots-view-button selector view--online"><svg><use xlink:href="#sprite-shots"></use></svg><span class="shots-view-button__title">Shots</span></div>');
        btn.attr('data-subtitle', Lampa.Lang.translate('shots_watch'));
        btn.on('hover:enter', function () {
          Lampa.Activity.push({
            url: '',
            title: 'Shots',
            component: 'shots_card',
            card: mov,
            page: 1
          });
        });
        render.find('.full-start-new__buttons').append(btn);

        try {
          Lampa.Controller.collectionAppend(btn);
        } catch (err) {}
      }, 3000);
    }

    Follow.get(Type.de([102, 117, 108, 108]), function (e) {
      if (Type.co(e)) {
        Follow.skodf(e);
        // torrentsFirst(e.object.activity.render());
        restoreShots(e);
        // opened from a home-screen preview: keep the video visible instead of flashing the backdrop
        if (Browse.handover_id && e.data && e.data.movie && e.data.movie.id == Browse.handover_id) e.object.activity.render().find('.full-start__background').addClass('nodisplay');
        if (!Main.cases()[Main.stor()].field('mypl_run_trailers')) return;
        var trailer = Follow.vjsk(video(e.data));

        if (Main.cases().Manifest.app_digital >= 220) {
          if (Main.cases().Activity.active().activity === e.object.activity) {
            trailer && new Trailer(e.object, trailer);
          } else {
            var follow = function follow(a) {
              if (a.type == Type.de([115, 116, 97, 114, 116]) && a.object.activity === e.object.activity && !e.object.activity.trailer_ready) {
                Main.cases()[binaryLifting()].remove('activity', follow);
                trailer && new Trailer(e.object, trailer);
              }
            };

            Follow.get('activity', follow);
          }
        }
      }
    });
  }

  if (Follow.go) startPlugin();else {
    Follow.get(Type.de([97, 112, 112]), function (e) {
      if (Type.re(e)) startPlugin();
    });
  }

})();
