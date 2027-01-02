/*! YORULINE | Made by bal1st1k */
/* Online hub WebSocket client and the shared route map canvas. */
(function (root) {
  'use strict';

  // Set this to the deployed wss:// URL (for example wss://yoruline-online.onrender.com/ws)
  // to make GitHub Pages builds connect without asking the player for a server.
  const PRODUCTION_ENDPOINT = 'wss://yoruline-online.onrender.com/ws';
  const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
  const DEFAULT_CONFIG = Object.freeze({ minPlayers: 2, maxPlayers: 4, powerWindow: 0.15, fillDelayMs: 2500, countdownMs: 3500 });
  const PALETTE = ['#ff6a93', '#f4d67d', '#7ba9ff', '#83f5cf', '#f7ba72', '#c9a1ff', '#ff9f6e', '#7fd8ff'];

  function normalizeEndpoint(value, base) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw) return '';
    const fallback = base || (typeof location !== 'undefined' ? location.href : undefined);
    try {
      let candidate = raw;
      if (candidate.startsWith('/')) {
        const url = new URL(candidate, fallback);
        url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
        return url.href;
      }
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
        const local = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/i.test(candidate) || /^[^/]+:\d+(?:\/|$)/.test(candidate);
        candidate = (local ? 'ws://' : 'wss://') + candidate;
      }
      const url = new URL(candidate, fallback);
      if (url.protocol === 'http:') url.protocol = 'ws:';
      else if (url.protocol === 'https:') url.protocol = 'wss:';
      if (url.protocol !== 'ws:' && url.protocol !== 'wss:') return '';
      if (!url.pathname || url.pathname === '/') url.pathname = '/ws';
      return url.href;
    } catch (_) { return ''; }
  }

  function resolveEndpoint(options = {}) {
    const loc = typeof location !== 'undefined' ? location : { search: '', origin: '', hostname: '', protocol: '' };
    const search = options.search !== undefined ? options.search : loc.search;
    const origin = options.origin !== undefined ? options.origin : (loc.origin || '');
    const hostname = options.hostname !== undefined ? options.hostname : (loc.hostname || '');
    const base = origin ? origin + '/' : undefined;
    const query = new URLSearchParams(search || '').get('mp') || '';
    const override = options.override !== undefined ? options.override : (root.ND_MULTIPLAYER_URL || '');
    for (const candidate of [query, override, options.stored || '']) {
      const resolved = normalizeEndpoint(candidate, base);
      if (resolved) return resolved;
    }
    const protocol = options.protocol !== undefined ? options.protocol : loc.protocol;
    if (hostname && (LOCAL_HOSTS.has(hostname) || hostname.endsWith('.local'))) return normalizeEndpoint('/ws', base);
    const hostedStatic = !hostname || hostname.endsWith('.github.io') || hostname.endsWith('.githubusercontent.com') || protocol === 'file:';
    if (hostedStatic) return PRODUCTION_ENDPOINT ? normalizeEndpoint(PRODUCTION_ENDPOINT, base) : '';
    return origin ? normalizeEndpoint('/ws', base) : '';
  }

  function remoteColor(id) {
    const text = String(id || '');
    let hash = 0;
    for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
    return PALETTE[hash % PALETTE.length];
  }

  class Client {
    constructor(options = {}) {
      this.onEvent = typeof options.onEvent === 'function' ? options.onEvent : () => {};
      this.onStatus = typeof options.onStatus === 'function' ? options.onStatus : () => {};
      this.WebSocketImpl = options.WebSocket || root.WebSocket || null;
      this.retryDelays = Array.isArray(options.retryDelays) ? options.retryDelays : [1000, 2000, 4000];
      this.wantConnected = false;
      this.socket = null;
      this.endpoint = '';
      this.status = 'offline';
      this.statusDetail = '';
      this.clientId = null;
      this.profile = null;
      this.lastError = '';
      this.retryIndex = 0;
      this.retryTimer = null;
      this._pending = null;
    }

    get connected() { return this.status === 'connected' && !!this.socket && this.socket.readyState === 1; }

    _setStatus(state, detail = '') {
      const changed = this.status !== state || this.statusDetail !== detail;
      this.status = state;
      this.statusDetail = detail;
      if (changed) {
        try { this.onStatus({ state, detail, endpoint: this.endpoint, id: this.clientId }); } catch (_) { /* UI callback */ }
      }
    }

    _settle(result) {
      const pending = this._pending;
      this._pending = null;
      if (pending) pending.resolve(result);
    }

    _clearRetry() {
      if (this.retryTimer) { clearTimeout(this.retryTimer); this.retryTimer = null; }
    }

    connect(endpoint) {
      const url = normalizeEndpoint(endpoint);
      if (!this.WebSocketImpl) { this._setStatus('error', 'Браузер не поддерживает WebSocket.'); return Promise.resolve(false); }
      if (!url) { this._setStatus('error', 'Не указан адрес WebSocket-сервера.'); return Promise.resolve(false); }
      if (this.socket && this.endpoint === url && ['connecting', 'connected', 'reconnecting'].includes(this.status)) {
        return this._pending ? this._pending.promise : Promise.resolve(this.connected);
      }
      this._clearRetry();
      if (this.socket) {
        const old = this.socket;
        this.socket = null;
        try { old.close(1000, 'switch'); } catch (_) { /* already closed */ }
      }
      if (this._pending) {
        const previous = this._pending;
        this._pending = null;
        previous.resolve(false);
      }
      this.endpoint = url;
      this.wantConnected = true;
      this.retryIndex = 0;
      this.lastError = '';
      let resolve;
      const promise = new Promise(done => { resolve = done; });
      this._pending = { promise, resolve };
      this._openSocket(false);
      return promise;
    }

    _openSocket(retrying) {
      if (!this.wantConnected) return;
      this._setStatus(retrying ? 'reconnecting' : 'connecting', retrying ? `Повторная попытка ${this.retryIndex} из ${this.retryDelays.length}` : '');
      let socket;
      try { socket = new this.WebSocketImpl(this.endpoint); }
      catch (error) { this.lastError = error?.message || 'Ошибка WebSocket.'; this._scheduleRetry(); return; }
      this.socket = socket;
      let opened = false;
      socket.onopen = () => {
        if (this.socket !== socket) return;
        opened = true;
        this.retryIndex = 0;
        this.lastError = '';
        this._setStatus('connected');
        if (this.profile) this.send({ type: 'hello', ...this.profile });
        this._settle(true);
      };
      socket.onmessage = event => {
        if (this.socket !== socket) return;
        let data;
        try { data = JSON.parse(String(event.data)); } catch (_) { return; }
        if (!data || typeof data !== 'object' || Array.isArray(data)) return;
        if (data.type === 'welcome' && typeof data.id === 'string') this.clientId = data.id;
        try { this.onEvent(data); } catch (error) { if (root.console) root.console.error(error); }
      };
      socket.onerror = () => { if (this.socket === socket) this.lastError = 'Ошибка соединения с сервером.'; };
      socket.onclose = () => {
        if (this.socket !== socket) return;
        this.socket = null;
        if (!opened) this.lastError = this.lastError || 'Сервер недоступен.';
        if (!this.wantConnected) { this._setStatus('offline'); this._settle(false); return; }
        this._scheduleRetry();
      };
    }

    _scheduleRetry() {
      this._clearRetry();
      if (!this.wantConnected) return;
      if (this.retryIndex >= this.retryDelays.length) {
        this.wantConnected = false;
        this._setStatus('error', this.lastError || 'Не удалось подключиться к серверу.');
        this._settle(false);
        return;
      }
      const delay = this.retryDelays[this.retryIndex++];
      this._setStatus('reconnecting', `Повтор через ${(Math.max(100, delay) / 1000).toFixed(1).replace('.', ',')} с`);
      this.retryTimer = setTimeout(() => {
        this.retryTimer = null;
        if (this.wantConnected) this._openSocket(true);
      }, delay);
    }

    disconnect() {
      this.wantConnected = false;
      this._clearRetry();
      const socket = this.socket;
      this.socket = null;
      if (socket) { try { socket.close(1000, 'client'); } catch (_) { /* already closed */ } }
      this._setStatus('offline');
      this._settle(false);
    }

    send(message) {
      if (!this.connected || !message || typeof message !== 'object') return false;
      try { this.socket.send(JSON.stringify(message)); return true; }
      catch (_) { this.lastError = 'Не удалось отправить данные.'; return false; }
    }

    setProfile(profile) {
      if (!profile || typeof profile !== 'object') return;
      const next = { ...profile };
      const changed = JSON.stringify(next) !== JSON.stringify(this.profile);
      this.profile = next;
      if (changed && this.connected) this.send({ type: 'hello', ...next });
    }

    queue(payload) { return this.send({ ...payload, type: 'queue' }); }
    cancelQueue() { return this.send({ type: 'cancelQueue' }); }
    joinFree(payload) { return this.send({ ...payload, type: 'joinFree' }); }
    leaveFree() { return this.send({ type: 'leaveFree' }); }
    sendState(state) { return this.send({ ...state, type: 'state' }); }
    finish(payload) { return this.send({ ...payload, type: 'finish' }); }
    leaveRace() { return this.send({ type: 'leaveRace' }); }
  }

  class RouteMapView {
    constructor(canvas, options = {}) {
      this.canvas = canvas || null;
      this.ctx = this.canvas && typeof this.canvas.getContext === 'function' ? this.canvas.getContext('2d') : null;
      this.track = null;
      this.players = [];
      this.marker = null;
      this.selfId = options.selfId || null;
      this.interactive = options.interactive === true;
      this.onSelect = typeof options.onSelect === 'function' ? options.onSelect : null;
      this._metrics = null;
      this._pointer = event => {
        if (!this.interactive || !this.onSelect || !this.track) return;
        const world = this.toWorld(event.clientX, event.clientY);
        if (!world) return;
        if (typeof event.preventDefault === 'function') event.preventDefault();
        this.onSelect(world, event);
      };
      if (this.canvas && typeof this.canvas.addEventListener === 'function') {
        this.canvas.addEventListener('pointerdown', this._pointer);
      }
      this._resize = () => this.draw();
      if (typeof root.addEventListener === 'function') root.addEventListener('resize', this._resize);
      if (this.canvas && typeof root.ResizeObserver === 'function') {
        this._observer = new root.ResizeObserver(() => this.draw());
        this._observer.observe(this.canvas);
      }
    }

    setInteractive(interactive) {
      this.interactive = !!interactive;
      if (this.canvas && this.canvas.style) this.canvas.style.cursor = this.interactive ? 'crosshair' : 'default';
      return this;
    }

    setTrack(track) { this.track = track || null; return this; }
    setPlayers(players, selfId = this.selfId) { this.players = Array.isArray(players) ? players : []; this.selfId = selfId; return this; }
    setMarker(marker) { this.marker = marker && Number.isFinite(marker.x) && Number.isFinite(marker.y) ? { x: marker.x, y: marker.y } : null; return this; }

    _size() {
      if (!this.canvas) return null;
      const rect = typeof this.canvas.getBoundingClientRect === 'function' ? this.canvas.getBoundingClientRect() : null;
      const w = Math.round((rect && rect.width) || this.canvas.clientWidth || 0);
      const h = Math.round((rect && rect.height) || this.canvas.clientHeight || 0);
      if (w < 2 || h < 2) return null;
      return { w, h };
    }

    _measure() {
      if (!this.track) return null;
      const size = this._size();
      if (!size) return null;
      const points = Array.isArray(this.track.points) ? this.track.points : [];
      let b = this.track.bounds;
      if (!b || !Number.isFinite(b.minX) || !Number.isFinite(b.maxX)) {
        b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
        for (const point of points) {
          if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) continue;
          b.minX = Math.min(b.minX, point.x); b.maxX = Math.max(b.maxX, point.x);
          b.minY = Math.min(b.minY, point.y); b.maxY = Math.max(b.maxY, point.y);
        }
      }
      if (![b.minX, b.maxX, b.minY, b.maxY].every(Number.isFinite)) return null;
      const pad = Math.max(20, Math.min(size.w, size.h) * 0.075);
      const spanX = Math.max(1, b.maxX - b.minX), spanY = Math.max(1, b.maxY - b.minY);
      const scale = Math.min((size.w - pad * 2) / spanX, (size.h - pad * 2) / spanY);
      return {
        w: size.w, h: size.h, pad, scale,
        cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2
      };
    }

    toScreen(x, y) {
      const m = this._measure();
      if (!m || !Number.isFinite(x) || !Number.isFinite(y)) return null;
      return { x: m.w / 2 + (x - m.cx) * m.scale, y: m.h / 2 + (y - m.cy) * m.scale };
    }

    toWorld(clientX, clientY) {
      const m = this._measure();
      if (!m || !this.canvas) return null;
      const rect = typeof this.canvas.getBoundingClientRect === 'function' ? this.canvas.getBoundingClientRect() : null;
      if (!rect) return null;
      return {
        x: m.cx + (Number(clientX) - rect.left - m.w / 2) / m.scale,
        y: m.cy + (Number(clientY) - rect.top - m.h / 2) / m.scale
      };
    }

    draw() {
      if (!this.canvas || !this.ctx) return this;
      const m = this._measure();
      if (!m) return this;
      this._metrics = m;
      const ctx = this.ctx, w = m.w, h = m.h;
      const dpr = Math.min(root.devicePixelRatio || 1, 2);
      const pixelW = Math.round(w * dpr), pixelH = Math.round(h * dpr);
      if (this.canvas.width !== pixelW || this.canvas.height !== pixelH) {
        this.canvas.width = pixelW; this.canvas.height = pixelH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const backdrop = ctx.createLinearGradient ? ctx.createLinearGradient(0, 0, w, h) : null;
      if (backdrop) { backdrop.addColorStop(0, '#101a20'); backdrop.addColorStop(1, '#0a1116'); ctx.fillStyle = backdrop; }
      else ctx.fillStyle = '#0d151a';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.strokeStyle = 'rgba(170,205,205,.055)';
      ctx.lineWidth = 1;
      const grid = 44;
      ctx.beginPath();
      for (let x = (w % grid) / 2; x < w; x += grid) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, h); }
      for (let y = (h % grid) / 2; y < h; y += grid) { ctx.moveTo(0, y + .5); ctx.lineTo(w, y + .5); }
      ctx.stroke();
      ctx.restore();

      const track = this.track, accent = track.accent || '#83f5cf';
      const sx = x => w / 2 + (x - m.cx) * m.scale;
      const sy = y => h / 2 + (y - m.cy) * m.scale;
      const rawPoints = Array.isArray(track.points) ? track.points : [];
      const step = Math.max(1, Math.ceil(rawPoints.length / 620));
      const route = [];
      for (let i = 0; i < rawPoints.length; i += step) {
        const p = rawPoints[i];
        if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) route.push({ x: sx(p.x), y: sy(p.y) });
      }
      const last = rawPoints[rawPoints.length - 1];
      if (last && Number.isFinite(last.x) && route.length && (rawPoints.length - 1) % step !== 0) {
        route.push({ x: sx(last.x), y: sy(last.y) });
      }
      const closed = false;
      if (route.length > 1) {
        ctx.save();
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        const trace = () => {
          ctx.beginPath();
          ctx.moveTo(route[0].x, route[0].y);
          for (let i = 1; i < route.length; i++) ctx.lineTo(route[i].x, route[i].y);
          if (closed) ctx.closePath();
        };
        const roadWidth = Math.max(6, Math.min(15, (Number(track.width) || 110) * m.scale));
        trace();
        ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = roadWidth + 7; ctx.stroke();
        trace();
        ctx.strokeStyle = 'rgba(131,245,207,.16)'; ctx.lineWidth = roadWidth + 3; ctx.stroke();
        trace();
        ctx.strokeStyle = '#22343c'; ctx.lineWidth = roadWidth; ctx.stroke();
        trace();
        ctx.strokeStyle = '#0b141a'; ctx.lineWidth = Math.max(2, roadWidth - 4); ctx.stroke();
        trace();
        ctx.setLineDash([Math.max(4, roadWidth * .38), Math.max(5, roadWidth * .32)]);
        ctx.strokeStyle = accent; ctx.globalAlpha = .55; ctx.lineWidth = 1.25; ctx.stroke();
        ctx.restore();
      }

      const tag = (text, x, y, color) => {
        ctx.save();
        ctx.font = '700 10px Consolas, "Courier New", monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const width = ctx.measureText(text).width + 14;
        const tx = Math.max(width / 2 + 4, Math.min(w - width / 2 - 4, x));
        const ty = Math.max(12, Math.min(h - 12, y));
        ctx.fillStyle = 'rgba(7,12,17,.86)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(tx - width / 2, ty - 9, width, 18, 5);
        else ctx.rect(tx - width / 2, ty - 9, width, 18);
        ctx.fill();
        ctx.strokeStyle = color; ctx.globalAlpha = .62; ctx.lineWidth = 1; ctx.stroke();
        ctx.globalAlpha = 1; ctx.fillStyle = color; ctx.fillText(text, tx, ty + .5);
        ctx.restore();
      };

      const start = track.start || rawPoints[0];
      if (start && Number.isFinite(start.x)) {
        const x = sx(start.x), y = sy(start.y);
        ctx.save();
        ctx.fillStyle = '#d4ff42'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(212,255,66,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        tag(closed ? 'СТАРТ / ФИНИШ' : 'СТАРТ', x, y - 21, '#d4ff42');
      }
      if (!closed) {
        const finish = track.finish || rawPoints[rawPoints.length - 1];
        if (finish && Number.isFinite(finish.x)) {
          const x = sx(finish.x), y = sy(finish.y);
          ctx.save();
          ctx.fillStyle = '#ff5691'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,86,145,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
          tag('ФИНИШ', x, y + 21, '#ff7ba8');
        }
      }

      const marker = this.marker;
      if (marker) {
        const mx = sx(marker.x), my = sy(marker.y);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,86,145,.7)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(mx, my, 13, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#ff5691'; ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(mx, my, 2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        tag('МЕТКА', mx, my - 24, '#ff86ac');
      }

      const players = this.players.filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y));
      let selfDrawn = null;
      for (const player of players) {
        if (player.self || (this.selfId && player.id === this.selfId)) { selfDrawn = player; continue; }
        const x = sx(player.x), y = sy(player.y);
        const color = player.color || remoteColor(player.id);
        ctx.save();
        ctx.fillStyle = 'rgba(4,9,13,.75)'; ctx.beginPath(); ctx.arc(x, y + 1, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
        if (player.name) tag(String(player.name).slice(0, 16), x, y - 17, '#dfece5');
      }
      if (selfDrawn) {
        const x = sx(selfDrawn.x), y = sy(selfDrawn.y);
        ctx.save();
        ctx.fillStyle = 'rgba(212,255,66,.16)'; ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(212,255,66,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke();
        ctx.translate(x, y); ctx.rotate(Number(selfDrawn.angle) || 0);
        ctx.fillStyle = '#d4ff42'; ctx.strokeStyle = '#101a12'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, -6.5); ctx.lineTo(-3.5, 0); ctx.lineTo(-7, 6.5); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
        tag('ТЫ', x, y + 23, '#d4ff42');
      }
      return this;
    }

    destroy() {
      if (typeof root.removeEventListener === 'function') root.removeEventListener('resize', this._resize);
      if (this._observer) { this._observer.disconnect(); this._observer = null; }
      if (this.canvas && typeof this.canvas.removeEventListener === 'function') this.canvas.removeEventListener('pointerdown', this._pointer);
    }
  }

  root.NDMultiplayer = { Client, RouteMapView, resolveEndpoint, normalizeEndpoint, remoteColor, DEFAULT_CONFIG };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.NDMultiplayer;
})(typeof globalThis !== 'undefined' ? globalThis : this);
