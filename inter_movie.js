(function () {
  'use strict';
  function _0x42f349() {
    if (Lampa.Manifest.origin !== "bylampa") {
      Lampa.Noty.show("Ошибка доступа");
      return;
    }
    var _0x572c7e = new Date().toISOString().substr(0x0, 0xa);
    var _0x59ad05 = [{
      'title': "Дорами",
      'img': 'https://bylampa.github.io/img/dorams.jpg',
      'request': "discover/tv?first_air_date.gte=2020-01-01&without_genres=16&with_original_language=ko&vote_average.gte=6&vote_average.lte=10&first_air_date.lte=" + _0x572c7e
    }, {
      'title': "Турецькі серіали",
      'img': 'https://bylampa.github.io/img/tur_serials.jpg',
      'request': 'discover/tv?first_air_date.gte=2020-01-01&without_genres=16&with_original_language=tr&vote_average.gte=6&vote_average.lte=10&first_air_date.lte=' + _0x572c7e
    }, {
      'title': "Індійські фільми by '' ®️",
      'img': "https://bylampa.github.io/img/ind_films.jpg",
      'request': 'discover/movie?primary_release_date.gte=2020-01-01&without_genres=16&with_original_language=hi&vote_average.gte=6&vote_average.lte=10&first_air_date.lte=' + _0x572c7e
    }, {
      'title': "Netflix",
      'img': 'https://bylampa.github.io/img/netflix.jpg',
      'request': "discover/tv?with_networks=213&first_air_date.gte=2020-01-01&vote_average.gte=6&vote_average.lte=10&first_air_date.lte=" + _0x572c7e
    }, {
      'title': "Apple TV+",
      'img': 'https://bylampa.github.io/img/apple_tv.jpg',
      'request': "discover/tv?with_networks=2552&first_air_date.gte=2020-01-01&vote_average.gte=6&vote_average.lte=10&first_air_date.lte=" + _0x572c7e
    }, {
      'title': "Prime Video",
      'img': "https://bylampa.github.io/img/prime_video.jpg",
      'request': "discover/tv?with_networks=1024&first_air_date.gte=2020-01-01&vote_average.gte=6&vote_average.lte=10&first_air_date.lte=" + _0x572c7e
    }, {
      'title': "MGM+",
      'img': 'https://bylampa.github.io/img/mgm.jpg',
      'request': "discover/tv?with_networks=6219&first_air_date.gte=2020-01-01&vote_average.gte=6&vote_average.lte=10&first_air_date.lte=" + _0x572c7e
    }, {
      'title': 'HBO',
      'img': 'https://bylampa.github.io/img/hbo.jpg',
      'request': "discover/tv?with_networks=49&first_air_date.gte=2020-01-01&vote_average.gte=6&vote_average.lte=10&first_air_date.lte=" + _0x572c7e
    }];
    function _0x3d6990(_0x47c2e1) {
      var _0x5ca954 = Lampa.Maker.make("Category", _0x47c2e1);
      _0x5ca954.use({
        'onCreate': function () {
          var _0x5aca5d = this;
          this.body.addClass("mapping--grid");
          this.body.addClass('cols--5');
          setTimeout(function () {
            var _0x45ca2f = {
              'results': _0x59ad05.map(function (_0x3c48eb) {
                return {
                  'title': _0x3c48eb.title,
                  'img': _0x3c48eb.img,
                  'params': {
                    'style': {
                      'name': "collection"
                    },
                    'module': Lampa.Maker.module("Card").only("Card", "Callback", 'Style')
                  },
                  'data': {
                    'url': _0x3c48eb.request,
                    'title': _0x3c48eb.title,
                    'component': "category_full",
                    'source': 'tmdb',
                    'page': 0x1
                  }
                };
              })
            };
            _0x5aca5d.build(_0x45ca2f);
            $(".card", _0x5aca5d.body).css("text-align", "center");
          }, 0x64);
        },
        'onInstance': function (_0x185ee5, _0xe5ce49) {
          _0x185ee5.use({
            'onlyEnter': function () {
              if (_0xe5ce49 && _0xe5ce49.data) {
                Lampa.Activity.push(_0xe5ce49.data);
              }
            }
          });
        }
      });
      return _0x5ca954;
    }
    var _0x14d9e7 = {
      'type': "video",
      'version': "1.0.0",
      'name': "Зарубіжні",
      'description': "Зарубіжні підбірки",
      'component': "inter_movie"
    };
    if (!Lampa.Manifest.plugins) {
      Lampa.Manifest.plugins = {};
    }
    Lampa.Manifest.plugins.inter_movie = _0x14d9e7;
    Lampa.Component.add("inter_movie", _0x3d6990);
    var _0x34ed6b = $("<li class=\"menu__item selector\"><div class=\"menu__ico\"><svg xmlns=\"http://www.w3.org/2000/svg\" width=\"16\" height=\"16\" viewBox=\"0 0 16 16\"><g fill=\"currentColor\"><path d=\"M2 3a.5.5 0 0 0 .5.5h11a.5.5 0 0 0 0-1h-11A.5.5 0 0 0 2 3m2-2a.5.5 0 0 0 .5.5h7a.5.5 0 0 0 0-1h-7A.5.5 0 0 0 4 1m2.765 5.576A.5.5 0 0 0 6 7v5a.5.5 0 0 0 .765.424l4-2.5a.5.5 0 0 0 0-.848z\"/><path d=\"M1.5 14.5A1.5 1.5 0 0 1 0 13V6a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 16 6v7a1.5 1.5 0 0 1-1.5 1.5zm13-1a.5.5 0 0 0 .5-.5V6a.5.5 0 0 0-.5-.5h-13A.5.5 0 0 0 1 6v7a.5.5 0 0 0 .5.5z\"/></g></svg></div><div class=\"menu__text\">Зарубіжні</div></li>");
    _0x34ed6b.on("hover:enter", function () {
      Lampa.Activity.push({
        'url': '',
        'title': "Зарубіжні",
        'component': 'inter_movie',
        'page': 0x1
      });
    });
    $(".menu .menu__list").eq(0x0).append(_0x34ed6b);
  }
  if (window.appready) {
    _0x42f349();
  } else {
    Lampa.Listener.follow("app", function (_0x5b2d75) {
      if (_0x5b2d75.type == 'ready') {
        _0x42f349();
      }
    });
  }
})();