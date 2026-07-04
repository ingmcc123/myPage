(function () {
  'use strict';

  var DEFAULT_CENTER = { lat: 37.5666805, lng: 126.9784147 }; // 서울시청 (위치 권한 거부 시 기본값)

  var state = {
    config: null,
    map: null,
    userMarker: null,
    storeMarkers: [],
    infoWindow: null,
    userLocation: null,
    regionName: '',
    recommendations: [],
    selectedMenuId: null,
  };

  var el = {
    map: document.getElementById('map'),
    mapFallback: document.getElementById('mapFallback'),
    mapLoading: document.getElementById('mapLoading'),
    locateBtn: document.getElementById('locateBtn'),
    locationDot: document.getElementById('locationDot'),
    locationLabel: document.getElementById('locationLabel'),
    moodForm: document.getElementById('moodForm'),
    moodInput: document.getElementById('moodInput'),
    searchBtn: document.getElementById('searchBtn'),
    searchBtnText: document.querySelector('.mood-form__submit-text'),
    searchBtnSpinner: document.querySelector('.mood-form__spinner'),
    statusText: document.getElementById('statusText'),
    recommendSection: document.getElementById('recommendSection'),
    recommendTitle: document.getElementById('recommendTitle'),
    menuList: document.getElementById('menuList'),
    storeStrip: document.getElementById('storeStrip'),
    storeStripTitle: document.getElementById('storeStripTitle'),
    storeModeBadge: document.getElementById('storeModeBadge'),
    storeList: document.getElementById('storeList'),
  };

  function setStatus(text, isError) {
    el.statusText.textContent = text || '';
    el.statusText.classList.toggle('error', Boolean(isError));
  }

  function setSearching(isSearching) {
    el.searchBtn.disabled = isSearching;
    el.searchBtnText.classList.toggle('hidden', isSearching);
    el.searchBtnSpinner.classList.toggle('hidden', !isSearching);
  }

  function setLocationLabel(text, statusKind) {
    el.locationLabel.textContent = text;
    el.locationDot.classList.remove('ok', 'error');
    if (statusKind) el.locationDot.classList.add(statusKind);
  }

  // ---------------------------------------------------------------------
  // 1. 설정 로드 + 네이버 지도 SDK 동적 로딩
  // ---------------------------------------------------------------------

  function fetchConfig() {
    return fetch('/api/config').then(function (res) {
      if (!res.ok) throw new Error('설정을 불러오지 못했습니다.');
      return res.json();
    });
  }

  function loadNaverMapsSdk(clientId) {
    return new Promise(function (resolve, reject) {
      if (!clientId) {
        reject(new Error('NO_CLIENT_ID'));
        return;
      }
      var callbackName = '__onNaverMapsReady';
      window[callbackName] = function () {
        delete window[callbackName];
        resolve();
      };
      var script = document.createElement('script');
      script.src =
        'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=' +
        encodeURIComponent(clientId) +
        '&submodules=geocoder&callback=' +
        callbackName;
      script.async = true;
      script.onerror = function () {
        reject(new Error('MAPS_SDK_LOAD_FAILED'));
      };
      document.head.appendChild(script);
    });
  }

  // ---------------------------------------------------------------------
  // 2. 지도 초기화 + 현재 위치
  // ---------------------------------------------------------------------

  function initMap(center) {
    state.map = new naver.maps.Map(el.map, {
      center: new naver.maps.LatLng(center.lat, center.lng),
      zoom: 16,
      minZoom: 11,
      zoomControl: true,
      zoomControlOptions: { position: naver.maps.Position.RIGHT_BOTTOM },
    });
    state.infoWindow = new naver.maps.InfoWindow({ anchorSkew: true });
    el.mapLoading.classList.add('hidden');
  }

  function upsertUserMarker(lat, lng) {
    var position = new naver.maps.LatLng(lat, lng);
    if (state.userMarker) {
      state.userMarker.setPosition(position);
      return;
    }
    state.userMarker = new naver.maps.Marker({
      position: position,
      map: state.map,
      icon: {
        content: '<div class="user-marker"></div>',
        anchor: new naver.maps.Point(9, 9),
      },
      zIndex: 200,
    });
  }

  function locateUser(options) {
    var silent = options && options.silent;
    if (!silent) setLocationLabel('위치 확인 중…');

    if (!('geolocation' in navigator)) {
      setLocationLabel('위치 정보 미지원 (기본 위치)', 'error');
      applyUserLocation(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng, { skipRegion: false });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        applyUserLocation(pos.coords.latitude, pos.coords.longitude, {});
      },
      function () {
        setLocationLabel('위치 권한 거부됨 (기본 위치 사용)', 'error');
        if (!state.userLocation) {
          applyUserLocation(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng, {});
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  }

  function applyUserLocation(lat, lng) {
    state.userLocation = { lat: lat, lng: lng };

    if (state.map) {
      state.map.setCenter(new naver.maps.LatLng(lat, lng));
      upsertUserMarker(lat, lng);
      reverseGeocodeRegion(lat, lng);
    }

    setLocationLabel('현재 위치 확인됨', 'ok');
  }

  function reverseGeocodeRegion(lat, lng) {
    if (!window.naver || !naver.maps.Service || !naver.maps.Service.reverseGeocode) {
      return;
    }
    naver.maps.Service.reverseGeocode(
      {
        coords: new naver.maps.LatLng(lat, lng),
        orders: [naver.maps.Service.OrderType.ADDR, naver.maps.Service.OrderType.ROAD_ADDR].join(','),
      },
      function (status, response) {
        try {
          if (status !== naver.maps.Service.Status.OK) return;
          var results = response.v2 && response.v2.results;
          if (!results || !results.length) return;
          var item = results.find(function (r) { return r.name === 'addr'; }) || results[0];
          var region = item.region || {};
          var parts = [region.area2 && region.area2.name, region.area3 && region.area3.name].filter(Boolean);
          state.regionName = parts.join(' ').trim();
          if (state.regionName) {
            setLocationLabel(state.regionName, 'ok');
          }
        } catch (err) {
          // 지오코딩 실패는 치명적이지 않으므로 조용히 무시 (서버가 region 없이도 검색을 처리함)
          console.warn('reverse geocode parse failed', err);
        }
      }
    );
  }

  // ---------------------------------------------------------------------
  // 3. 기분 검색 -> 추천 메뉴
  // ---------------------------------------------------------------------

  function submitMood(event) {
    event.preventDefault();
    var mood = el.moodInput.value.trim();
    if (!mood) {
      setStatus('기분이나 지금 상황을 먼저 입력해주세요.', true);
      el.moodInput.focus();
      return;
    }
    if (!state.userLocation) {
      setStatus('현재 위치를 확인하는 중이에요. 잠시 후 다시 시도해주세요.', true);
      return;
    }

    setSearching(true);
    setStatus('기분을 분석해서 걸어갈 수 있는 메뉴를 찾고 있어요…');
    clearStoreMarkers();
    el.storeStrip.classList.add('hidden');
    state.selectedMenuId = null;

    fetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mood: mood,
        lat: state.userLocation.lat,
        lng: state.userLocation.lng,
        region: state.regionName,
      }),
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) throw new Error(data.error || '추천을 불러오지 못했습니다.');
          return data;
        });
      })
      .then(function (data) {
        state.recommendations = data.recommendations || [];
        renderRecommendations(mood, data);
      })
      .catch(function (err) {
        setStatus(err.message || '문제가 발생했어요. 다시 시도해주세요.', true);
        el.recommendSection.classList.add('hidden');
      })
      .finally(function () {
        setSearching(false);
      });
  }

  function renderRecommendations(mood, data) {
    var list = data.recommendations || [];
    el.menuList.innerHTML = '';

    if (!list.length) {
      setStatus('걸어갈 수 있는 거리에서 어울리는 메뉴를 찾지 못했어요. 다른 표현으로 시도해보세요.', true);
      el.recommendSection.classList.add('hidden');
      return;
    }

    setStatus(
      (data.usedMock ? '📍 데모 데이터 기준 · ' : '📍 실시간 검색 기준 · ') +
        '도보 ' + Math.round(data.walkRadiusMeters / 100) / 10 + 'km 이내 추천'
    );
    el.recommendTitle.textContent = '"' + mood + '" 기분엔 이런 메뉴 어때요?';
    el.recommendSection.classList.remove('hidden');

    list.forEach(function (item) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'menu-chip';
      chip.setAttribute('role', 'listitem');
      chip.dataset.menuId = item.id;
      chip.innerHTML =
        '<span class="menu-chip__row">' +
          '<span class="menu-chip__emoji">' + item.emoji + '</span>' +
          '<span>' + item.label + '</span>' +
          '<span class="menu-chip__count">' + item.storeCount + '곳</span>' +
        '</span>' +
        '<span class="menu-chip__reason">' + item.reason + '</span>';
      chip.addEventListener('click', function () {
        selectMenu(item, chip);
      });
      el.menuList.appendChild(chip);
    });
  }

  // ---------------------------------------------------------------------
  // 4. 추천 메뉴 선택 -> 지도에 매장 위치 표시
  // ---------------------------------------------------------------------

  function clearStoreMarkers() {
    state.storeMarkers.forEach(function (marker) { marker.setMap(null); });
    state.storeMarkers = [];
    if (state.infoWindow) state.infoWindow.close();
  }

  function selectMenu(item, chipEl) {
    state.selectedMenuId = item.id;

    Array.prototype.forEach.call(el.menuList.querySelectorAll('.menu-chip'), function (node) {
      node.classList.toggle('selected', node === chipEl);
    });

    clearStoreMarkers();
    plotStoresOnMap(item);
    renderStoreStrip(item);
  }

  function plotStoresOnMap(item) {
    if (!state.map || !window.naver) return;

    var bounds = new naver.maps.LatLngBounds();
    if (state.userLocation) {
      bounds.extend(new naver.maps.LatLng(state.userLocation.lat, state.userLocation.lng));
    }

    item.stores.forEach(function (store, index) {
      var position = new naver.maps.LatLng(store.lat, store.lng);
      var marker = new naver.maps.Marker({
        position: position,
        map: state.map,
        title: store.name,
        icon: {
          content:
            '<div style="display:flex;align-items:center;justify-content:center;' +
            'width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);' +
            'background:#ff6b4a;box-shadow:0 3px 8px rgba(0,0,0,.25);border:2px solid #fff;">' +
            '<span style="transform:rotate(45deg);color:#fff;font-size:12px;font-weight:700;">' +
            (index + 1) + '</span></div>',
          anchor: new naver.maps.Point(15, 30),
        },
        zIndex: 100,
      });

      naver.maps.Event.addListener(marker, 'click', function () {
        openStoreInfoWindow(store, marker);
      });

      state.storeMarkers.push(marker);
      bounds.extend(position);
    });

    state.map.fitBounds(bounds, { top: 50, right: 40, bottom: 50, left: 40 });

    if (item.stores.length === 1 && state.map.getZoom() > 17) {
      state.map.setZoom(17);
    }
  }

  function openStoreInfoWindow(store, marker) {
    state.infoWindow.setContent(
      '<div class="map-info-window"><strong>' + store.name + '</strong>' +
        '<span>' + (store.roadAddress || store.address || '') + '</span><br/>' +
        '<span>' + store.walkingLabel + '</span></div>'
    );
    state.infoWindow.open(state.map, marker);
  }

  function renderStoreStrip(item) {
    el.storeStripTitle.textContent = item.emoji + ' ' + item.label + ' 근처 매장 (' + item.stores.length + '곳)';
    el.storeModeBadge.classList.toggle('hidden', !item.isMock);
    el.storeList.innerHTML = '';

    item.stores.forEach(function (store, index) {
      var card = document.createElement('div');
      card.className = 'store-card';
      card.setAttribute('role', 'listitem');
      card.innerHTML =
        '<p class="store-card__name">' + (index + 1) + '. ' + store.name + '</p>' +
        '<p class="store-card__addr">' + (store.roadAddress || store.address || '') + '</p>' +
        '<p class="store-card__dist">' + store.walkingLabel + '</p>';
      card.addEventListener('click', function () {
        var marker = state.storeMarkers[index];
        if (marker) {
          state.map.setCenter(marker.getPosition());
          state.map.setZoom(17);
          openStoreInfoWindow(store, marker);
        }
        Array.prototype.forEach.call(el.storeList.querySelectorAll('.store-card'), function (node) {
          node.classList.toggle('active', node === card);
        });
      });
      el.storeList.appendChild(card);
    });

    el.storeStrip.classList.remove('hidden');
  }

  // ---------------------------------------------------------------------
  // 초기화
  // ---------------------------------------------------------------------

  function init() {
    el.moodForm.addEventListener('submit', submitMood);
    el.locateBtn.addEventListener('click', function () {
      locateUser({});
    });

    fetchConfig()
      .then(function (config) {
        state.config = config;
        return loadNaverMapsSdk(config.naverMapClientId);
      })
      .then(function () {
        initMap(DEFAULT_CENTER);
        locateUser({});
      })
      .catch(function (err) {
        console.error(err);
        el.mapLoading.classList.add('hidden');
        el.mapFallback.classList.remove('hidden');
        setLocationLabel('지도 사용 불가 (검색은 가능)', 'error');
        // 지도가 없어도 브라우저 위치 정보만으로 추천 검색은 계속 동작하도록 함
        if ('geolocation' in navigator) {
          navigator.geolocation.getCurrentPosition(
            function (pos) {
              state.userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              setLocationLabel('현재 위치 확인됨', 'ok');
            },
            function () {
              state.userLocation = DEFAULT_CENTER;
              setLocationLabel('기본 위치 사용 중', 'error');
            }
          );
        } else {
          state.userLocation = DEFAULT_CENTER;
        }
      });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
