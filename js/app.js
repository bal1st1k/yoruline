/*! YORULINE | Made by bal1st1k */
/* YORULINE — local arcade shell. No network, no dependencies. */
(() => {
  'use strict';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const { Engine, tracks, cars, upgrades, engines, createTrack, clamp, angleDiff, computeBuild, getSwapPrice, getUpgradePrice } = NDCore;
  const STORAGE_KEY = 'neon-drift.garage.v1';
  const MP_NAME_KEY = 'neon-drift.mp.name';
  const MP_ENDPOINT_KEY = 'neon-drift.mp.endpoint';
  const APP_VERSION = '5.1.0';
  const NEWS_SEEN_KEY = 'neon-drift.news.seen';
  const RELEASE_NOTES = [
    { title: 'Вкладка «Промокоды»', text: '10 новых промокодов: кредиты (включая ₡ 100 000), кейсы Touge Tuned и машины из магазина. Повторная машина компенсируется кредитами.' },
    { title: 'Сугробы в настройках', text: 'Снег постепенно накапливается в сугробы; эффект можно включить или выключить в настройках.' },
    { title: 'Онлайн с живыми игроками', text: 'Гонки 2–4 без ботов и свободный выезд на одном маршруте. Сервер подключается автоматически.' },
    { title: 'Карта маршрута по M', text: 'В свободном выезде клик или касание ставит метку и переносит машину. В онлайн-заезде карта только для просмотра.' },
    { title: 'Зимний сезон', text: 'Ночная зимняя тема с гирляндами, снегом и праздничным оформлением.' },
    { title: '18 маршрутов', text: '16 горных спринтов и 2 скоростные трассы Wangan. Кольцевые трассы убраны.' }
  ];
  const raceModes = { race:'Обычная гонка', 'time-attack':'Time Attack', duel:'Cat & Mouse', random:'Случайный старт' };
  const weatherNames = { dry:'Сухо', rain:'Дождь', fog:'Туман' };
  const ghostKey = (trackId, weather) => `neon-drift.ghost.v1.${trackId}.${weather}`;
  const randomItem = items => items[Math.floor(Math.random() * items.length)];
  const labels = Object.fromEntries(tracks.map(track => [track.id, { en: track.name.toUpperCase(), district: track.name.toUpperCase(), surface: track.family==='wangan'?'WANGAN / ПОТОК':'ТОГЕ / СПРИНТ', condition: 'СТАРТ → ФИНИШ' }]));
  const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const number = value => Math.floor(value || 0).toLocaleString('ru-RU');
  const time = seconds => {
    if (!Number.isFinite(seconds) || seconds <= 0) return '—';
    const total = Math.floor(seconds * 1000 + .001);
    return `${String(Math.floor(total / 60000)).padStart(2, '0')}:${String(Math.floor(total / 1000) % 60).padStart(2, '0')}.${String(total % 1000).padStart(3, '0')}`;
  };
  const finite = (value, fallback = 0, max = 1e9) => Number.isFinite(Number(value)) ? clamp(Number(value), 0, max) : fallback;
  const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const { defaults, sanitize } = NDProgress;
  let storageAvailable = true;
  let startingRace = false;
  NDRenderer.preloadSprites(cars);
  let save;
  let migratedFromV1 = false;
  let migratedFromV2 = false;
  let backupSucceeded = false;
  let firstRun = false;
  let seenVersion = '';
  try {
    const rawText = localStorage.getItem(STORAGE_KEY), rawSave = JSON.parse(rawText || 'null');
    firstRun = !rawText;
    seenVersion = localStorage.getItem(NEWS_SEEN_KEY) || '';
    migratedFromV1 = rawSave?.schema === 'neon-drift' && rawSave.version === 1;
    migratedFromV2 = rawSave?.schema === 'neon-drift' && rawSave.version === 2;
    save = sanitize(rawSave);
    if (migratedFromV1 || migratedFromV2) {
      try {
        const backupKey=STORAGE_KEY + (migratedFromV2 ? '.backup.v2' : '.backup');
        if (!localStorage.getItem(backupKey)) localStorage.setItem(backupKey, rawText);
        backupSucceeded = true;
      } catch (_) { /* The converted garage remains playable if backup storage is full. */ }
    }
  }
  catch (_) { save = defaults(); storageAvailable = false; firstRun = false; seenVersion = APP_VERSION; }
  let toastTimer = 0;
  function toast(message, error = false) {
    const el = $('#toast');
    clearTimeout(toastTimer);
    $('span', el).textContent = message;
    el.classList.toggle('error', error);
    el.classList.add('show');
    toastTimer = setTimeout(() => { el.classList.remove('show'); $('span', el).textContent = ''; }, 3600);
  }
  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); storageAvailable = true; }
    catch (_) {
      if (storageAvailable) toast('Браузер запретил сохранение. Экспортируй прогресс в разделе «Рекорды».', true);
      storageAvailable = false;
    }
    for (const el of $$('[data-wallet]')) el.textContent = number(save.credits);
  }
  const audio = new NDAudio.AudioSystem();
  $('#setting-radio-station').innerHTML=NDRadio.stations.map(station=>`<option value="${station.id}">${station.name}</option>`).join('');
  const radio=new NDRadio.RadioPlayer({onState:renderRadioState});
  function renderRadioState({phase,station}){
    const labels={off:'Радио выключено',gesture:'Нажми «Запустить радио», чтобы начать эфир.',connecting:'Подключение к эфиру…',buffering:'Буферизация эфира…',playing:'В эфире: '+station.name,offline:'Нет интернета. Радио возобновится после подключения.',muted:'Звук выключен. Включи звук для радио.',paused:'Радио приостановлено.',error:'Не удалось подключиться. Повтори попытку или выбери другую станцию.',unsupported:'Этот браузер не поддерживает интернет-радио.'};
    $('#radio-status').textContent=labels[phase]||labels.off;$('#radio-status').dataset.state=phase;
    $('#radio-station-description').textContent=station.genre;$('#radio-source').href=station.website;
    $('#radio-retry').hidden=!['gesture','error','offline'].includes(phase);$('#radio-retry').disabled=phase==='offline';
    $('#radio-retry').textContent=phase==='gesture'?'ЗАПУСТИТЬ РАДИО':'ПОВТОРИТЬ ПОДКЛЮЧЕНИЕ';
  }
  const previewRenderer = new NDRenderer.Renderer($('#preview-canvas'), { quality: save.settings.quality, winter: true });
  const raceRenderer = new NDRenderer.Renderer($('#race-canvas'), { quality: save.settings.quality });
  let demo = null, race = null, racing = false, paused = false, currentPage = 'home';
  let matchup = null, matchupTimer = 0, improvedGhost = false;
  let selectedRaceMode = 'race';
  let revPreview = null;
  let vwPhotoState = null;
  let audiPhotoOpen = false;
  const vwTrialDuration = NDVW.trialDuration;
  let currentModal = null, focusBeforeModal = null, pendingImport = null;
  let lastCountdown = '', awarded = false, countdownEndAt = 0;
  let frameTimestamp = 0, accumulator = 0, hudClock = 0, demoClock = 0;
  const mp = {
    client: null, status: 'offline', detail: '', endpoint: '', name: '', tab: 'race',
    counts: {}, total: 0, online: 0, queue: null, race: null, autoTried: false,
    free: { roomTrack: null, players: [], inGame: false, trackId: null, marker: null },
    views: { free: null, modal: null }, lastStateSent: 0
  };
  const isOnlineMode = () => !!race && (race.mode === 'multiplayer' || race.mode === 'free');
  const keys = new Set(), touch = new Set();
  const adminKeys = new Set();
  let adminResumeRace = false, adminPreviousModal = null;
  const trackCache = Object.fromEntries(tracks.map(track => [track.id, createTrack(track.id)]));
  const garageUI = new NDUX.Interface({ getSave: () => save, trackCache, onReveal: () => audio.play('buy') });
  const winter=new NDWinter.Snow($('#winter-snow'),$('#menu-shell'),$('#modal-backdrop'));
  function syncWinter(){winter.setContext({racing,modal:currentModal,reducedMotion:save.settings.reducedMotion,hidden:document.hidden});}
  function unlockAudio() { Promise.resolve(audio.unlock()).catch(() => {});if(['error','offline'].includes(radio.phase))radio.retry();else radio.unlock(); }
  function stopRev() {
    if (!revPreview) return;
    revPreview.button.setAttribute('aria-pressed', 'false');
    revPreview = null;
    audio.update(null, 0);
  }
  function releaseRev() {
    if (!revPreview?.engine.player.throttle) return;
    revPreview.button.setAttribute('aria-pressed', 'false');
    revPreview.engine.player.throttle = 0;
    revPreview.remaining = 0.7;
  }
  function startRev(button, trigger, duration = Infinity) {
    if (racing || startingRace || currentModal || button.closest('[hidden],[inert]')) return false;
    if (!save.settings.sound || !save.settings.volume) {
      toast('Включи звук и громкость в настройках.', true);
      return false;
    }
    const build = button.hasAttribute('data-rev-build') ? garageUI.currentBuild() : null;
    const engineId = build?.engineId || button.dataset.revEngine;
    if (!Object.hasOwn(NDAudio.profiles, engineId)) return false;
    stopRev();
    const engine = { engineId, mode:'rev', state:'running', player:{ speed:0, throttle:1 },
      effectiveUpgrades:build ? NDCards.getLevels(save.upgrades[build.car.id],save.equippedCards[build.car.id]) : {} };
    const preview = { button, trigger, remaining:duration, engine };
    revPreview = preview;
    button.setAttribute('aria-pressed', 'true');
    audio.unlock().then(ready => {
      if (!ready && revPreview === preview) {
        stopRev();
        toast('Браузер не смог запустить звук двигателя.', true);
      }
    });
    return true;
  }
  function revEngine(dt) {
    if (!revPreview) return null;
    const { button, engine } = revPreview;
    if (startingRace || currentModal || !button.isConnected || button.closest('[hidden],[inert]') || !save.settings.sound) {
      stopRev();
      return null;
    }
    revPreview.remaining -= dt;
    if (revPreview.remaining <= 0) {
      if (!engine.player.throttle) {
        stopRev();
        return null;
      }
      releaseRev();
    }
    return engine;
  }
  function applySettings() {
    audio.setEnabled(save.settings.sound);
    audio.setVolume(save.settings.volume);
    audio.setMusicEnabled(save.settings.music&&!save.settings.radio);
    radio.configure({enabled:save.settings.radio,sound:save.settings.sound,stationId:save.settings.radioStation,volume:save.settings.radioVolume,masterVolume:save.settings.volume});
    previewRenderer.setQuality(save.settings.quality);
    raceRenderer.setQuality(save.settings.quality);
    document.body.classList.toggle('reduce-motion', save.settings.reducedMotion);
    document.body.classList.toggle('no-snowdrifts', !save.settings.snowdrifts);
    $('#setting-snowdrifts').checked = save.settings.snowdrifts;
    $('#sound-button use').setAttribute('href', save.settings.sound ? '#i-volume' : '#i-muted');
    $('#sound-button').setAttribute('aria-label', save.settings.sound ? 'Выключить звук' : 'Включить звук');
    $('#setting-sound').checked = save.settings.sound;
    $('#setting-music').checked = save.settings.music;
    $('#setting-radio').checked=save.settings.radio;
    $('#setting-radio-station').value=save.settings.radioStation;
    $('#setting-radio-volume').value=String(Math.round(save.settings.radioVolume*100));
    $('#setting-radio-volume').disabled=!save.settings.radio;
    $('#radio-volume-label').textContent=String(Math.round(save.settings.radioVolume*100))+'%';
    $('#setting-motion').checked = save.settings.reducedMotion;
    $('#setting-volume').value = String(Math.round(save.settings.volume * 100));
    $('#volume-label').textContent = `${Math.round(save.settings.volume * 100)}%`;
    $('#pause-volume').value = String(Math.round(save.settings.volume * 100));
    $('#pause-volume-label').textContent = `${Math.round(save.settings.volume * 100)}%`;
    $('#setting-quality').value = save.settings.quality;
    syncWinter();
  }

  function renderTracks() { garageUI.renderTracks(); }
  function renderGarage() { garageUI.renderGarage(); }
  function renderRecords() {
    const career = save.career;
    $('#career-stats').innerHTML = [['ЗАВЕРШЕНО ЗАЕЗДОВ',number(career.races)],['ПОБЕД',number(career.wins)],['ОЧКОВ ДРИФТА',number(career.totalDrift)],['ЗАРАБОТАНО КРЕДИТОВ',`<small>₡</small> ${number(career.totalCredits)}`]].map(([label,value]) => `<div class="career-stat"><span>${label}</span><strong>${value}</strong></div>`).join('');
    const completed = tracks.filter(track => save.records[track.id]);
    $('#records-list').innerHTML = completed.length ? completed.map((track,index) => {
      const record = save.records[track.id];
      const car = cars.find(item => item.id === record.carId);
      return `<div class="record-row"><div class="record-route"><span>${String(index + 1).padStart(2,'0')}</span><div><b>${track.name}</b><small>${car ? car.name : 'МАШИНА ИЗ ПРОШЛОГО ЗАЕЗДА'}</small></div></div><div class="record-time"><span>ВРЕМЯ ЗАЕЗДА</span><b>${time(record.bestTime)}</b></div><div class="record-time"><span>ЛУЧШИЙ ДРИФТ</span><b>${number(record.bestDrift)}</b></div><button class="button button-outline" data-race-track="${track.id}"${track.raceClosed?' disabled':''}>${track.raceClosed?'ВРЕМЕННО ЗАКРЫТА':'НА СТАРТ '+icon('arrow')}</button></div>`;
    }).join('') + `<div class="records-next">${completed.length} из ${tracks.length} маршрутов в архиве. <button class="text-button" data-nav="home">ВЫБРАТЬ СЛЕДУЮЩИЙ МАРШРУТ ${icon('arrow')}</button></div>` : `<div class="records-empty"><strong>Здесь появится твой первый рекорд.</strong><p>Выбери маршрут и заверши заезд — время, результат и машина сохранятся здесь.</p><button class="button button-lime" data-nav="home">ВЫБРАТЬ МАРШРУТ ${icon('arrow')}</button></div>`;
  }
  function updateReady() {
    $('#ready-car-name').textContent = cars.find(car=>car.id===save.selectedCar).name;
    for (const el of $$('[data-wallet]')) el.textContent = number(save.credits);
  }
  function refreshMenus() { renderTracks(); renderGarage(); renderRecords(); renderPromos(); garageUI.renderShop(); updateReady(); mpSyncProfile(); mpRenderCar(); }
  function refreshDemo() {
    demo = new Engine({ trackId: save.selectedTrack, carId: save.selectedCar, paint: save.paints[save.selectedCar], upgrades: save.upgrades[save.selectedCar], engineId: save.selectedEngines[save.selectedCar], cards: save.equippedCards[save.selectedCar], seed: 19, weather:$('#race-weather').value });
    // Move the live preview onto the course before revealing the camera.
    for (let index = 0; index < 390; index++) demo.update(1 / 60, demo.getAutopilotInput());
    const index = tracks.findIndex(track=>track.id===save.selectedTrack);
    $('#preview-district').textContent = `${String(index + 1).padStart(2,'0')} / ${labels[save.selectedTrack].district}`;
    $('#preview-track-name').textContent = labels[save.selectedTrack].en;
    demoClock = 0;
    previewRenderer.render(demo, 0, { attract: true, reducedMotion: save.settings.reducedMotion });
  }
  function navigate(page) {
    if (!['home','garage','records','shop','promos','multiplayer'].includes(page)) return;
    currentPage = page;
    for (const view of $$('.page')) { view.hidden = view.id !== `view-${page}`; view.classList.toggle('active',!view.hidden); }
    for (const button of $$('.rail-button[data-nav]')) { const active = button.dataset.nav === page; button.classList.toggle('active',active); if (active) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current'); }
    if (page === 'garage') renderGarage();
    if (page === 'records') renderRecords();
    if (page === 'shop') garageUI.renderShop();
    if (page === 'promos') renderPromos();
    if (page === 'multiplayer') mpOnOpenPage();
    if (!racing) mpSyncPresence();
    window.scrollTo({top:0,behavior:'instant'});
    if (page === 'home') requestAnimationFrame(()=>previewRenderer.resize());
    if (page === 'multiplayer') requestAnimationFrame(() => { mpRenderFree(); mpRenderStatus(); });
    syncWinter();
  }

  function markNewsSeen() {
    seenVersion = APP_VERSION;
    try { localStorage.setItem(NEWS_SEEN_KEY, APP_VERSION); } catch (_) {}
  }
  function fillNewsModal() {
    $('#news-eyebrow').textContent = `ОБНОВЛЕНИЕ · ${APP_VERSION}`;
    const list = $('#news-list');
    if (!list) return;
    list.replaceChildren(...RELEASE_NOTES.map((item, index) => {
      const row = document.createElement('li');
      const number = document.createElement('span');
      number.textContent = String(index + 1).padStart(2, '0');
      const body = document.createElement('div');
      const title = document.createElement('b');
      title.textContent = item.title;
      const text = document.createElement('p');
      text.textContent = item.text;
      body.append(title, text);
      row.append(number, body);
      return row;
    }));
  }
  function showStartupNotice() {
    if (!storageAvailable) return;
    if (firstRun && !seenVersion) {
      markNewsSeen();
      openModal('welcome');
      return;
    }
    if (seenVersion === APP_VERSION) return;
    fillNewsModal();
    markNewsSeen();
    openModal('news');
  }
  function openModal(name) {
    if (!currentModal) focusBeforeModal = document.activeElement;
    currentModal = name;
    for (const modal of $$('.modal')) modal.hidden = modal.id !== `modal-${name}`;
    $('#modal-backdrop').hidden = false;
    $('#menu-shell').inert = true;
    $('#race-screen').inert = true;
    document.body.style.overflow = 'hidden';
    const modal = $(`#modal-${name}`);
    const first = $('button:not(:disabled),input,select',modal);
    if (first) first.focus({preventScroll:true});
    syncWinter();
  }
  function closeModal(restoreFocus = true) {
    const closingOnlineMap = currentModal === 'mpmap';
    clearInterval(matchupTimer);
    matchup = null;
    delete $('#modal-photo').dataset.theme;
    if(audiPhotoOpen){audiPhotoOpen=false;$('#audi-photo-controls').hidden=true;focusBeforeModal=$('#audi-showcase [data-audi-photo]');}
    const photo = vwPhotoState;
    if (photo) {
      vwPhotoState = null;
      $('#vw-photo-controls').hidden = true;
      if (photo.changed) {
        garageUI.vwView = photo.view;
        garageUI.vwPreviewPaint = photo.paint;
        garageUI.refreshVWShop();
        focusBeforeModal = $$('#vw-showcase [data-vw-photo]')[photo.origin];
      }
    }
    if (currentModal === 'loot') garageUI.cancelReveal();
    currentModal = null;
    $('#modal-backdrop').hidden = true;
    $('#menu-shell').inert = false;
    $('#race-screen').inert = false;
    for (const modal of $$('.modal')) modal.hidden = true;
    document.body.style.overflow = racing ? 'hidden' : '';
    pendingImport = null;
    if (restoreFocus && focusBeforeModal && document.contains(focusBeforeModal) && !focusBeforeModal.closest('[hidden]')) focusBeforeModal.focus({preventScroll:true});
    focusBeforeModal = null;
    if (closingOnlineMap && racing && isOnlineMode()) { paused = false; accumulator = 0; clearControls(); }
    syncWinter();
  }
  function renderAdmin(message = '') {
    $('#admin-status').textContent = `${message ? message + ' · ' : ''}₡ ${number(save.credits)} · Машины ${save.owned.length}/${cars.length} · Кейсы ${number(save.inventory.cases.street)}`;
    $('[data-admin="repair"]').disabled = !racing || race?.state === 'finished';
  }
  function closeAdmin() {
    if (adminPreviousModal) openModal(adminPreviousModal); else closeModal();
    if (adminResumeRace) { paused = false; accumulator = 0; clearControls(); unlockAudio(); }
    adminResumeRace = false; adminPreviousModal = null;
  }
  function toggleAdmin() {
    if (currentModal === 'admin') { closeAdmin(); return; }
    adminPreviousModal = currentModal;
    adminResumeRace = racing && !paused && race?.state !== 'finished';
    if (adminResumeRace) { paused = true; clearControls(); audio.update(null,0); }
    renderAdmin(); openModal('admin');
  }
  function applyAdmin(action) {
    let message = '';
    if (action === 'credits' || action === 'cases') {
      const maximum = action === 'credits' ? 1e9 : 99999;
      const input = $(`#admin-${action}`), amount = Math.floor(Number(input.value));
      if (!Number.isFinite(amount) || amount < 1 || amount > maximum) {
        renderAdmin('Введи целое число от 1 до ' + number(maximum)); input.focus(); return;
      }
      if (action === 'credits') save.credits = Math.min(1e9,save.credits+amount);
      else save.inventory.cases.street = Math.min(99999,save.inventory.cases.street+amount);
      message = action === 'credits' ? 'Кредиты начислены' : 'Кейсы добавлены';
    } else if (action === 'cars') { save.owned = cars.map(car=>car.id); message = 'Все машины открыты'; }
    else if (action === 'engines') {
      for (const car of cars) save.ownedEngines[car.id] = car.tuningLocked ? [car.stockEngineId] : engines.filter(engine=>NDCatalog.canUseEngine(car.id,engine.id)).map(engine=>engine.id);
      message = 'Все моторы открыты';
    } else if (['blue','yellow','red'].includes(action)) {
      for (const card of NDCards.cards.filter(card=>card.rarity===action)) save.inventory.cards[card.id] = Math.min(99999,(save.inventory.cards[card.id]||0)+10);
      message = 'Добавлено по 10 карточек выбранной редкости';
    } else if (action === 'repair' && racing && race?.state !== 'finished') {
      race.player.integrity = 1; race.player.nitro = 1; updateHUD(); message = 'Машина восстановлена';
    } else return;
    persist(); refreshMenus(); renderAdmin(message); audio.play('buy');
  }
  function clearControls() {
    keys.clear(); touch.clear();
    for (const el of $$('[data-control]')) el.classList.remove('held');
  }
  function getInput() {
    const held = (...codes) => codes.some(code=>keys.has(code));
    return {
      throttle: held('KeyW','ArrowUp') || touch.has('throttle'), brake: held('KeyS','ArrowDown') || touch.has('brake'),
      left: held('KeyA','ArrowLeft') || touch.has('left'), right: held('KeyD','ArrowRight') || touch.has('right'),
      drift: held('Space') || touch.has('drift'), boost: held('ShiftLeft','ShiftRight') || touch.has('boost')
    };
  }
  function selectedBuild() {
    const carId = save.selectedCar;
    return { carId, paint:save.paints[carId], upgrades:save.upgrades[carId], engineId:save.selectedEngines[carId], cards:save.equippedCards[carId] };
  }

  function readGhost(trackId, weather) {
    try {
      const ghost = JSON.parse(localStorage.getItem(ghostKey(trackId, weather)));
      if (!ghost || !cars.some(car => car.id === ghost.carId) || !Number.isFinite(ghost.time) || ghost.time <= 0 || ghost.time > 600) return null;
      const { frames } = ghost, { minX, maxX, minY, maxY } = trackCache[trackId].bounds;
      if (!Array.isArray(frames) || frames.length < 2 || frames.length > 4800) return null;
      if (!frames.every((frame, index) => Array.isArray(frame) && frame.length === 4 && frame.every(Number.isSafeInteger)
        && (index === 0 ? frame[0] === 0 : frame[0] > frames[index-1][0])
        && frame[1] >= minX*10 && frame[1] <= maxX*10 && frame[2] >= minY*10 && frame[2] <= maxY*10 && Math.abs(frame[3]) <= 3142)) return null;
      if (frames.at(-1)[0] !== Math.round(ghost.time * 1000)) return null;
      return ghost;
    } catch (_) { return null; }
  }

  function showMatchCard(target, label, name, sprite, details) {
    target.innerHTML = '<span class="eyebrow"></span><img alt=""><div class="matchup-empty" aria-hidden="true">◌</div><strong></strong><small></small>';
    $('.eyebrow',target).textContent = label;
    $('strong',target).textContent = name;
    $('small',target).textContent = details;
    const image = $('img',target);
    image.hidden = !sprite;
    $('.matchup-empty',target).hidden = !!sprite;
    if (sprite) image.src = sprite;
  }

  function selectRaceMode(mode) {
    if (!Object.hasOwn(raceModes,mode)) return;
    selectedRaceMode = mode;
    for (const button of $$('[data-select-mode]')) button.setAttribute('aria-pressed',String(button.dataset.selectMode===mode));
    $('#duel-role-field').hidden = mode!=='duel';
    $('#race-weather').disabled = mode==='random';
    $('#race-setup-note').textContent = {
      race:'Погода применяется к выбранной трассе.',
      'time-attack':'Свободный заезд. Призрак сохраняется отдельно для каждой трассы и погоды.',
      duel:'Дуэль на горной трассе. Выбери погоду и свою роль.',
      random:'Свободный заезд на штатной машине из каталога. Все три условия выбираются случайно.'
    }[mode];
  }

  function launchRace(trackId = save.selectedTrack) {
    if (selectedRaceMode==='race') startRace(trackId);
    else prepareMode(selectedRaceMode,trackId);
  }

  function prepareMode(mode, trackId = save.selectedTrack) {
    if (startingRace || !Object.hasOwn(raceModes,mode)) return;
    const selected = trackCache[trackId];
    const mountain = selected.family !== 'wangan';
    const useAkina = mode === 'duel' && !mountain;
    const track = mode === 'random' ? randomItem(tracks.filter(item => !item.raceClosed))
      : useAkina ? trackCache.akina : selected;
    const weather = mode === 'random' ? randomItem(Object.keys(weatherNames)) : $('#race-weather').value;
    const build = mode === 'random' ? { carId:randomItem(cars).id } : selectedBuild();
    const next = new Engine({ ...build, trackId:track.id, weather, mode, duelRole:$('#duel-role').value,
      ghost:mode === 'time-attack' ? readGhost(track.id, weather) : null, seed:Math.floor(Math.random() * 1e7) + 1 });
    clearInterval(matchupTimer);
    matchup = next;
    const right = $('#matchup-rival'), start = $('#matchup-start'), status = $('#matchup-status');
    const spec = `${Math.round(next.build.powerHp)} PS · ${Math.round(next.build.weightKg)} кг · ${Math.round(next.build.hpPerTonne)} PS/т`;
    const rival = next.rivals[0], ghost = next.bestGhost;
    const duelRule = next.duelRole === 'lead' ? 'Увеличь стартовый отрыв 1,5 с.' : 'Сократи стартовый отрыв 1,5 с или обгони.';
    $('#matchup-route').textContent = `${raceModes[mode]} · ${track.name} · ${weatherNames[weather]}`;
    showMatchCard($('#matchup-player'), 'ТЫ', next.car.name, next.player.sprite, spec);
    start.disabled = true;
    const reveal = () => {
      right.classList.remove('rolling');
      if (rival) {
        showMatchCard(right, next.rivals.length>1 ? 'СОПЕРНИКИ / 3' : 'СОПЕРНИК',
          cars.find(car => car.id === rival.carId).name, rival.sprite, spec);
        for (const other of next.rivals.slice(1)) {
          const entry = document.createElement('div'), image = document.createElement('img'), name = document.createElement('small');
          entry.className = 'matchup-support';
          image.src = other.sprite;
          image.alt = '';
          name.textContent = cars.find(car => car.id === other.carId).name;
          entry.append(image,name);
          right.append(entry);
        }
        status.textContent = next.duelRole ? 'Сборки уравнены. ' + duelRule : 'Гонка на четырёх машинах. Сборки соперников уравнены с твоей.';
      } else if (ghost) {
        showMatchCard(right, 'ЛИЧНЫЙ ПРИЗРАК', cars.find(car => car.id === ghost.carId).name, next.ghost.sprite, time(ghost.time));
        status.textContent = 'Призрак лучшего времени для этой трассы и погоды.';
      } else {
        showMatchCard(right, 'ЛИЧНЫЙ ПРИЗРАК', 'Первая попытка', null, 'Призрак появится после первого завершённого заезда.');
        status.textContent = 'Соло · запиши свою первую траекторию.';
      }
      start.disabled = false;
    };
    if (rival && !save.settings.reducedMotion) {
      right.classList.add('rolling');
      const pool = cars.filter(car => car.id !== next.car.id);
      let step = Math.floor(Math.random() * pool.length), ticks = 0;
      const roll = () => {
        const car = pool[step++ % pool.length];
        showMatchCard(right, 'ПОДБОР СОПЕРНИКА', car.name, car.raceSprite || car.sprite, 'Поиск близкой машины…');
      };
      status.textContent = 'Подбираем соперника…';
      roll();
      matchupTimer = setInterval(() => {
        if (++ticks < 12) roll();
        else { clearInterval(matchupTimer); reveal(); }
      }, 165);
    } else reveal();
    openModal('matchup');
  }

  async function startRace(trackId = save.selectedTrack, trial = null, prepared = null) {
    if (startingRace) return;
    if (tracks.find(track => track.id === trackId)?.raceClosed) {
      toast('Трасса временно закрыта для гонок.', true);
      return;
    }
    const previousTrial = trial && racing ? race : null;
    const previousRace = race, expectedModal = currentModal;
    stopRev();
    startingRace = true;
    unlockAudio();
    let nextRace;
    try {
      const build = trial ? {...trial,mode:'vw-trial'} : selectedBuild();
      nextRace = prepared || new Engine({ ...build, trackId, weather:trial?'dry':$('#race-weather').value, seed: Math.floor(Math.random() * 1e7) + 1 });
      const vehicles = [nextRace.player,...nextRace.rivals,...(nextRace.traffic||[])];
      const sprites = await NDRenderer.preloadSprites(vehicles);
      if (sprites.length !== vehicles.length || sprites.some(sprite => sprite.status !== 'ready')) {
        toast('Не загрузились 2D-машины. Проверь папку assets/cars и обнови страницу.',true);
        return;
      }
    } finally { startingRace = false; }
    if (trial && (previousTrial ? race!==previousTrial :
      currentModal || currentPage!=='shop' || garageUI.shopTab!=='vw' || garageUI.vwModel!==trial.carId)) return;
    if (prepared && (currentModal!==expectedModal || race!==previousRace || expectedModal==='matchup' && matchup!==prepared)) return;
    closeModal(false);
    if (nextRace.mode==='race') {
      save.selectedTrack = trackId;
      persist();
    }
    const sessionLabel = trial ? 'ПРОБНЫЙ ЗАЕЗД / VOLKSWAGEN' : raceModes[nextRace.mode]
      ? `${raceModes[nextRace.mode]} / ${weatherNames[nextRace.weather]}` : 'ЗАЕЗД / YORULINE';
    beginRaceScreen(nextRace, { trackId, sessionLabel, exitLabel: trial ? 'ВЕРНУТЬСЯ В САЛОН' : 'ВЕРНУТЬСЯ В МЕНЮ' });
  }
  function beginRaceScreen(nextRace, { trackId = nextRace.track.id, sessionLabel = 'ЗАЕЗД / YORULINE', exitLabel = 'ВЕРНУТЬСЯ В МЕНЮ', online = false } = {}) {
    race = nextRace;
    improvedGhost = false;
    racing = true; paused = false; awarded = false; accumulator = 0; hudClock = 1; lastCountdown = ''; countdownEndAt = 0;
    clearControls();
    $('#menu-shell').hidden = true;
    $('#race-screen').hidden = false;
    document.body.style.overflow = 'hidden';
    $('#race-track-label').textContent = labels[trackId]?.district || labels[nextRace.track.id]?.district || nextRace.track.name.toUpperCase();
    $('#race-session-label').textContent = sessionLabel;
    const showPosition = online ? nextRace.mode === 'multiplayer' : nextRace.rivals.length > 0 && !nextRace.duelRole;
    $('.race-position').hidden = !showPosition;
    $('#exit-race span').textContent = exitLabel;
    $('#pause-race').hidden = online;
    $('#online-exit-race').hidden = !online;
    $('#free-map-button').hidden = !online;
    $('#race-map-hint').hidden = !online;
    $('#countdown').hidden = nextRace.mode === 'free';
    $('#lap-notice').classList.remove('show');
    raceRenderer.resize();
    raceRenderer.render(race, 0, { reducedMotion: save.settings.reducedMotion });
    updateHUD();
    audio.play('start');
    if (!online) $('#pause-race').focus({preventScroll:true});
    syncWinter();
  }
  function pauseRace() {
    if (!racing || paused || race.state === 'finished') return;
    if (race.mode === 'free') { openOnlineMap(); return; }
    if (race.mode === 'multiplayer') { toast('Онлайн-заезд нельзя поставить на паузу. Для выхода используй крестик.'); return; }
    paused = true; clearControls(); audio.update(null, 0);
    openModal('pause');
  }
  function resumeRace() {
    if (!racing) return;
    closeModal(false); paused = false; accumulator = 0; clearControls(); unlockAudio();
    $('#pause-race').focus({preventScroll:true});
  }
  function exitRace() {
    const previous = race;
    const trial = previous?.mode==='vw-trial';
    const online = !!previous && (previous.mode === 'multiplayer' || previous.mode === 'free');
    if (online) mpLeaveOnlineRace(previous);
    closeModal(false); racing = false; paused = false; race = null; clearControls();
    $('#race-screen').hidden = true;
    $('#menu-shell').hidden = false;
    document.body.style.overflow = '';
    audio.update(null, .05);
    if (trial) {
      navigate('shop');
      const button = $('#vw-showcase [data-vw-trial]');
      button.scrollIntoView({block:'center',behavior:'instant'});
      button.focus({preventScroll:true});
      return;
    }
    if (online) {
      refreshMenus(); navigate('multiplayer'); mpSetTab(previous.mode === 'free' ? 'free' : 'race');
      if (previous.mode === 'free') $('#mp-free-start').focus({preventScroll:true}); else $('#mp-queue').focus({preventScroll:true});
      return;
    }
    refreshMenus(); navigate('home'); refreshDemo();
    $('#start-race').focus({preventScroll:true});
  }
  const hud = Object.fromEntries(['position','time','lap','progress','speed','nitro','integrity','best','combo','drift'].map(key=>[key,$(`#hud-${key}`)]));
  function updateHUD() {
    if (!race) return;
    const data = race.getHUD();
    const trial = race.mode==='vw-trial';
    const free = race.mode==='free', onlineRace = race.mode==='multiplayer';
    const weatherRun = race.weather!=='dry' || race.mode==='random';
    hud.position.textContent = String(data.position).padStart(2,'0');
    $('#hud-position-total').textContent = '/ ' + String(data.totalRacers).padStart(2,'0');
    hud.time.textContent = data.time > 0 ? time(race.playerFinish ?? data.time) : '00:00.000';
    $('#hud-format').textContent = trial ? 'ОСТАЛОСЬ' : 'МАРШРУТ';
    hud.lap.textContent = trial ? Math.max(0,Math.ceil(vwTrialDuration-data.time)) : Math.min(100,Math.round(data.progress*100));
    $('#hud-lap-total').textContent = trial ? ' с' : '%';
    $('#hud-best-label').textContent = trial ? 'РЕЖИМ' : free ? 'НА МАРШРУТЕ' : onlineRace ? 'ЛУЧШЕЕ ВРЕМЯ' : race.duelRole ? 'ДУЭЛЬ' : race.mode==='time-attack' ? 'ВРЕМЯ ПРИЗРАКА'
      : weatherRun ? 'СЦЕПЛЕНИЕ' : 'ЛИЧНЫЙ РЕКОРД';
    hud.progress.style.width = `${clamp(trial?data.time/vwTrialDuration:data.progress,0,1)*100}%`;
    hud.speed.textContent = String(Math.max(0,Math.round(data.speed))).padStart(3,'0');
    hud.nitro.style.width = `${clamp(data.nitro,0,1)*100}%`;
    hud.integrity.style.width = `${clamp(data.integrity,0,1)*100}%`;
    hud.best.textContent = trial ? 'ПРОБА' : free ? mpFormatCount(1 + (race.remotes?.length || 0)) : onlineRace ? time(data.bestLap) : race.duelRole ? race.playerFinish!==null ? 'ЖДЁМ СОПЕРНИКА' : race.duelRole==='lead' ? 'ВЕДУЩИЙ' : 'ПРЕСЛЕДОВАТЕЛЬ'
      : weatherRun ? Math.round(race.surfaceGrip * 100) + '%'
      : time(race.mode==='time-attack' ? race.bestGhost?.time : save.records[race.track.id]?.bestTime);
    hud.combo.textContent = `×${Number(data.combo || 1).toFixed(1)}`;
    hud.drift.textContent = number(data.driftScore);
    $('#drift-feedback').classList.toggle('active',race.player.drifting);
    NDRenderer.drawMiniMap($('#minimap-canvas'),race.track,race.player,[...race.rivals,...(race.remotes || [])]);
    const countdown = $('#countdown');
    if (free) {
      countdown.hidden = true;
    } else if (data.state === 'countdown') {
      const value = String(Math.max(1,Math.ceil(data.countdown)));
      countdown.hidden = false;
      if (lastCountdown !== value) {
        $('b',countdown).textContent = value; $('span',countdown).textContent = 'ГОТОВ К СТАРТУ?';
        countdown.classList.remove('bump'); void countdown.offsetWidth; countdown.classList.add('bump');
        audio.play('countdown'); lastCountdown = value;
      }
    } else if (data.state === 'running' && data.time < race.launchDelay) {
      countdown.hidden = false;
      $('b',countdown).textContent = (race.launchDelay - data.time).toFixed(1);
      $('span',countdown).textContent = 'СТАРТ ПРЕСЛЕДОВАТЕЛЯ';
    } else if (data.state === 'running' && !countdownEndAt) {
      $('b',countdown).textContent = 'GO'; $('span',countdown).textContent = 'ТВОЯ ЛИНИЯ';
      countdown.classList.remove('bump'); void countdown.offsetWidth; countdown.classList.add('bump');
      countdownEndAt = performance.now() + 850; audio.play('go');
    } else if (countdownEndAt && performance.now() >= countdownEndAt) countdown.hidden = true;
  }
  function finishRace() {
    if (race?.mode==='vw-trial') {
      exitRace();
      toast('Пробный заезд завершён.');
      return;
    }
    if (race?.mode === 'free') return;
    if (race?.mode === 'multiplayer') {
      if (!race.result) return;
      const ctx = mp.race;
      if (ctx?.results?.standings) { mpShowStandings(ctx.results.standings); return; }
      if (awarded) return;
      awarded = true; clearControls();
      if (!ctx) { mpShowStandings(mpLocalStandings(), { note: 'Нет данных онлайн-комнаты — показан локальный результат заезда.' }); return; }
      if (ctx.sentFinish) return;
      ctx.sentFinish = true;
      const payload = {
        time: Math.max(0, Number(race.result.time) || 0),
        bestLap: Math.max(0, Number(race.result.bestLap) || Number(race.result.time) || 0),
        driftScore: Math.max(0, Math.floor(Number(race.result.driftScore) || 0)),
        raceDistance: Math.max(0, Number(race._raceDistance) || (race.track.length * race.totalLaps))
      };
      const live = !!mp.client?.connected && !ctx.disconnected;
      if (!live || !mp.client.finish(payload)) {
        mpShowStandings(mpLocalStandings(), { note: live ? 'Не удалось отправить финиш на сервер — показан локальный результат.' : 'Связь с сервером потеряна — показан локальный результат заезда.' });
        return;
      }
      toast('Финиш! Ждём остальных игроков…');
      ctx.fallbackTimer = setTimeout(() => {
        ctx.fallbackTimer = 0;
        if (racing && race?.mode === 'multiplayer' && mp.race === ctx && !ctx.results) {
          mpShowStandings(mpLocalStandings(), { note: 'Сервер не прислал итоги вовремя — показан локальный расчёт.' });
        }
      }, 16000);
      return;
    }
    if (awarded || !race || !race.result) return;
    awarded = true; clearControls();
    const result = race.result, regular = race.mode==='race', old = save.records[race.track.id];
    const isRecord = regular ? !old || result.time < old.bestTime : race.mode==='time-attack' && improvedGhost;
    const credits = regular ? Math.max(0,Math.floor(finite(result.credits,1000,20000))) : 0;
    if (regular) {
      save.credits += credits; save.career.races++; save.career.wins += result.position === 1 ? 1 : 0;
      save.career.totalDrift += Math.floor(result.driftScore); save.career.totalCredits += credits;
      save.records[race.track.id] = {
        bestTime: isRecord ? result.time : old.bestTime, bestLap: Math.min(old?.bestLap || Infinity,result.bestLap || Infinity),
        bestPosition: Math.min(old?.bestPosition || 4,result.position), bestDrift: Math.max(old?.bestDrift || 0,result.driftScore),
        carId: isRecord ? race.car.id : old.carId, races: (old?.races || 0)+1
      };
      NDLoot.awardCase(save);
      NDShop.ensureStock(save);
      persist();
    }
    const duel = result.duel, solo = race.mode==='time-attack';
    const note = $('#result-mode-note');
    note.hidden = !duel;
    if (duel) {
      const goal = duel.role==='lead' ? 'Ведущий' : 'Преследователь';
      const margin = Math.abs(duel.margin) <= 1/120 ? 'Стартовый отрыв сохранился'
        : (duel.won ? 'Запас до цели ' : 'До цели не хватило ') + Math.abs(duel.margin).toFixed(2).replace('.',',') + ' с';
      note.textContent = `${goal} · ${margin}`;
    }
    $('#result-eyebrow').textContent = regular ? (result.position === 1 ? 'ПЕРВЫЙ НА ФИНИШЕ' : 'ФИНИШ ЗАЧТЁН. ВПЕРЕДИ НОВЫЙ СТАРТ.')
      : `${raceModes[race.mode]} / ${weatherNames[race.weather]}`;
    $('#result-medal').textContent = solo ? '⏱' : duel ? duel.won ? '✓' : '—' : String(result.position).padStart(2,'0');
    $('#result-time').textContent = time(result.time);
    $('#new-record').hidden = !isRecord;
    $('#result-position-label').textContent = duel || solo ? 'ИТОГ' : 'ПОЗИЦИЯ';
    $('#result-position').textContent = duel ? duel.won ? 'Победа' : Math.abs(duel.margin)<=1/120 ? 'Ничья' : 'Поражение'
      : solo ? 'Соло' : `${result.position} / ${race.rivals.length+1}`;
    $('#result-lap-label').textContent = solo ? 'ЛИЧНЫЙ ПРИЗРАК' : 'МОЩНОСТЬ / МАССА';
    $('#result-lap').textContent = solo ? time(race.bestGhost?.time) : `${Math.round(race.build.hpPerTonne)} л.с./т`;
    $('#result-drift').textContent = number(result.driftScore);
    $('#result-credits').textContent = regular ? `+ ₡ ${number(credits)}` : '—';
    $('.result-case').hidden = !regular;
    $('#race-again-label').textContent = race.mode==='random' ? 'НОВЫЙ ЖРЕБИЙ' : 'ЕЩЁ ЗАЕЗД';
    $('#result-laps').classList.remove('mp-standings');
    $('#result-laps').innerHTML = result.lapTimes.map(lap=>`<span>СТАРТ → ФИНИШ<b>${time(lap)}</b></span>`).join('');
    $('#countdown').hidden = true;
    audio.play('finish'); openModal('results');
  }

  function vwPaint() {
    const id = garageUI.vwModel;
    return garageUI.vwPreviewPaint || save.paints[id] || NDCatalog.vwModels[id].paint;
  }
  function updateVWPhoto() {
    const { id, paint, view } = vwPhotoState;
    const photo = $('#photo-image'), label = NDVW.photoLabel(id,paint,view);
    photo.src = NDCatalog.vwPhoto(id,paint,view);
    photo.alt = label;
    $('#photo-title').textContent = label;
    $('#vw-photo-angle').textContent = `${view+1} / ${NDVW.views.length} · ${NDVW.views[view]}`;
    for (const button of $$('#vw-photo-controls [data-vw-photo-paint]')) {
      button.setAttribute('aria-pressed',String(button.dataset.vwPhotoPaint===paint));
    }
    $('#vw-photo-controls .vw-paint-caption').textContent = NDVW.paintCaption(paint);
  }
  function updateVWComparison() {
    const other = $('#vw-compare-model').value;
    $('#vw-compare-content').innerHTML = NDVW.compare(garageUI.vwModel,other,vwPaint(),garageUI.vwView);
  }
  function updateAudiPhoto(){
    const paint=garageUI.audiPreviewPaint||save.paints['ttrs-8j']||'LZ3M',view=garageUI.audiView;
    $('#photo-image').src=NDAudi.photo(paint,view);
    $('#photo-image').alt='Audi TT RS · '+NDCatalog.audiPaints[paint][0]+' · '+NDAudi.views[view];
    $('#photo-title').textContent=$('#photo-image').alt;
    $('#audi-photo-angle').textContent=`${view+1} / ${NDAudi.views.length} · ${NDAudi.views[view]}`;
    $('#audi-photo-palette').innerHTML=Object.entries(NDCatalog.audiPaints).map(([code,[label,hex]])=>`<button type="button" data-audi-paint="${code}" aria-label="${label}" aria-pressed="${paint===code}" title="${label}" style="--paint:${hex}"></button>`).join('');
  }

  function frame(timestamp) {
    const dt = frameTimestamp ? Math.min((timestamp-frameTimestamp)/1000,.05) : 1/60;
    frameTimestamp = timestamp;
    if (!document.hidden) {
      if (racing && race) {
        if (!paused && race.state !== 'finished') {
          accumulator = Math.min(accumulator+dt,.12);
          const input = getInput();
          while (accumulator >= 1/120) { race.update(1/120,input); accumulator -= 1/120; }
        }
        if (isOnlineMode()) {
          mpSmoothRemotes(dt);
          if (!paused && mp.client?.connected && race.state !== 'finished') mpSendState(false);
        }
        if (race.mode==='time-attack' && race.bestGhost && race.bestGhost!==race.options.ghost) {
          race.options.ghost = race.bestGhost;
          improvedGhost = true;
          try { localStorage.setItem(ghostKey(race.track.id,race.weather),JSON.stringify(race.bestGhost)); }
          catch (_) { toast('Призрак доступен в этой сессии. Сохранить его в браузере не удалось.',true); }
        }
        raceRenderer.render(race,paused || race.state === 'finished' ? 0 : dt,{reducedMotion:save.settings.reducedMotion});
        audio.update(paused || race.state === 'finished' ? null : race,dt);
        hudClock += dt;
        if (hudClock >= .07) { updateHUD(); hudClock = 0; }
        if (!awarded && (race.state === 'finished' || race.mode==='vw-trial' && race.time>=vwTrialDuration)) finishRace();
      } else {
        if (currentPage === 'home' && demo) {
          if (!save.settings.reducedMotion) demo.update(dt,demo.getAutopilotInput());
          if (demo.state === 'finished') refreshDemo();
          previewRenderer.render(demo,save.settings.reducedMotion ? 0 : dt,{attract:true,reducedMotion:save.settings.reducedMotion});
          demoClock += dt;
          if (demoClock > .2) { $('#preview-speed').textContent = String(Math.round(demo.getHUD().speed)); demoClock=0; }
        }
        audio.update(revEngine(dt),dt);
      }
    }
    requestAnimationFrame(frame);
  }

  document.addEventListener('click',event => {
    const button = event.target.closest('button,[data-nav]');
    if (!button || button.disabled) return;
    if (button.dataset.revEngine) {
      if (event.detail === 0) startRev(button, null, 0.9);
      return;
    }
    unlockAudio();
    if (!button.matches('[data-control]')) audio.play('click');
    if (button.dataset.mpTab) { mpSetTab(button.dataset.mpTab); return; }
    if (button.dataset.shopJump && currentPage === 'shop') {
      const target = document.getElementById(button.dataset.shopJump);
      if (target && $('#view-shop').contains(target)) {
        const panel=target.closest('[data-shop-panel]');if(panel)garageUI.setShopTab(panel.dataset.shopPanel);
        target.scrollIntoView({block:'start',behavior:'instant'});
        target.focus({preventScroll:true});
      }
      return;
    }
    if (button.dataset.nav) { event.preventDefault(); navigate(button.dataset.nav); }
    if(button.hasAttribute('data-roadster-wink')){
      const up=button.getAttribute('aria-pressed')!=='true';button.setAttribute('aria-pressed',String(up));
      button.setAttribute('aria-label',up?'Опустить фары Miata':'Поднять фары Miata');
      button.querySelector('[data-roadster-wink-label]').textContent=up?'ОПУСТИТЬ ФАРЫ':'ПОДНЯТЬ ФАРЫ';return;
    }
    if(button.dataset.carCard){
      const car=cars.find(item=>item.id===button.dataset.carCard);
      if(!car?.shopExclusive)return;
      const paint=button.closest('#audi-showcase')?garageUI.audiPreviewPaint:button.closest('#vw-showcase')?garageUI.vwPreviewPaint:null;
      $('#car-card-content').innerHTML=garageUI.rewardMarkup({type:'car',carId:car.id},true,paint);
      $('#modal-car-card').dataset.carRarity=car.pityOnly?'purple':'gold';
      openModal('car-card');return;
    }
    if(button.dataset.mercedesPhoto!==undefined){
      const index=Number(button.dataset.mercedesPhoto),photos=NDShop.mercedes.photos['w201-evo2'];
      if(!Number.isInteger(index)||!photos[index])return;
      $('#photo-image').src=encodeURI(photos[index]);$('#photo-image').alt='Mercedes-Benz 190 E Evolution II';$('#photo-title').textContent='MERCEDES 190 E / HOMOLOGATION 502';openModal('photo');return;
    }
    if(button.dataset.brothersPhoto){
      const key=button.dataset.brothersPhoto,offer=NDShop.brothers;
      if(key!=='cover'&&!offer.carIds.includes(key))return;
      $('#photo-image').src=encodeURI(key==='cover'?offer.assets.hero:offer.photos[key][0]);
      $('#photo-image').alt=key==='cover'?'Lexus IS200 и IS300':cars.find(car=>car.id===key).name;
      $('#photo-title').textContent=$('#photo-image').alt+' / USDM BROTHERS';openModal('photo');return;
    }
    if(button.dataset.legendPhoto){
      const [carId,photoIndex]=button.dataset.legendPhoto.split(':');
      const car=cars.find(item=>item.id===carId), photos=NDShop.legends.photos[carId];
      if(!car||!photos||!['0','1'].includes(photoIndex))return;
      $('#photo-image').src=encodeURI(photos[Number(photoIndex)]);
      $('#photo-image').alt=car.name;
      $('#photo-title').textContent=car.name+' / LEGENDS OF THE INTERNET';
      openModal('photo');return;
    }
    if(button.hasAttribute('data-vw-photo')){
      vwPhotoState = { id:garageUI.vwModel, paint:vwPaint(), view:Number(button.dataset.vwPhoto),
        origin:$$('#vw-showcase [data-vw-photo]').indexOf(button), changed:false };
      const controls = $('#vw-photo-controls');
      $('#vw-photo-palette').innerHTML = NDVW.paintChoices(vwPhotoState.paint,'modal');
      controls.hidden = false;
      updateVWPhoto();
      openModal('photo');return;
    }
    if(vwPhotoState && (button.dataset.vwPhotoStep || button.dataset.vwPhotoPaint)){
      if(button.dataset.vwPhotoStep){
        const count = NDVW.views.length;
        vwPhotoState.view = (vwPhotoState.view+Number(button.dataset.vwPhotoStep)+count)%count;
      }else vwPhotoState.paint = button.dataset.vwPhotoPaint;
      vwPhotoState.changed = true;
      updateVWPhoto();
      return;
    }
    if(button.hasAttribute('data-vw-compare')){
      $('#vw-compare-model').innerHTML = Object.entries(NDCatalog.vwModels)
        .filter(([id])=>id!==garageUI.vwModel)
        .map(([id,model])=>`<option value="${id}">${model.name} · ${model.generation}</option>`).join('');
      updateVWComparison();
      openModal('vw-compare');
      return;
    }
    if(button.dataset.vwTrial && button.dataset.vwTrial===garageUI.vwModel){
      startRace('akina',{carId:garageUI.vwModel,paint:vwPaint()});
      return;
    }
    if(button.dataset.audiEditorial){
      const key=button.dataset.audiEditorial;
      if(!['engine','motion','detail'].includes(key))return;
      $('#photo-image').src=`assets/audi/${key==='detail'?'detail-archive':key}.webp`;
      $('#modal-photo').dataset.theme='audi';
      $('#photo-image').alt=button.querySelector('img').alt;
      $('#photo-title').textContent=$('#photo-image').alt;
      openModal('photo');return;
    }
    if(button.dataset.audiPhoto){
      $('#modal-photo').dataset.theme='audi';
      audiPhotoOpen=true;$('#audi-photo-controls').hidden=false;updateAudiPhoto();
      openModal('photo');return;
    }
    if(button.hasAttribute('data-audi-view')||button.dataset.audiStep){
      const count=NDAudi.views.length;
      const view=button.hasAttribute('data-audi-view')?Number(button.dataset.audiView):(garageUI.audiView+Number(button.dataset.audiStep)+count)%count;
      if(!Number.isInteger(view)||view<0||view>=count)return;
      garageUI.audiView=view;garageUI.renderShop();
      if(audiPhotoOpen){updateAudiPhoto();button.focus({preventScroll:true});}
      else document.querySelector(`#audi-showcase [data-audi-view="${view}"]`)?.focus({preventScroll:true});
      return;
    }
    if(button.dataset.audiPaint){
      const paint=button.dataset.audiPaint,id='ttrs-8j';
      if(!NDCatalog.hasCarPaint(id,paint))return;
      garageUI.audiPreviewPaint=paint;
      if(save.owned.includes(id)){
        save.paints[id]=paint;persist();renderGarage();
        if(save.selectedCar===id)refreshDemo();
      }
      garageUI.renderShop();
      if(audiPhotoOpen)updateAudiPhoto();
      document.querySelector(`${audiPhotoOpen?'#audi-photo-controls':'#audi-showcase'} [data-audi-paint="${paint}"]`)?.focus({preventScroll:true});
      return;
    }
    if(button.dataset.applyPaint){
      const [id,paint]=button.dataset.applyPaint.split(':');
      const car=cars.find(item=>item.id===id);
      if(!car||!save.owned.includes(id)||!NDCatalog.hasCarPaint(id,paint))return;
      const origin=button.closest('#tlt-showcase')?'#tlt-showcase':button.closest('#vw-showcase')?'#vw-showcase':'#build-summary';
      save.paints[id]=paint;
      if(id==='ttrs-8j')garageUI.audiPreviewPaint=paint;
      persist();renderGarage();garageUI.renderShop();
      if(save.selectedCar===id)refreshDemo();
      const focusTarget=origin==='#tlt-showcase'?`[data-tlt-paint="${paint}"]`:origin==='#vw-showcase'?`[data-vw-paint="${paint}"]`:`[data-apply-paint="${id}:${paint}"]`;
      document.querySelector(`${origin} ${focusTarget}`)?.focus({preventScroll:true});
      toast(NDCatalog.getCarPaints(id)[paint][0]+' сохранён для '+car.name+'.');return;
    }
    if(button.dataset.bmwPhoto){
      const [id,index]=button.dataset.bmwPhoto.split(':');const photo=NDShop.bmw.photos[id]?.[Number(index)];if(!photo)return;
      $('#photo-image').src=photo;$('#photo-image').alt=cars.find(c=>c.id===id).name+' / '+(button.dataset.bmwCaption||'Фотогалерея');$('#photo-title').textContent=$('#photo-image').alt;openModal('photo');return;
    }
    if(button.dataset.italyPhoto){
      const [id,index]=button.dataset.italyPhoto.split(':');const photo=NDShop.italy.photos[id]?.[Number(index)];if(!photo)return;
      $('#photo-image').src=photo;$('#photo-image').alt=cars.find(c=>c.id===id).name;$('#photo-title').textContent=$('#photo-image').alt;openModal('photo');return;
    }
    if(button.dataset.photo){
      const [caseId,asset]=button.dataset.photo.split(':');
      const offer=NDShop.specialCases[caseId];
      if(!offer||!['hero','purchase','profile'].includes(asset))return;
      $('#photo-image').src=encodeURI(offer.assets[asset]);
      $('#photo-image').alt=(cars.find(car=>car.id===offer.carId)?.name||offer.label)+' / '+offer.label;
      $('#photo-title').textContent=$('#photo-image').alt;
      openModal('photo');return;
    }
    if (button.dataset.track) { save.selectedTrack=button.dataset.track; persist(); renderTracks(); refreshDemo(); }
    if (button.dataset.car) {
      const car=cars.find(item=>item.id===button.dataset.car);
      if (!car) return;
      if (!save.owned.includes(car.id)) {
        if(car.pityOnly){garageUI.shopTab='pity';navigate('shop');$('#pity-showcase').scrollIntoView({block:'start',behavior:'smooth'});toast('Эта Toyota доступна только на гаранте специальных кейсов.');return;}
        if(car.showcaseId==='tlt-showcase'){garageUI.selectTlt(car.id);garageUI.shopTab='tlt';navigate('shop');$('#tlt-showcase').scrollIntoView({block:'start'});return;}
        if (car.shopExclusive) { if(car.paint){garageUI.vwModel=car.id;garageUI.vwView=0;garageUI.vwPreviewPaint=null;} garageUI.shopTab=car.paint?'vw':car.showcaseId==='bmw-showcase'?'bmw':car.showcaseId==='mustang-showcase'?'mustang':car.showcaseId==='italy-showcase'?'italy':car.showcaseId==='blackbird-showcase'?'blackbird':car.showcaseId==='mercedes-showcase'?'mercedes':car.showcaseId==='roadster-showcase'?'roadster':car.showcaseId==='brothers-showcase'?'brothers':car.showcaseId==='legends-showcase'?'legends':car.showcaseId==='takumi-showcase'?'akina':'shadow';navigate('shop'); $('#'+car.showcaseId).scrollIntoView({block:'start',behavior:'smooth'}); toast(car.name+' продаётся в магазине.'); return; }
        if (save.credits < car.price) { audio.play('error'); toast(`До ${car.name} ещё ₡ ${number(car.price-save.credits)}. Заработай их в заезде.`,true); return; }
        save.credits-=car.price; save.owned.push(car.id); audio.play('buy'); toast(`${car.name} теперь в твоём гараже.`);
      } else toast(`${car.name} на линии старта.`);
      save.selectedCar=car.id; persist(); renderGarage(); updateReady(); refreshDemo();
    }
    if (button.dataset.engine) {
      const engine = engines.find(item => item.id === button.dataset.engine), carId = save.selectedCar;
      if (!engine) return;
      if (cars.find(car=>car.id===carId).tuningLocked || cars.find(car=>car.id===carId).swapLocked) { toast('На этой машине замена мотора отключена.',true); return; }
      if(!NDCatalog.canUseEngine(carId,engine.id)){toast('Этот мотор недоступен для свапа.',true);return;}
      const price = getSwapPrice(carId,engine.id), owned = save.ownedEngines[carId].includes(engine.id);
      if (!owned && save.credits < price) { audio.play('error'); toast('Не хватает ₡ ' + number(price-save.credits) + ' на этот свап.',true); return; }
      if (!owned) { save.credits -= price; save.ownedEngines[carId].push(engine.id); audio.play('buy'); }
      save.selectedEngines[carId] = engine.id; persist(); renderGarage(); updateReady(); refreshDemo();
      toast(engine.name + ' установлен. Мощность и масса сборки обновлены.');
    }
    if (button.dataset.action === 'map') {
      const track = tracks.find(item => item.id === save.selectedTrack);
      if (track?.sourceImage) { $('#map-title').textContent = track.name; $('#map-reference').src = track.sourceImage; $('#map-reference').alt = 'Схема трассы ' + track.name; openModal('map'); }
    }
    if (button.dataset.action === 'inventory') {
      if (racing) exitRace(); else if (currentModal) closeModal(false);
      garageUI.tab='inventory'; navigate('garage'); renderGarage();
    }
    if (button.dataset.action === 'buy-case') {
      const caseId=button.dataset.case||'street';
      const purchase=NDShop.purchaseCase(save,caseId);
      if(!purchase.ok){audio.play('error');toast(purchase.message,true);return;}
      persist();renderGarage();garageUI.renderShop();audio.play('buy');toast((NDShop.specialCases[caseId]?.label||'Touge Tuned')+' — кейс добавлен в инвентарь.');
    }
    if(button.dataset.exclusiveCar){
      const id=button.dataset.exclusiveCar;
      if(save.owned.includes(id)){
        const openEngines=button.hasAttribute('data-tlt-engines');
        garageUI.tab=openEngines?'engines':'cars';
        if(openEngines){
          garageUI.engineCompatibility=$('#engine-compatibility').value='compatible';
          garageUI.engineType=$('#engine-type').value='all';
        }
        save.selectedCar=id;persist();refreshMenus();refreshDemo();navigate('garage');
        if(openEngines)$('#garage-pane-engines').scrollIntoView({block:'start'});
        else toast(cars.find(car=>car.id===id).name+' на линии старта.');
      }else{
        if(NDCatalog.vazModels[id]&&(garageUI.tltModel!==id||garageUI.tltChecks.size!==NDTlt.checks.length))return;
        const purchase=NDShop.purchaseExclusiveCar(save,id);
        if(!purchase.ok){toast(purchase.message,true);return;}
        if(NDCatalog.vazModels[id] && NDCatalog.hasCarPaint(id,garageUI.tltPaint))save.paints[id]=garageUI.tltPaint;
        if(NDCatalog.vwModels[id] && garageUI.vwPreviewPaint)save.paints[id]=garageUI.vwPreviewPaint;
        if(id==='ttrs-8j' && garageUI.audiPreviewPaint)save.paints[id]=garageUI.audiPreviewPaint;
        persist();refreshMenus();audio.play('buy');toast(cars.find(car=>car.id===id).name+' добавлена в гараж.');
      }
      return;
    }
    if (button.dataset.action === 'buy-s2000') {
      const purchase=NDShop.purchaseS2000(save);
      if(!purchase.ok){audio.play('error');toast(purchase.message,true);return;}
      persist();refreshMenus();audio.play('buy');toast('Honda S2000 добавлена в гараж. Заводская сборка готова к старту.');return;
    }
    if (button.dataset.action === 'select-s2000' && save.owned.includes('s2000')) {
      save.selectedCar='s2000';persist();refreshMenus();refreshDemo();garageUI.tab='cars';navigate('garage');toast('Honda S2000 на линии старта.');
    }
    if (button.dataset.buyCard) {
      const purchase=NDShop.purchaseCard(save,button.dataset.buyCard);
      if(!purchase.ok){audio.play('error');toast(purchase.message,true);garageUI.renderShop();return;}
      persist();renderGarage();garageUI.renderShop();audio.play('buy');toast(purchase.card.name+' — в инвентаре.');
    }
    if (button.dataset.action === 'open-case'||button.dataset.action==='open-ten-cases') {
      const caseId=button.dataset.case||'street';
      const bulk=button.dataset.action==='open-ten-cases';
      const drop=bulk?NDLoot.openCases(save,Math.random,caseId):NDLoot.openCase(save,Math.random,caseId);
      if(!drop.ok){toast(drop.message,true);return;}
      persist();renderGarage();garageUI.renderShop();garageUI.renderReveal(drop.rewards||drop.cards,'case',caseId,bulk?10:1,drop.caseRewards);audio.play('buy');openModal('loot');
    }
    if (button.dataset.equipCard) {
      const result=NDLoot.equipCard(save,save.selectedCar,button.dataset.equipCard);
      if(!result.ok){toast(result.message,true);return;}
      persist();renderGarage();updateReady();refreshDemo();audio.play('buy');toast(result.card.name+' установлен.');
    }
    if (button.dataset.unequipSlot) {
      const result=NDLoot.unequipCard(save,save.selectedCar,button.dataset.unequipSlot);
      if(!result.ok){toast(result.message,true);return;}
      persist();renderGarage();updateReady();refreshDemo();toast('Карточка возвращена в инвентарь.');
    }
    if (button.dataset.craft) {
      const result=NDLoot.craftCards(save,button.dataset.craft);
      if(!result.ok){toast(result.message,true);return;}
      persist();renderGarage();garageUI.renderReveal(result.cards,'craft');audio.play('buy');openModal('loot');
    }
    if (button.dataset.raceTrack) startRace(button.dataset.raceTrack);
    if (button.dataset.selectMode) selectRaceMode(button.dataset.selectMode);
    if (button.dataset.action === 'race') launchRace();
    if (button.dataset.action === 'help') openModal('help');
    if (button.dataset.action === 'news') { fillNewsModal(); openModal('news'); }
    if (button.dataset.action === 'settings') openModal('settings');
    if (button.dataset.action === 'close-modal') { if (currentModal === 'admin') closeAdmin(); else closeModal(); }
    if (button.dataset.admin && currentModal === 'admin') applyAdmin(button.dataset.admin);
    if (button.dataset.action === 'sound') { save.settings.sound=!save.settings.sound; applySettings(); persist(); toast(save.settings.sound ? 'Звук включён.' : 'Звук выключен.'); }
  });
  $('.wordmark').addEventListener('click',event=>{event.preventDefault();navigate('home');});
  $('#start-race').addEventListener('click',()=>launchRace());
  $('#race-weather').addEventListener('change',refreshDemo);
  $('#matchup-start').addEventListener('click',async event=>{
    if (!matchup || startingRace) return;
    const button = event.currentTarget, next = matchup;
    button.disabled = true;
    await startRace(next.track.id,null,next);
    if (matchup===next) button.disabled = false;
  });
  $('#pause-race').addEventListener('click',pauseRace);
  $('#resume-race').addEventListener('click',resumeRace);
  function restartRace() {
    if (!race || startingRace) return;
    if (isOnlineMode()) return;
    if (race?.mode==='vw-trial') startRace(race.track.id,{carId:race.car.id,paint:race.options.paint});
    else if (raceModes[race.mode]) startRace(race.track.id,null,new Engine({ ...race.options, ghost:race.bestGhost }));
    else startRace(race.track.id);
  }
  $('#restart-race').addEventListener('click',restartRace);
  $('#exit-race').addEventListener('click',exitRace);
  $('#online-exit-race').addEventListener('click',exitRace);
  $('#free-map-button').addEventListener('click',openOnlineMap);
  $('#race-again').addEventListener('click',()=>{
    if (isOnlineMode()) { exitRace(); return; }
    if (race?.mode!=='random') { restartRace(); return; }
    exitRace();
    prepareMode('random');
  });
  $('#results-home').addEventListener('click',exitRace);
  $('#vw-compare-model').addEventListener('change',updateVWComparison);
  $('#modal-backdrop').addEventListener('click',event=>{
    if (event.target === $('#modal-backdrop')) {
      if (currentModal === 'admin') closeAdmin();
      else if (['settings','help','import','map','loot','photo','car-card','vw-compare','matchup','mpmap','welcome','news'].includes(currentModal)) closeModal();
    }
  });
  for (const [id,key,eventName] of [['setting-sound','sound','change'],['setting-music','music','change'],['setting-radio','radio','change'],['setting-radio-station','radioStation','change'],['setting-radio-volume','radioVolume','input'],['setting-motion','reducedMotion','change'],['setting-snowdrifts','snowdrifts','change'],['setting-volume','volume','input'],['pause-volume','volume','input'],['setting-quality','quality','change']]) {
    $(`#${id}`).addEventListener(eventName,event=>{
      save.settings[key] = ['volume','radioVolume'].includes(key) ? Number(event.target.value)/100 : ['quality','radioStation'].includes(key) ? event.target.value : event.target.checked;
      if(key==='radio'&&save.settings.radio){save.settings.music=false;save.settings.sound=true;}
      if(key==='music'&&save.settings.music)save.settings.radio=false;
      applySettings();unlockAudio();persist();
    });
  }
  $('#radio-retry').addEventListener('click',()=>{if(!save.settings.sound){save.settings.sound=true;applySettings();persist();}radio.retry();});
  window.addEventListener('pagehide',()=>radio.suspend());window.addEventListener('pageshow',()=>radio.resume());
  $('#fullscreen').addEventListener('click',async()=>{
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else toast('Используй F11 или режим полного экрана браузера.');
    } catch (_) { toast('Используй F11 или режим полного экрана браузера.'); }
  });
  document.addEventListener('fullscreenchange',()=>{previewRenderer.resize();raceRenderer.resize();});
  const gameKeys = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight']);
  document.addEventListener('keydown',event=>{
    const revButton = event.target.closest?.('[data-rev-engine]');
    if (revButton && (event.key === ' ' || event.key === 'Enter')) {
      event.preventDefault();
      if (!event.repeat) startRev(revButton, event.code);
      return;
    }
    if (['Numpad5','Numpad6'].includes(event.code)) {
      event.preventDefault(); adminKeys.add(event.code);
      if (!event.repeat && adminKeys.has('Numpad5') && adminKeys.has('Numpad6')) { adminKeys.clear(); toggleAdmin(); }
      return;
    }
    if (currentModal) {
      if (currentModal === 'mpmap' && event.code === 'KeyM') { event.preventDefault(); closeModal(); return; }
      if (event.code === 'Escape') { event.preventDefault(); if(currentModal==='admin')closeAdmin(); else if(currentModal==='pause')resumeRace(); else if(['settings','help','import','map','loot','photo','car-card','vw-compare','matchup','mpmap','welcome','news'].includes(currentModal))closeModal(); }
      if (event.code === 'Tab') {
        const focusables=$$('button:not(:disabled),input,select,[tabindex="0"]',$(`#modal-${currentModal}`)).filter(el=>!el.hidden);
        const first=focusables[0],last=focusables[focusables.length-1];
        if(event.shiftKey && document.activeElement===first){event.preventDefault();last?.focus();}
        else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first?.focus();}
      }
      return;
    }
    if (racing) {
      if (event.code==='KeyM' && isOnlineMode()) { event.preventDefault(); if(!event.repeat)openOnlineMap(); return; }
      if (event.code==='Escape' || event.code==='KeyP') { event.preventDefault(); if(!event.repeat)pauseRace(); return; }
      if(gameKeys.has(event.code)){event.preventDefault();keys.add(event.code);}
    }
  });
  document.addEventListener('keyup',event=>{
    if (revPreview?.trigger === event.code) releaseRev();
    adminKeys.delete(event.code);keys.delete(event.code);
    if(racing && !currentModal && gameKeys.has(event.code))event.preventDefault();
  });
  document.addEventListener('focusout',event=>{
    if (revPreview?.button === event.target && typeof revPreview.trigger === 'string') releaseRev();
  });
  document.addEventListener('pointerdown',event=>{
    const button = event.target.closest('[data-rev-engine]');
    if (button && event.isPrimary && event.button === 0 && startRev(button,event.pointerId)) {
      button.setPointerCapture(event.pointerId);
    }
  });
  for (const eventName of ['pointerup','pointercancel','lostpointercapture']) {
    document.addEventListener(eventName,event=>{
      if (revPreview?.trigger === event.pointerId) releaseRev();
    });
  }
  document.addEventListener('contextmenu',event=>{
    if (event.target.closest('[data-rev-engine]')) event.preventDefault();
  });
  for(const button of $$('[data-control]')) {
    button.addEventListener('pointerdown',event=>{
      event.preventDefault();unlockAudio();
      if(!racing || paused || currentModal)return;
      touch.add(button.dataset.control);button.classList.add('held');button.setPointerCapture(event.pointerId);
    });
    const release=()=>{touch.delete(button.dataset.control);button.classList.remove('held');};
    button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
    button.addEventListener('contextmenu',event=>event.preventDefault());
  }
  window.addEventListener('blur',()=>{stopRev();adminKeys.clear();clearControls();if(racing && !paused && !isOnlineMode())pauseRace();});
  document.addEventListener('visibilitychange',()=>{frameTimestamp=0;clearControls();if(document.hidden){stopRev();if(racing && !paused && !isOnlineMode())pauseRace();}syncWinter();});

  $('#export-save').addEventListener('click',()=>{
    const blob=new Blob([JSON.stringify(save,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=`Yoruline-garage-${new Date().toISOString().slice(0,10)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);toast('Копия гаража выгружена в файл.');
  });
  $('#import-save').addEventListener('change',async event=>{
    const file=event.target.files[0];event.target.value='';if(!file)return;
    if(file.size>200000){toast('Файл слишком большой. Нужен экспорт гаража Yoruline.',true);return;}
    try{
      const data=JSON.parse(await file.text());
      if(data?.schema!=='neon-drift' || ![1,2,3].includes(data.version) || !Array.isArray(data.owned) || typeof data.credits!=='number')throw new Error('format');
      pendingImport=sanitize(data);openModal('import');
    }catch(_){toast('Этот файл не похож на гараж Yoruline.',true);}
  });
  $('#confirm-import').addEventListener('click',()=>{
    if(!pendingImport)return;
    save=pendingImport;closeModal(false);applySettings();persist();refreshMenus();refreshDemo();toast('Гараж восстановлен. Можно снова на старт.');
  });
  /* ============================ Online multiplayer ============================ */
  function mpReadStorage(key) { try { return localStorage.getItem(key) || ''; } catch (_) { return ''; } }
  function mpWriteStorage(key, value) { try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch (_) {} }
  function mpFormatCount(value) {
    const n = Math.max(0, Math.floor(Number(value) || 0));
    const mod10 = n % 10, mod100 = n % 100;
    const word = mod10 === 1 && mod100 !== 11 ? 'игрок' : mod10 >= 1 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'игрока' : 'игроков';
    return `${n} ${word}`;
  }
  function mpCurrentName() { return ($('#mp-name')?.value || mp.name || '').trim().slice(0, 20) || 'Игрок'; }
  function mpProfile() {
    const carId = save.selectedCar;
    const build = computeBuild(carId, save.upgrades[carId] || {}, save.selectedEngines[carId], save.equippedCards[carId] || {});
    return {
      name: mpCurrentName(), carId, paint: save.paints[carId] || null,
      hp: Math.round(Number(build.powerHp) || 0), hpt: Math.max(1, Math.round(Number(build.hpPerTonne) || 0))
    };
  }
  function mpSyncProfile() {
    if (!mp.client) return;
    const profile = mpProfile();
    const key = JSON.stringify(profile);
    const changed = key !== mp.profileKey;
    if (!changed) return;
    mp.profileKey = key;
    mp.client.setProfile(profile);
    if (changed && mp.client.connected && !racing && mp.free.roomTrack) {
      mp.client.joinFree({ track: mp.free.roomTrack, ...profile });
    }
  }
  function mpSetError(message) {
    const el = $('#mp-error');
    const text = String(message || '').trim();
    el.textContent = text;
    el.hidden = !text;
  }
  function mpChip(name, color, meta, self = false) {
    const item = document.createElement('li');
    if (self) item.className = 'self';
    const dot = document.createElement('i');
    dot.style.background = color || '#83f5cf';
    const label = document.createElement('span');
    label.textContent = String(name || 'Игрок');
    item.append(dot, label);
    if (meta) { const small = document.createElement('small'); small.textContent = String(meta); item.append(small); }
    return item;
  }
  function mpRenderStatus() {
    const labelsMap = {
      offline: ['Не подключено', 'Подключись к серверу, чтобы играть с реальными людьми.'],
      connecting: ['Подключение…', 'Открываем WebSocket-соединение с сервером.'],
      connected: ['В сети', 'Соединение установлено. Можно искать соперников или выехать на маршрут.'],
      reconnecting: ['Переподключение…', 'Связь с сервером потеряна. Пробуем восстановить.'],
      error: ['Нет связи', 'Сервер недоступен. Проверь адрес WebSocket или попробуй позже.']
    };
    const [label, desc] = labelsMap[mp.status] || labelsMap.offline;
    $('#mp-conn-dot').dataset.state = mp.status;
    $('#mp-conn-status').textContent = label;
    const extra = mp.status === 'reconnecting' && mp.detail ? mp.detail : mp.status === 'error' ? (mp.detail || mp.client?.lastError || '') : '';
    $('#mp-conn-detail').textContent = extra || desc;
    $('#mp-connect').textContent = mp.status === 'connected' ? 'ОТКЛЮЧИТЬСЯ' : (mp.status === 'connecting' || mp.status === 'reconnecting') ? 'ОТМЕНИТЬ' : 'ПОДКЛЮЧИТЬСЯ';
    $('#mp-online-total').textContent = String(mp.online || 0);
  }
  function mpRenderCar() {
    const image = $('#mp-car-image');
    if (!image) return;
    const carId = save.selectedCar;
    const car = cars.find(item => item.id === carId) || cars[0];
    const build = computeBuild(carId, save.upgrades[carId] || {}, save.selectedEngines[carId], save.equippedCards[carId] || {});
    const sprite = NDCatalog.getCarSprite ? NDCatalog.getCarSprite(car, save.paints[carId], false) : (car.sprite || '');
    if (sprite) image.src = sprite;
    image.alt = car.name;
    $('#mp-car-name').textContent = car.name;
    $('#mp-car-spec').textContent = `${Math.round(Number(build.powerHp) || 0)} PS · ${Math.round(Number(build.weightKg) || 0)} кг · ${Math.round(Number(build.hpPerTonne) || 0)} PS/т`;
  }
  function mpPopulateTracks() {
    const preferred = tracks.some(track => track.id === save.selectedTrack) ? save.selectedTrack : tracks[0].id;
    for (const selector of ['#mp-track', '#mp-free-track']) {
      const select = $(selector);
      select.textContent = '';
      for (const track of tracks) {
        const option = document.createElement('option');
        option.value = track.id;
        option.textContent = track.name;
        select.append(option);
      }
      select.value = preferred;
    }
  }
  function mpRenderQueue() {
    const statusEl = $('#mp-queue-status'), listEl = $('#mp-queue-players'), button = $('#mp-queue');
    if (!mp.queue) {
      statusEl.textContent = mp.status === 'connected'
        ? 'Выбери маршрут и погоду. Подбор идёт только среди реальных игроков: от 2 до 4 человек.'
        : 'Подключись к серверу, чтобы начать поиск. Игроки подбираются по маршруту, погоде и мощности на тонну.';
      listEl.textContent = '';
      button.textContent = 'ИСКАТЬ ИГРОКОВ';
      button.classList.remove('searching');
      return;
    }
    const q = mp.queue;
    const trackName = tracks.find(track => track.id === q.track)?.name || q.track;
    const maxPlayers = Number(mp.config?.maxPlayers) || 4;
    statusEl.textContent = '';
    const lead = document.createElement('span');
    lead.append('Поиск: ');
    const title = document.createElement('strong'); title.textContent = trackName;
    const groupEl = document.createElement('strong'); groupEl.textContent = `${Math.max(1, q.group || 1)} / ${maxPlayers}`;
    lead.append(title, ` · ${weatherNames[q.weather] || q.weather} · группа `, groupEl, ` · ждут: ${Math.max(1, q.waiting || 1)}. Старт, когда в группе 2–4 игрока или истечёт короткое ожидание.`);
    statusEl.append(lead);
    listEl.textContent = '';
    const players = Array.isArray(q.players) && q.players.length ? q.players.slice(0, maxPlayers) : [{ id: mp.client?.clientId || 'self', name: mpCurrentName(), self: true }];
    for (const player of players) {
      const self = player.self === true || (player.id && player.id === mp.client?.clientId);
      listEl.append(mpChip(player.name || 'Игрок', NDMultiplayer.remoteColor(player.id || 'self'), self ? 'ТЫ' : 'В ПОИСКЕ', self));
    }
    for (let i = players.length; i < Math.min(maxPlayers, q.group || 1); i++) {
      listEl.append(mpChip('Ждём игрока…', '#56636a', 'СЛОТ СВОБОДЕН', false));
    }
    button.textContent = 'ОТМЕНИТЬ ПОИСК';
    button.classList.add('searching');
  }
  function mpRenderFree() {
    const select = $('#mp-free-track');
    const trackId = select?.value;
    if (!trackId || !$('#mp-free-map-canvas')) return;
    const track = trackCache[trackId];
    const count = Math.max(0, Math.floor(Number(mp.counts[trackId]) || 0));
    const players = mp.free.roomTrack === trackId ? mp.free.players : [];
    $('#mp-free-count').textContent = String(count);
    $('#mp-free-total').textContent = String(mp.total || 0);
    $('#mp-free-map-count').textContent = `${mpFormatCount(count)} на маршруте`;
    const note = $('#mp-free-note');
    if (mp.free.inGame && mp.free.trackId === trackId) note.textContent = 'Ты на маршруте.';
    else if (count > 0 && players.length) note.textContent = `На маршруте: ${mpFormatCount(players.length)}`;
    else if (count > 0) note.textContent = `На маршруте ${mpFormatCount(count)} — выезжай, чтобы увидеть их.`;
    else if (mp.status === 'connected') note.textContent = 'Пока никого. Займи маршрут первым.';
    else note.textContent = 'Нет связи с сервером — можно выехать одному.';
    const list = $('#mp-free-players');
    list.textContent = '';
    for (const player of players) {
      const self = player.id === mp.client?.clientId;
      const spec = self ? 'ТЫ' : `${Math.round(Number(player.hp) || 0)} PS · ${Math.round(Number(player.hpt) || 0)} PS/т`;
      list.append(mpChip(player.name || 'Игрок', NDMultiplayer.remoteColor(player.id), spec, self));
    }
    const view = mp.views.free;
    if (view && track) {
      view.setTrack(track);
      view.setInteractive(false);
      const selfId = mp.client?.clientId || null;
      const dots = players.map(player => {
        const state = player.state || {};
        return {
          id: player.id, name: player.name, x: Number(state.x), y: Number(state.y),
          angle: Number(state.angle) || 0, color: NDMultiplayer.remoteColor(player.id), self: player.id === selfId
        };
      }).filter(player => Number.isFinite(player.x) && Number.isFinite(player.y));
      view.setPlayers(dots, selfId);
      view.draw();
    }
  }
  function mpSetTab(tab) {
    mp.tab = tab === 'free' ? 'free' : 'race';
    for (const button of $$('[data-mp-tab]')) {
      const active = button.dataset.mpTab === mp.tab;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    }
    $('#mp-panel-race').hidden = mp.tab !== 'race';
    $('#mp-panel-free').hidden = mp.tab !== 'free';
    if (!racing) mpSyncPresence();
    if (mp.tab === 'free') requestAnimationFrame(() => mpRenderFree());
    else mpRenderQueue();
  }
  function mpOnOpenPage() {
    mpRenderCar(); mpRenderStatus(); mpRenderQueue(); mpRenderFree(); mpSyncProfile();
    if (!mp.autoTried) {
      mp.autoTried = true;
      const raw = $('#mp-endpoint').value.trim();
      if (mp.status === 'offline' && raw) mpConnect(raw, { quiet: true });
    }
  }
  function mpInit() {
    mpPopulateTracks();
    const savedName = mpReadStorage(MP_NAME_KEY).slice(0, 20);
    if (savedName) { mp.name = savedName; $('#mp-name').value = savedName; }
    const initialEndpoint = NDMultiplayer.resolveEndpoint({ stored: mpReadStorage(MP_ENDPOINT_KEY) });
    mp.endpoint = initialEndpoint;
    if (initialEndpoint) $('#mp-endpoint').value = initialEndpoint;
    mpInitClient();
    mp.views.free = new NDMultiplayer.RouteMapView($('#mp-free-map-canvas'), { interactive: false });
    mp.views.modal = new NDMultiplayer.RouteMapView($('#mp-map-canvas'), { interactive: false, onSelect: world => mpMapSelect(world) });
    mp.profileKey = '';
    mpBindEvents();
    mpRenderStatus(); mpRenderCar(); mpRenderQueue(); mpRenderFree();
  }
  function mpBindEvents() {
    const endpointInput = $('#mp-endpoint'), nameInput = $('#mp-name');
    $('#mp-connect').addEventListener('click', () => {
      if (['connected','connecting','reconnecting'].includes(mp.status)) { mpDisconnect(); return; }
      mpConnect();
    });
    endpointInput.addEventListener('change', () => {
      const raw = endpointInput.value.trim();
      if (!raw) return;
      const normalized = NDMultiplayer.normalizeEndpoint(raw, location.href);
      if (normalized) { endpointInput.value = normalized; mp.endpoint = normalized; mpWriteStorage(MP_ENDPOINT_KEY, normalized); }
    });
    nameInput.addEventListener('input', () => {
      mp.name = nameInput.value.trim().slice(0, 20);
      mpWriteStorage(MP_NAME_KEY, mp.name);
    });
    nameInput.addEventListener('change', () => mpSyncProfile());
    $('#mp-track').addEventListener('change', () => { if (!mp.queue) mpSetError(''); mpRenderQueue(); });
    $('#mp-weather').addEventListener('change', () => { if (!mp.queue) mpSetError(''); });
    $('#mp-free-track').addEventListener('change', () => { mpRenderFree(); if (!racing) mpSyncPresence(); });
    $('#mp-queue').addEventListener('click', mpToggleQueue);
    $('#mp-free-start').addEventListener('click', mpStartFree);
  }
  function mpInitClient() {
    if (mp.client) return mp.client;
    mp.client = new NDMultiplayer.Client({ onStatus: mpHandleStatus, onEvent: mpHandleEvent });
    return mp.client;
  }
  async function mpConnect(raw = $('#mp-endpoint').value.trim(), { quiet = false } = {}) {
    const endpoint = NDMultiplayer.normalizeEndpoint(raw, location.href);
    if (!endpoint) {
      mpSetError(raw ? 'Адрес сервера указан неверно. Нужен ws:// или wss:// адрес.' : 'Укажи адрес WebSocket-сервера, например wss://…/ws');
      mpRenderStatus();
      if (!quiet) toast('Укажи адрес онлайн-сервера.', true);
      return false;
    }
    if (!mp.client) mpInitClient();
    $('#mp-endpoint').value = endpoint;
    mp.endpoint = endpoint;
    mpWriteStorage(MP_ENDPOINT_KEY, endpoint);
    mpSetError('');
    const ok = await mp.client.connect(endpoint);
    if (!ok && !mp.client.connected) {
      const reason = mp.client.lastError || 'Сервер недоступен.';
      mpSetError(reason);
      mpRenderStatus();
      if (!quiet) toast('Не удалось подключиться к онлайн-серверу.', true);
      return false;
    }
    return true;
  }
  async function mpEnsureConnected() {
    if (mp.client?.connected) return true;
    const raw = $('#mp-endpoint').value.trim() || NDMultipayerFallback();
    if (!raw) {
      mpSetError('Укажи адрес WebSocket-сервера, например wss://…/ws');
      mpRenderStatus();
      toast('Укажи адрес онлайн-сервера.', true);
      return false;
    }
    return mpConnect(raw);
  }
  function NDMultipayerFallback() {
    const stored = mpReadStorage(MP_ENDPOINT_KEY);
    return stored ? NDMultiplayer.resolveEndpoint({ stored }) : '';
  }
  function mpDisconnect() {
    if (mp.queue) mpClearQueue();
    mp.free.roomTrack = null; mp.free.players = [];
    if (mp.race && mp.race.pending) mp.race = null;
    mp.client?.disconnect();
    mpRenderStatus(); mpRenderQueue(); mpRenderFree();
  }
  function mpHandleStatus({ state, detail }) {
    const previous = mp.status;
    mp.status = state; mp.detail = detail || '';
    if (state === 'connected') {
      if (previous !== 'connected') {
        mpSetError('');
        mp.free.roomTrack = null; mp.free.players = [];
        mpSyncProfile();
        if (racing && race?.mode === 'free') {
          mpSyncPresence(); mpSyncFreeRemotes(); mpSendState(true, true);
        } else if (!racing) {
          mpSyncPresence();
        }
      }
    } else if (previous === 'connected') {
      if (mp.queue) mpClearQueue();
      mp.free.roomTrack = null; mp.free.players = [];
      if (mp.race && mp.race.pending) mp.race = null;
      if (racing && race?.mode === 'multiplayer' && mp.race) {
        mp.race.disconnected = true;
        if (race.remotes) race.remotes.length = 0;
        if (mp.race.sentFinish && !mp.race.results) {
          if (mp.race.fallbackTimer) { clearTimeout(mp.race.fallbackTimer); mp.race.fallbackTimer = 0; }
          mpShowStandings(mpLocalStandings(), { note: 'Связь с сервером потеряна — показан локальный результат заезда.' });
        }
      } else if (racing && race?.mode === 'free') {
        race.remotes = [];
      }
    }
    if (state === 'error') {
      const message = mp.detail || mp.client?.lastError || 'Не удалось подключиться к серверу.';
      if (!mp.detail) mp.detail = message;
      mpSetError(message);
      if (mp.queue) mpClearQueue();
    }
    mpRenderStatus(); mpRenderQueue(); mpRenderFree();
  }
  function mpHandleEvent(msg) {
    switch (msg.type) {
      case 'welcome': {
        if (msg.config && typeof msg.config === 'object') mp.config = { ...NDMultiplayer.DEFAULT_CONFIG, ...msg.config };
        mpRenderQueue();
        break;
      }
      case 'hello': {
        if (!mp.name && typeof msg.name === 'string' && msg.name) {
          mp.name = msg.name; $('#mp-name').value = msg.name; mpWriteStorage(MP_NAME_KEY, mp.name);
        }
        break;
      }
      case 'counts': {
        mp.counts = object(msg.counts);
        mp.total = Math.max(0, Math.floor(Number(msg.total) || 0));
        mp.online = Math.max(0, Math.floor(Number(msg.online) || 0));
        mpRenderStatus(); mpRenderFree();
        if (currentModal === 'mpmap') mpUpdateOnlineMap();
        break;
      }
      case 'error': {
        const text = String(msg.message || 'Ошибка онлайн-сервера.');
        mpSetError(text); toast(text, true);
        break;
      }
      case 'queueStatus': {
        if (mp.queue && (!msg.track || msg.track === mp.queue.track)) {
          mp.queue.group = Math.max(1, Math.floor(Number(msg.group) || 1));
          mp.queue.waiting = Math.max(1, Math.floor(Number(msg.waiting) || 1));
          if (Array.isArray(msg.players)) mp.queue.players = msg.players.slice(0, 4);
          mpRenderQueue();
        }
        break;
      }
      case 'queueLeft': {
        const reason = msg.reason;
        mpClearQueue();
        if (reason === 'timeout') toast('Поиск соперников остановлен: слишком долго ждём.', true);
        break;
      }
      case 'raceStart': mpBeginOnlineRace(msg); break;
      case 'peer': mpHandlePeer(msg); break;
      case 'peerLeave': mpHandlePeerLeave(msg); break;
      case 'peerFinish': mpHandlePeerFinish(msg); break;
      case 'raceResults': mpHandleRaceResults(msg); break;
      case 'freeRoom': mpHandleFreeRoom(msg); break;
      default: break;
    }
  }
  function mpClearQueue() {
    mp.queue = null;
    const trackSelect = $('#mp-track'), weatherSelect = $('#mp-weather');
    if (trackSelect) trackSelect.disabled = false;
    if (weatherSelect) weatherSelect.disabled = false;
    mpRenderQueue();
  }
  async function mpToggleQueue() {
    if (mp.queue) {
      if (mp.client?.connected) mp.client.cancelQueue();
      else mpClearQueue();
      return;
    }
    const ok = await mpEnsureConnected();
    if (!ok) return;
    const profile = mpProfile();
    const trackId = $('#mp-track').value;
    if (!tracks.some(track => track.id === trackId)) { mpSetError('Выбери маршрут.'); return; }
    const weather = ['dry','rain','fog'].includes($('#mp-weather').value) ? $('#mp-weather').value : 'dry';
    mpSetError('');
    mp.queue = { track: trackId, weather, hpt: profile.hpt, group: 1, waiting: 1, since: Date.now(), players: [{ id: mp.client?.clientId || 'self', name: profile.name, self: true }] };
    $('#mp-track').disabled = true; $('#mp-weather').disabled = true;
    const sent = mp.client?.queue({ ...profile, track: trackId, weather, hpt: profile.hpt });
    if (!sent) {
      mpClearQueue();
      mpSetError('Не удалось отправить запрос на подбор. Проверь соединение.');
      toast('Нет соединения с сервером.', true);
      return;
    }
    mpRenderQueue();
  }
  function mpFreePresenceTrack() {
    if (racing) return race?.mode === 'free' ? race.track.id : null;
    if (mp.free.inGame) return mp.free.trackId;
    if (currentPage === 'multiplayer' && mp.tab === 'free') return $('#mp-free-track').value || null;
    return null;
  }
  function mpSyncPresence() {
    if (!mp.client?.connected) return;
    const track = mpFreePresenceTrack();
    if (track === mp.free.roomTrack) return;
    if (!track) {
      if (mp.free.roomTrack || mp.free.players.length) {
        mp.free.roomTrack = null; mp.free.players = [];
        mp.client.leaveFree();
        mpRenderFree();
      }
      return;
    }
    mp.free.roomTrack = track;
    mp.free.players = [];
    mp.client.joinFree({ track, ...mpProfile() });
    mpRenderFree();
  }
  function mpCreateRemote(player) {
    const id = String(player?.id || '');
    const car = cars.find(item => item.id === player?.carId) || cars.find(item => item.id === 'ae85') || cars[0];
    const sprite = NDCatalog.getCarSprite ? NDCatalog.getCarSprite(car, player?.paint || null, true) : (car.raceSprite || car.sprite);
    return {
      id, name: String(player?.name || 'Игрок').slice(0, 20), carId: car.id,
      x: undefined, y: undefined, angle: 0, px: 0, py: 0, vx: 0, vy: 0, speed: 0, steer: 0, throttle: 0,
      boosting: false, drifting: false, braking: false, offroad: false, lap: 1, progress: 0, raceDistance: 0,
      finished: false, finishTime: null, color: NDMultiplayer.remoteColor(id),
      sprite, spriteAngle: car.raceSprite ? 0 : car.spriteAngle || 0,
      targetX: undefined, targetY: undefined, targetAngle: 0
    };
  }
  function mpApplyPeerState(remote, state, forceSnap = false) {
    if (!remote || !state) return;
    const x = Number(state.x), y = Number(state.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const angle = Number.isFinite(Number(state.angle)) ? Number(state.angle) : (remote.angle || 0);
    remote.targetX = x; remote.targetY = y; remote.targetAngle = angle;
    if (forceSnap || state.snap || !Number.isFinite(remote.x) || !Number.isFinite(remote.y)) {
      remote.x = x; remote.y = y; remote.angle = angle;
    }
    remote.vx = Number(state.vx) || 0; remote.vy = Number(state.vy) || 0;
    remote.speed = Number(state.speed) || 0; remote.steer = Number(state.steer) || 0;
    remote.throttle = Number(state.throttle) || 0;
    remote.boosting = !!state.boosting; remote.drifting = !!state.drifting; remote.braking = !!state.braking;
    remote.lap = Math.max(1, Math.floor(Number(state.lap) || 1));
    remote.progress = clamp(Number(state.progress) || 0, 0, 1);
    remote.raceDistance = Math.max(0, Number(state.raceDistance) || 0);
    if (state.finished) remote.finished = true;
  }
  function mpSmoothRemotes(dt) {
    if (!race?.remotes?.length) return;
    const k = 1 - Math.exp(-Math.min(Math.max(dt, 0), 0.05) * 14);
    for (const remote of race.remotes) {
      if (!Number.isFinite(remote.targetX) || !Number.isFinite(remote.targetY)) continue;
      if (!Number.isFinite(remote.x) || !Number.isFinite(remote.y)) {
        remote.x = remote.targetX; remote.y = remote.targetY; remote.angle = Number(remote.targetAngle) || 0; continue;
      }
      remote.x += (remote.targetX - remote.x) * k;
      remote.y += (remote.targetY - remote.y) * k;
      remote.angle += angleDiff(Number(remote.targetAngle) || 0, remote.angle || 0) * k;
    }
  }
  function mpSyncFreeRemotes() {
    if (!race || race.mode !== 'free') return;
    const trackId = race.track.id;
    const players = mp.free.roomTrack === trackId ? mp.free.players : [];
    const keep = new Set();
    for (const player of players) {
      if (!player || !player.id || player.id === mp.client?.clientId) continue;
      keep.add(player.id);
      let remote = race.remotes.find(item => item.id === player.id);
      if (!remote) {
        remote = mpCreateRemote(player);
        race.remotes.push(remote);
      }
      remote.name = String(player.name || remote.name || 'Игрок').slice(0, 20);
      if (player.state) mpApplyPeerState(remote, player.state, !Number.isFinite(remote.x));
    }
    const before = race.remotes.length;
    race.remotes = race.remotes.filter(item => keep.has(item.id));
    if (before !== race.remotes.length && racing) updateHUD();
  }
  function mpHandleFreeRoom(msg) {
    const track = typeof msg.track === 'string' ? msg.track : null;
    if (!track) return;
    if (mp.free.roomTrack && track !== mp.free.roomTrack) return;
    mp.free.roomTrack = track;
    mp.free.players = Array.isArray(msg.players) ? msg.players.filter(p => p && typeof p.id === 'string').map(p => ({
      id: p.id, name: String(p.name || 'Игрок'), carId: typeof p.carId === 'string' ? p.carId : 'ae85',
      paint: typeof p.paint === 'string' ? p.paint : null, hp: Number(p.hp) || 0, hpt: Number(p.hpt) || 0,
      state: p.state && typeof p.state === 'object' ? p.state : null
    })) : [];
    if (racing && race?.mode === 'free') mpSyncFreeRemotes();
    mpRenderFree();
    if (currentModal === 'mpmap') mpUpdateOnlineMap();
  }
  function mpHandlePeer(msg) {
    const id = typeof msg.id === 'string' ? msg.id : '';
    if (!id || id === mp.client?.clientId) return;
    if (racing && race?.mode === 'multiplayer' && mp.race?.active) {
      let remote = race.remotes.find(item => item.id === id);
      if (!remote) {
        const profile = (mp.race.room?.players || []).find(p => p && p.id === id);
        if (!profile) return;
        remote = mpCreateRemote(profile);
        race.remotes.push(remote);
      }
      mpApplyPeerState(remote, msg);
      return;
    }
    if (racing && race?.mode === 'free') {
      let remote = race.remotes.find(item => item.id === id);
      if (!remote) {
        const profile = mp.free.players.find(p => p.id === id) || { id, name: 'Игрок', carId: 'ae85' };
        remote = mpCreateRemote(profile);
        race.remotes.push(remote);
      }
      mpApplyPeerState(remote, msg);
      return;
    }
    if (!racing) {
      const player = mp.free.players.find(p => p.id === id);
      if (player) {
        player.state = { ...(player.state || {}), ...msg };
        if (currentPage === 'multiplayer' && mp.tab === 'free' && !$('#view-multiplayer').hidden) mpRenderFree();
      }
    }
  }
  function mpHandlePeerLeave(msg) {
    const id = typeof msg.id === 'string' ? msg.id : '';
    if (!id) return;
    if (race?.mode === 'multiplayer' && race.remotes) {
      const remote = race.remotes.find(item => item.id === id);
      if (remote) {
        race.remotes = race.remotes.filter(item => item.id !== id);
        if (!remote.finished && racing) toast(`${remote.name} покинул заезд.`);
      }
    } else if (race?.mode === 'free') {
      mp.free.players = mp.free.players.filter(player => player.id !== id);
      mpSyncFreeRemotes();
    }
  }
  function mpHandlePeerFinish(msg) {
    if (race?.mode !== 'multiplayer' || !race.remotes) return;
    const remote = race.remotes.find(item => item.id === msg.id);
    if (!remote || remote.finished) return;
    remote.finished = true;
    const finishedAt = Number(msg.time);
    if (Number.isFinite(finishedAt) && finishedAt > 0) {
      remote.finishTime = finishedAt;
      remote.raceDistance = race.track.length * Math.max(1, race.totalLaps);
      if (racing) toast(`${remote.name} финишировал: ${time(finishedAt)}`);
    }
  }
  function mpHandleRaceResults(msg) {
    const standings = Array.isArray(msg.standings) ? msg.standings.filter(entry => entry && typeof entry === 'object') : [];
    if (mp.race && (!msg.roomId || !mp.race.room?.id || msg.roomId === mp.race.room.id)) {
      mp.race.results = { roomId: msg.roomId, standings };
      if (mp.race.fallbackTimer) { clearTimeout(mp.race.fallbackTimer); mp.race.fallbackTimer = 0; }
    }
    if (racing && race?.mode === 'multiplayer') mpShowStandings(standings);
  }
  function mpLocalStandings() {
    if (!race) return [];
    const youId = mp.race?.you || mp.client?.clientId || 'you';
    const totalDistance = race.track.length * Math.max(1, race.totalLaps);
    const result = race.result;
    const entries = [{
      id: youId, name: mpCurrentName(), carId: race.car.id,
      finished: race.state === 'finished' && !!result,
      time: result ? Number(result.time) || 0 : null,
      bestLap: result ? Number(result.bestLap) || Number(result.time) || null : null,
      driftScore: result ? Math.max(0, Math.floor(Number(result.driftScore) || 0)) : Math.floor(Number(race.driftScore) || 0),
      raceDistance: result ? totalDistance : Math.max(0, Number(race._raceDistance) || 0)
    }];
    for (const remote of race.remotes || []) {
      entries.push({
        id: remote.id, name: remote.name, carId: remote.carId,
        finished: !!remote.finished,
        time: remote.finished && Number.isFinite(Number(remote.finishTime)) ? Number(remote.finishTime) : null,
        bestLap: null, driftScore: 0,
        raceDistance: Math.max(0, Number(remote.raceDistance) || 0)
      });
    }
    entries.sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return (a.time ?? Infinity) - (b.time ?? Infinity);
      return (b.raceDistance || 0) - (a.raceDistance || 0);
    });
    return entries.map((entry, index) => ({ ...entry, position: index + 1 }));
  }
  function mpShowStandings(standings, { note = '' } = {}) {
    if (!race || race.mode !== 'multiplayer' || !racing) return;
    const list = Array.isArray(standings) ? standings.filter(entry => entry && typeof entry === 'object') : [];
    const youId = mp.race?.you || mp.client?.clientId;
    const mine = list.find(entry => entry.id === youId) || null;
    const position = Math.max(1, Math.floor(Number(mine?.position) || 1));
    paused = true; awarded = true; clearControls();
    const noteEl = $('#result-mode-note');
    noteEl.hidden = false;
    noteEl.textContent = note || 'Онлайн-заезд: кредиты, рекорды и кейсы не начисляются.';
    $('#result-eyebrow').textContent = position === 1 ? 'ПЕРВЫЙ НА ФИНИШЕ' : 'ОНЛАЙН-ЗАЕЗД ЗАВЕРШЁН';
    $('#result-medal').textContent = String(position).padStart(2, '0');
    const mineTime = Number(mine?.time);
    $('#result-time').textContent = Number.isFinite(mineTime) && mineTime > 0 ? time(mineTime) : '—';
    $('#new-record').hidden = true;
    $('#result-position-label').textContent = 'ПОЗИЦИЯ';
    $('#result-position').textContent = `${position} / ${list.length || 1}`;
    $('#result-lap-label').textContent = 'ЛУЧШЕЕ ВРЕМЯ';
    const bestLap = Number(mine?.bestLap);
    $('#result-lap').textContent = Number.isFinite(bestLap) && bestLap > 0 ? time(bestLap) : '—';
    $('#result-drift').textContent = number(mine?.driftScore || 0);
    $('#result-credits').textContent = '0 ₡';
    $('.result-case').hidden = true;
    $('#race-again-label').textContent = 'В ОНЛАЙН';
    const laps = $('#result-laps');
    laps.classList.add('mp-standings');
    laps.textContent = '';
    if (!list.length) {
      const empty = document.createElement('span');
      empty.innerHTML = '<span>Итоги недоступны</span><b>—</b>';
      laps.append(empty);
    }
    for (const entry of list) {
      const row = document.createElement('span');
      if (entry.id === youId) row.className = 'self';
      const left = document.createElement('span');
      const pos = document.createElement('i');
      pos.textContent = String(Math.max(1, Math.floor(Number(entry.position) || 1))).padStart(2, '0');
      const name = document.createElement('em');
      name.textContent = `${String(entry.name || 'Игрок').slice(0, 20)}${entry.id === youId ? ' (ТЫ)' : ''}`;
      left.append(pos, name);
      const right = document.createElement('b');
      const entryTime = Number(entry.time);
      right.textContent = entry.finished && Number.isFinite(entryTime) && entryTime > 0 ? time(entryTime) : 'DNF';
      row.append(left, right);
      laps.append(row);
    }
    $('#countdown').hidden = true;
    $('#lap-notice').classList.remove('show');
    openModal('results');
    audio.play('finish');
  }
  function mpLeaveOnlineRace(previous) {
    if (previous?.mode === 'multiplayer') {
      if (mp.race?.fallbackTimer) { clearTimeout(mp.race.fallbackTimer); mp.race.fallbackTimer = 0; }
      mp.race = null;
      if (mp.client?.connected) mp.client.leaveRace();
    } else if (previous?.mode === 'free') {
      mp.free.inGame = false; mp.free.trackId = null; mp.free.marker = null; mp.free.players = []; mp.free.roomTrack = null;
      if (mp.views.modal) { mp.views.modal.setMarker(null); mp.views.modal.setPlayers([]); }
      if (mp.client?.connected) mp.client.leaveFree();
    }
  }
  async function mpBeginOnlineRace(msg) {
    const room = object(msg.room);
    const roomId = typeof room.id === 'string' ? room.id : '';
    const trackId = typeof room.track === 'string' ? room.track : '';
    if (!roomId || !tracks.some(track => track.id === trackId) || !trackCache[trackId]) {
      mpSetError('Сервер прислал некорректные данные заезда.');
      mp.client?.leaveRace();
      return;
    }
    if (startingRace || racing) {
      mpSetError('Не удалось начать онлайн-заезд: идёт другой заезд.');
      mp.client?.leaveRace();
      return;
    }
    mpClearQueue();
    mp.free.roomTrack = null; mp.free.players = []; mpRenderFree();
    const youId = typeof msg.you === 'string' ? msg.you : (mp.client?.clientId || '');
    const receivedAt = performance.now();
    const serverNow = Number(room.now), serverStart = Number(room.startAt);
    const delayMs = Number.isFinite(serverNow) && Number.isFinite(serverStart) ? clamp(serverStart - serverNow, 0, 15000) : 0;
    const startAtLocal = receivedAt + delayMs;
    const weather = ['rain','fog'].includes(room.weather) ? room.weather : 'dry';
    const seed = Number.isFinite(Number(room.seed)) ? Math.floor(Number(room.seed)) : Math.floor(Math.random() * 1e7) + 1;
    const profiles = Array.isArray(room.players) ? room.players.filter(p => p && typeof p.id === 'string') : [];
    const remotes = profiles.filter(p => p.id !== youId).map(profile => mpCreateRemote(profile));
    const start = trackCache[trackId].start || { x: 0, y: 0, angle: 0 };
    remotes.forEach((remote, index) => {
      const lane = ((index % 2) ? 1 : -1) * (24 + Math.floor(index / 2) * 22);
      const nx = -Math.sin(start.angle || 0), ny = Math.cos(start.angle || 0);
      remote.x = remote.targetX = start.x + nx * lane;
      remote.y = remote.targetY = start.y + ny * lane;
      remote.angle = remote.targetAngle = start.angle || 0;
    });
    startingRace = true;
    const pending = { pending: true, active: false, room, you: youId, startAtLocal, remotes, disconnected: false, sentFinish: false, results: null, fallbackTimer: 0 };
    mp.race = pending;
    mpSetError('');
    unlockAudio(); stopRev();
    try {
      const nextRace = new Engine({ ...selectedBuild(), trackId, weather, seed, mode: 'multiplayer' });
      nextRace.remotes = remotes;
      nextRace.player.name = mpCurrentName();
      const vehicles = [nextRace.player, ...remotes];
      const sprites = await NDRenderer.preloadSprites(vehicles);
      if (mp.race !== pending) return;
      if (sprites.length !== vehicles.length || sprites.some(sprite => sprite.status !== 'ready')) {
        mp.race = null; mp.client?.leaveRace();
        toast('Не загрузились 2D-машины для онлайн-заезда. Проверь папку assets/cars и обнови страницу.', true);
        return;
      }
      if (currentModal) closeModal(false);
      pending.pending = false; pending.active = true;
      const remaining = Math.max(0, (pending.startAtLocal - performance.now()) / 1000);
      nextRace.setCountdown(remaining);
      const sessionLabel = `ОНЛАЙН-ГОНКА / ${weatherNames[weather] || 'Сухо'}`;
      beginRaceScreen(nextRace, { trackId, sessionLabel, exitLabel: 'ВЫЙТИ ИЗ ОНЛАЙНА', online: true });
      mpSendState(true, true);
    } catch (_) {
      if (mp.race === pending) mp.race = null;
      mp.client?.leaveRace();
      toast('Не удалось начать онлайн-заезд.', true);
    } finally {
      startingRace = false;
    }
  }
  async function mpStartFree() {
    if (startingRace || racing) return;
    const trackId = $('#mp-free-track').value;
    const trackRef = tracks.find(track => track.id === trackId);
    if (!trackRef || !trackCache[trackId]) return;
    unlockAudio(); stopRev();
    startingRace = true;
    try {
      const nextRace = new Engine({ ...selectedBuild(), trackId, weather: 'dry', seed: Math.floor(Math.random() * 1e7) + 1, mode: 'free' });
      nextRace.player.name = mpCurrentName();
      const sprites = await NDRenderer.preloadSprites([nextRace.player]);
      if (sprites.some(sprite => sprite.status !== 'ready')) {
        toast('Не загрузились 2D-машины. Проверь папку assets/cars и обнови страницу.', true);
        return;
      }
      if (currentPage !== 'multiplayer' || mp.tab !== 'free') return;
      closeModal(false);
      mp.free.inGame = true; mp.free.trackId = trackId; mp.free.marker = null;
      nextRace.remotes = [];
      const sessionLabel = `СВОБОДНЫЙ ВЫЕЗД / ${trackRef.name.toUpperCase()}`;
      beginRaceScreen(nextRace, { trackId, sessionLabel, exitLabel: 'ВЕРНУТЬСЯ В ОНЛАЙН', online: true });
      mpSyncPresence();
      mpSyncFreeRemotes();
      mpSendState(true, true);
      if (mp.status !== 'connected' && !['connecting','reconnecting'].includes(mp.status)) {
        const raw = $('#mp-endpoint').value.trim();
        if (raw) mpConnect(raw, { quiet: true }).catch(() => {});
      }
    } catch (_) {
      toast('Не удалось выехать на маршрут.', true);
    } finally {
      startingRace = false;
    }
  }
  function mpSendState(force = false, snap = false) {
    if (!race || !mp.client?.connected) return false;
    const now = performance.now();
    if (!force && now - mp.lastStateSent < (1000 / 15 - 4)) return false;
    mp.lastStateSent = now;
    const player = race.player;
    const totalDistance = Math.max(1, race.track.length * Math.max(1, race.totalLaps));
    const progress = race.mode === 'free'
      ? clamp((race._nearest?.distance || 0) / Math.max(1, race.track.length), 0, 1)
      : clamp((Number(race._raceDistance) || 0) / totalDistance, 0, 1);
    return mp.client.sendState({
      x: player.x, y: player.y, angle: player.angle, vx: player.vx, vy: player.vy, speed: player.speed,
      steer: player.steer, throttle: player.throttle,
      boosting: !!player.boosting, drifting: !!player.drifting, braking: !!player.braking,
      lap: race.lap, progress, raceDistance: Math.max(0, Number(race._raceDistance) || 0),
      finished: race.state === 'finished', snap: !!snap
    });
  }
  function mpBuildMapPlayers() {
    if (!race) return [];
    const selfId = mp.client?.clientId || 'self';
    const players = [{
      id: selfId, name: mpCurrentName(), x: race.player.x, y: race.player.y, angle: race.player.angle,
      color: '#d4ff42', self: true
    }];
    for (const remote of race.remotes || []) {
      if (!Number.isFinite(remote.x) || !Number.isFinite(remote.y)) continue;
      players.push({ id: remote.id, name: remote.name, x: remote.x, y: remote.y, angle: remote.angle, color: remote.color, self: false });
    }
    return players;
  }
  function mpUpdateOnlineMap() {
    if (!race) return;
    const view = mp.views.modal;
    if (!view) return;
    const isFree = race.mode === 'free';
    const players = mpBuildMapPlayers();
    view.setTrack(race.track);
    view.setInteractive(isFree);
    view.setPlayers(players, mp.client?.clientId || (players[0]?.id || 'self'));
    view.setMarker(isFree ? mp.free.marker : null);
    view.draw();
    $('#mp-map-eyebrow').textContent = isFree ? 'СВОБОДНЫЙ ВЫЕЗД / КАРТА' : 'ОНЛАЙН-ЗАЕЗД / КАРТА';
    $('#mp-map-title').textContent = tracks.find(track => track.id === race.track.id)?.name || 'Маршрут';
    $('#mp-map-count').textContent = `${mpFormatCount(players.length)} на маршруте`;
    $('#mp-map-hint').textContent = isFree
      ? 'Клик или касание — поставить метку и телепортироваться'
      : 'Карта только для просмотра. Телепорт доступен в свободном выезде.';
    const list = $('#mp-map-players');
    list.textContent = '';
    for (const player of players) {
      list.append(mpChip(player.name, player.color, player.self ? 'ТЫ' : isFree ? 'НА МАРШРУТЕ' : 'В ЗАЕЗДЕ', !!player.self));
    }
  }
  function openOnlineMap() {
    if (!racing || !race || !isOnlineMode() || race.state === 'finished' || currentModal === 'mpmap') return;
    paused = true; clearControls(); audio.update(null, 0);
    openModal('mpmap');
    mpUpdateOnlineMap();
    requestAnimationFrame(() => { if (currentModal === 'mpmap') mpUpdateOnlineMap(); });
  }
  function mpMapSelect(world) {
    if (!racing || race?.mode !== 'free' || !world) return;
    const moved = race.teleport(world.x, world.y);
    if (!moved) return;
    mp.free.marker = { x: moved.x, y: moved.y };
    mpSendState(true, true);
    audio.play('click');
    closeModal(false);
    toast('Метка поставлена. Машина перенесена на маршрут.');
  }

  function setPromoStatus(message, isError = false) {
    const el = $('#promo-status');
    el.textContent = message;
    el.classList.toggle('error', isError);
    el.hidden = !message;
  }
  function renderPromos() {
    const promos = window.NDPromos;
    if (!promos) return;
    const redeemed = promos.ensureList(save);
    $('#promo-redeemed-count').textContent = `${redeemed.length} / ${promos.list.length}`;
    $('#promo-total-count').textContent = String(promos.list.length);
    const grid = $('#promo-grid');
    grid.textContent = '';
    for (const item of promos.list) {
      const used = redeemed.includes(item.code);
      const card = document.createElement('article');
      card.className = used ? 'promo-card used' : 'promo-card';
      const top = document.createElement('div');
      top.className = 'promo-card-top';
      const code = document.createElement('span');
      code.className = 'promo-code';
      code.textContent = item.code;
      const badge = document.createElement('span');
      badge.className = 'promo-badge';
      badge.textContent = used ? 'АКТИВИРОВАН' : item.type === 'car' ? 'МАШИНА' : item.type === 'bundle' ? 'НАБОР' : 'КРЕДИТЫ';
      top.append(code, badge);
      const title = document.createElement('h3');
      title.textContent = item.title;
      const desc = document.createElement('p');
      desc.textContent = item.description;
      const actions = document.createElement('div');
      actions.className = 'promo-card-actions';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = used ? 'button button-outline' : 'button button-lime';
      btn.disabled = used;
      btn.textContent = used ? 'ИСПОЛЬЗОВАН' : 'АКТИВИРОВАТЬ';
      if (!used) btn.addEventListener('click', () => activatePromo(item.code));
      actions.append(btn);
      card.append(top, title, desc, actions);
      grid.append(card);
    }
  }
  function activatePromo(rawCode) {
    const promos = window.NDPromos;
    if (!promos) return;
    const result = promos.redeem(save, rawCode, cars);
    if (!result.ok) {
      setPromoStatus(result.message, true);
      toast(result.message, true);
      return;
    }
    persist();
    refreshMenus();
    $('#promo-input').value = '';
    setPromoStatus(result.message, false);
    toast(result.message);
  }
  $('#promo-form').addEventListener('submit', event => {
    event.preventDefault();
    unlockAudio();
    audio.play('click');
    activatePromo($('#promo-input').value);
  });

  // A small read-only diagnostics API makes the shipped build inspectable.
  window.Yoruline=window.NeonDrift=Object.freeze({
    version:APP_VERSION,
    getState:()=>({
      page:currentPage,racing,paused,modal:currentModal,track:save.selectedTrack,car:save.selectedCar,credits:save.credits,storageAvailable,hud:race?.getHUD()||null,
      multiplayer:{
        status:mp.status, endpoint:mp.endpoint, connected:!!mp.client?.connected, id:mp.client?.clientId||null,
        queue:mp.queue?{...mp.queue}:null, counts:{...mp.counts}, total:mp.total, online:mp.online,
        free:{inGame:mp.free.inGame,roomTrack:mp.free.roomTrack,trackId:mp.free.trackId,marker:mp.free.marker?{...mp.free.marker}:null,players:mp.free.players.length},
        race:mp.race?{roomId:mp.race.room?.id||null,you:mp.race.you||null,active:!!mp.race.active,sentFinish:!!mp.race.sentFinish,results:mp.race.results?mp.race.results.standings:null}:null,
        remotes:racing&&race?.remotes?race.remotes.map(r=>({id:r.id,name:r.name,x:r.x,y:r.y,finished:!!r.finished})):[]
      }
    })
  });
  mpInit();
  applySettings();refreshMenus();refreshDemo();requestAnimationFrame(frame);
  showStartupNotice();
  if(migratedFromV1){persist();setTimeout(()=>toast('Гараж обновлён: машины перенесены, кредиты ×10.' + (backupSucceeded ? ' Копия старого прогресса сохранена.' : ' Экспортируй гараж для резервной копии.')),900);}
  if(migratedFromV2){persist();setTimeout(()=>toast('Гараж обновлён. Купленные детали и моторы сохранены; кейсы выдаются за финиш.'),900);}
  if(!storageAvailable)setTimeout(()=>toast('Сохранение недоступно. Используй экспорт прогресса.',true),1000);
})();
