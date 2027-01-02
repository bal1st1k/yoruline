/*! YORULINE | Made by bal1st1k */
'use strict';

// Zero-dependency WebSocket multiplayer hub: race matchmaking by track, weather
// and power-to-weight, plus per-route free-roam rooms with 15 Hz state relay.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME_BYTES = 32 * 1024;

function loadTrackIds() {
  const ids = new Set();
  try {
    const sandbox = {};
    const source = fs.readFileSync(path.join(__dirname, 'js', 'tracks.js'), 'utf8');
    vm.runInNewContext(source, sandbox, { filename: 'tracks.js' });
    if (Array.isArray(sandbox.NDTracks)) {
      for (const track of sandbox.NDTracks) if (track && typeof track.id === 'string') ids.add(track.id);
    }
  } catch (_) { /* Without tracks.js there are no valid routes. */ }
  return ids;
}

const TRACK_IDS = loadTrackIds();

function clampNumber(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : null;
}

function sanitizeName(value, fallback) {
  const clean = String(value ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20);
  return clean || fallback;
}

function sanitizeId(value, pattern) {
  return typeof value === 'string' && pattern.test(value) ? value : null;
}

function encodeFrame(opcode, payload, fin = true) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload || '');
  const length = data.length;
  let header;
  if (length < 126) {
    header = Buffer.alloc(2);
    header[1] = length;
  } else if (length < 65536) {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(length, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(length), 2);
  }
  header[0] = (fin ? 0x80 : 0) | (opcode & 0x0f);
  return Buffer.concat([header, data]);
}

class WSConnection {
  constructor(socket) {
    this.socket = socket;
    this.buffer = Buffer.alloc(0);
    this.fragments = null;
    this.closed = false;
    this.handlers = { message: [], close: [], pong: [] };
    this._alive = true;
    socket.setNoDelay?.(true);
    socket.on('data', chunk => {
      if (this.closed) return;
      this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;
      this._drain();
    });
    const finish = () => {
      if (this.closed) return;
      this.closed = true;
      this._emit('close');
    };
    socket.on('close', finish);
    socket.on('error', finish);
    socket.on('end', finish);
  }

  on(event, handler) { this.handlers[event]?.push(handler); return this; }
  _emit(event, ...args) { for (const handler of this.handlers[event] || []) handler(...args); }

  sendObject(object) {
    if (this.closed || this.socket.destroyed) return false;
    try {
      this.socket.write(encodeFrame(0x1, Buffer.from(JSON.stringify(object), 'utf8')));
      return true;
    } catch (_) { this.terminate(); return false; }
  }

  ping() {
    if (this.closed || this.socket.destroyed) return;
    try { this.socket.write(encodeFrame(0x9, Buffer.alloc(0))); } catch (_) { this.terminate(); }
  }

  close(code = 1000, reason = '') {
    if (this.closed) return;
    const reasonBytes = Buffer.from(String(reason).slice(0, 100), 'utf8');
    const payload = Buffer.alloc(2 + reasonBytes.length);
    payload.writeUInt16BE(code, 0);
    reasonBytes.copy(payload, 2);
    try { this.socket.end(encodeFrame(0x8, payload)); } catch (_) { this.socket.destroy(); }
    this.closed = true;
    this._emit('close');
  }

  terminate() {
    if (!this.closed) { this.closed = true; this._emit('close'); }
    try { this.socket.destroy(); } catch (_) { /* already gone */ }
  }

  _fail(code = 1002) {
    this.close(code);
    setTimeout(() => { try { this.socket.destroy(); } catch (_) {} }, 50).unref?.();
  }

  _drain() {
    while (!this.closed && this.buffer.length >= 2) {
      const first = this.buffer[0], second = this.buffer[1];
      const fin = (first & 0x80) !== 0, opcode = first & 0x0f;
      const masked = (second & 0x80) !== 0;
      let length = second & 0x7f, offset = 2;
      if (first & 0x70) return this._fail(1002);
      if (length === 126) {
        if (this.buffer.length < 4) return;
        length = this.buffer.readUInt16BE(2); offset = 4;
      } else if (length === 127) {
        if (this.buffer.length < 10) return;
        const big = this.buffer.readBigUInt64BE(2);
        if (big > BigInt(MAX_FRAME_BYTES)) return this._fail(1009);
        length = Number(big); offset = 10;
      }
      const control = opcode >= 0x8;
      if (control && (!fin || length > 125)) return this._fail(1002);
      if (length > MAX_FRAME_BYTES) return this._fail(1009);
      const maskOffset = offset;
      if (masked) offset += 4;
      const total = offset + length;
      if (this.buffer.length < total) return;
      if (!masked) return this._fail(1002);
      const mask = this.buffer.subarray(maskOffset, maskOffset + 4);
      const payload = Buffer.allocUnsafe(length);
      for (let i = 0; i < length; i++) payload[i] = this.buffer[offset + i] ^ mask[i & 3];
      this.buffer = this.buffer.subarray(total);
      this._frame(fin, opcode, payload);
    }
  }

  _frame(fin, opcode, payload) {
    if (opcode === 0x8) { this.close(1000); return; }
    if (opcode === 0x9) {
      if (!this.closed) { try { this.socket.write(encodeFrame(0xA, payload)); } catch (_) { this.terminate(); } }
      return;
    }
    if (opcode === 0xA) { this._emit('pong'); return; }
    if (opcode === 0x1 || opcode === 0x2) {
      if (this.fragments) return this._fail(1002);
      if (fin) { if (opcode === 0x1) this._emit('message', payload.toString('utf8')); return; }
      this.fragments = { opcode, chunks: [payload], length: payload.length };
      return;
    }
    if (opcode === 0x0) {
      if (!this.fragments) return this._fail(1002);
      this.fragments.chunks.push(payload);
      this.fragments.length += payload.length;
      if (this.fragments.length > MAX_FRAME_BYTES) return this._fail(1009);
      if (fin) {
        const whole = Buffer.concat(this.fragments.chunks);
        const type = this.fragments.opcode;
        this.fragments = null;
        if (type === 0x1) this._emit('message', whole.toString('utf8'));
      }
      return;
    }
    this._fail(1002);
  }
}

function attachMultiplayer(server, options = {}) {
  const hub = new GameHub(options);
  server.on('upgrade', (request, socket, head) => {
    socket.on('error', () => {});
    let pathname = '';
    try { pathname = new URL(request.url, 'http://localhost').pathname; } catch (_) {}
    if (pathname !== '/ws') {
      try { socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n'); } catch (_) {}
      socket.destroy();
      return;
    }
    const key = request.headers['sec-websocket-key'];
    const upgrade = String(request.headers.upgrade || '').toLowerCase();
    if (upgrade !== 'websocket' || typeof key !== 'string' || request.headers['sec-websocket-version'] !== '13') {
      try { socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); } catch (_) {}
      socket.destroy();
      return;
    }
    const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
    );
    const connection = new WSConnection(socket);
    hub.attach(connection);
  });
  server.on('close', () => hub.destroy());
  server.multiplayer = hub;
  return hub;
}

class GameHub {
  constructor(options = {}) {
    this.now = options.now || Date.now;
    this.random = options.random || Math.random;
    this.minPlayers = options.minPlayers ?? 2;
    this.maxPlayers = options.maxPlayers ?? 4;
    this.powerWindow = options.powerWindow ?? 0.15;
    this.fillDelayMs = options.fillDelayMs ?? 2500;
    this.countdownMs = options.countdownMs ?? 3500;
    this.resultsGraceMs = options.resultsGraceMs ?? 12000;
    this.raceMaxMs = options.raceMaxMs ?? 15 * 60 * 1000;
    this.queueTimeoutMs = options.queueTimeoutMs ?? 180000;
    this.minStateIntervalMs = options.minStateIntervalMs ?? 25;
    this.tickMs = options.tickMs ?? 250;
    this.wsPingMs = options.wsPingMs ?? 10000;
    this.maxMessageChars = options.maxMessageChars ?? 8192;
    this.clientSeq = 0;
    this.roomSeq = 0;
    this.clients = new Map();
    this.queue = [];
    this.freeRooms = new Map();
    this.raceRooms = new Map();
    this.lastCountsKey = '';
    this.lastPingAt = this.now();
    this.timer = setInterval(() => this.tick(), this.tickMs);
    this.timer.unref?.();
  }

  destroy() {
    clearInterval(this.timer);
    for (const room of this.raceRooms.values()) if (room.resultsTimer) clearTimeout(room.resultsTimer);
    for (const client of [...this.clients.values()]) client.conn.terminate();
    this.clients.clear();
    this.queue.length = 0;
    this.freeRooms.clear();
    this.raceRooms.clear();
  }

  attach(connection) {
    const id = 'p' + (++this.clientSeq).toString(36) + crypto.randomBytes(3).toString('hex');
    const client = {
      id, conn: connection, name: 'Игрок-' + id.slice(-3), carId: 'ae85', paint: null, hp: 0, hpt: 0,
      queue: null, freeTrack: null, raceRoom: null, lastState: null, lastStateAt: -Infinity,
      pingOutstanding: false, sessionId: null, joinedAt: this.now()
    };
    this.clients.set(id, client);
    connection.on('message', raw => this.handleRaw(client, raw));
    connection.on('pong', () => this.handlePong(client));
    connection.on('close', () => this.removeClient(client));
    const now = this.now();
    this.send(client, {
      type: 'welcome', protocol: 1, id, now, name: client.name,
      config: {
        minPlayers: this.minPlayers, maxPlayers: this.maxPlayers, powerWindow: this.powerWindow,
        fillDelayMs: this.fillDelayMs, countdownMs: this.countdownMs
      }
    });
    this.broadcastCounts();
    return client;
  }

  removeClient(client) {
    if (!this.clients.has(client.id)) return;
    this.clients.delete(client.id);
    if (client.queue) this.removeQueue(client, true);
    if (client.raceRoom) this.leaveRace(client);
    if (client.freeTrack) this.leaveFree(client);
    this.broadcastCounts();
  }

  send(client, message) {
    if (!client || !this.clients.has(client.id)) return false;
    return client.conn.sendObject(message);
  }

  broadcastQueueStatus() {
    const now = this.now();
    const sorted = [...this.queue].sort((a, b) => a.joinedAt - b.joinedAt);
    for (const entry of sorted) {
      const compatible = sorted.filter(other =>
        other.track === entry.track && other.weather === entry.weather &&
        Math.abs(other.hpt - entry.hpt) / Math.max(1, entry.hpt, other.hpt) <= this.powerWindow + 1e-9
      ).sort((a, b) =>
        Math.abs(a.hpt - entry.hpt) - Math.abs(b.hpt - entry.hpt) || a.joinedAt - b.joinedAt
      );
      const group = Math.min(this.maxPlayers, compatible.length);
      this.send(entry.client, {
        type: 'queueStatus', track: entry.track, weather: entry.weather, hpt: entry.hpt,
        group, waiting: sorted.length, since: entry.joinedAt, now,
        players: compatible.slice(0, this.maxPlayers).map(item => ({
          id: item.client.id, name: item.client.name, self: item.client === entry.client
        }))
      });
    }
  }

  removeQueue(client, notify = false, reason = 'cancelled') {
    if (!client.queue) return false;
    this.queue = this.queue.filter(entry => entry !== client.queue);
    client.queue = null;
    if (notify) this.send(client, { type: 'queueLeft', reason });
    return true;
  }

  updateProfile(client, msg) {
    if (typeof msg.name === 'string') client.name = sanitizeName(msg.name, 'Игрок-' + client.id.slice(-3));
    const carId = sanitizeId(msg.carId, /^[a-z0-9-]{1,32}$/);
    if (carId) client.carId = carId;
    if (msg.paint === null || msg.paint === undefined || msg.paint === '') client.paint = null;
    else client.paint = sanitizeId(msg.paint, /^[A-Za-z0-9-]{1,16}$/);
    const hp = clampNumber(Number(msg.hp), 0, 5000);
    if (hp !== null) client.hp = Math.round(hp);
    const hpt = clampNumber(Number(msg.hpt), 0, 5000);
    if (hpt !== null) client.hpt = Math.round(hpt);
  }

  profile(client) {
    return { id: client.id, name: client.name, carId: client.carId, paint: client.paint, hp: client.hp, hpt: client.hpt };
  }

  handleRaw(client, raw) {
    if (typeof raw !== 'string' || raw.length > this.maxMessageChars * 2) return;
    let msg;
    try { msg = JSON.parse(raw); } catch (_) { return; }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;
    client.pingOutstanding = false;
    const type = typeof msg.type === 'string' ? msg.type : '';
    if (type === 'hello') {
      const sessionId = sanitizeId(msg.sessionId, /^[a-zA-Z0-9_-]{8,64}$/);
      if (sessionId) {
        for (const other of [...this.clients.values()]) {
          if (other !== client && other.sessionId === sessionId) {
            other.conn.terminate();
            this.removeClient(other);
          }
        }
        client.sessionId = sessionId;
      }
      this.updateProfile(client, msg);
      this.send(client, { type: 'hello', id: client.id, name: client.name, now: this.now() });
    } else if (type === 'ping') {
      this.send(client, { type: 'pong', t: clampNumber(Number(msg.t), 0, 1e14) ?? 0, now: this.now() });
    } else if (type === 'queue') {
      this.joinQueue(client, msg);
    } else if (type === 'cancelQueue') {
      if (this.removeQueue(client, false)) { this.send(client, { type: 'queueLeft', reason: 'cancelled' }); this.broadcastQueueStatus(); }
    } else if (type === 'joinFree') {
      this.joinFree(client, msg);
    } else if (type === 'leaveFree') {
      if (client.freeTrack) this.leaveFree(client);
    } else if (type === 'state') {
      this.handleState(client, msg);
    } else if (type === 'finish') {
      this.handleFinish(client, msg);
    } else if (type === 'leaveRace') {
      if (client.raceRoom) this.leaveRace(client);
    }
  }

  joinQueue(client, msg) {
    if (client.raceRoom) { this.send(client, { type: 'error', message: 'Сначала заверши онлайн-заезд.' }); return; }
    const track = sanitizeId(msg.track, /^[a-z0-9-]{1,32}$/);
    if (!track || !TRACK_IDS.has(track)) { this.send(client, { type: 'error', message: 'Неизвестный маршрут.' }); return; }
    const weather = ['dry', 'rain', 'fog'].includes(msg.weather) ? msg.weather : 'dry';
    const hpt = clampNumber(Number(msg.hpt), 20, 5000);
    if (hpt === null) { this.send(client, { type: 'error', message: 'Не удалось определить мощность машины.' }); return; }
    this.updateProfile(client, msg);
    this.removeQueue(client, false);
    if (client.freeTrack) this.leaveFree(client);
    const entry = { client, track, weather, hpt, joinedAt: this.now() };
    client.queue = entry;
    this.queue.push(entry);
    this.broadcastQueueStatus();
    this.tryMatch();
  }

  findMatch(now) {
    if (this.queue.length < this.minPlayers) return null;
    const sorted = [...this.queue].sort((a, b) => a.joinedAt - b.joinedAt);
    for (const anchor of sorted) {
      const compatible = sorted.filter(entry =>
        entry.track === anchor.track && entry.weather === anchor.weather &&
        Math.abs(entry.hpt - anchor.hpt) / Math.max(1, anchor.hpt, entry.hpt) <= this.powerWindow + 1e-9
      );
      const others = compatible.filter(entry => entry !== anchor).sort((a, b) =>
        Math.abs(a.hpt - anchor.hpt) - Math.abs(b.hpt - anchor.hpt) || a.joinedAt - b.joinedAt
      );
      const group = [anchor, ...others].slice(0, this.maxPlayers);
      if (group.length < this.minPlayers) continue;
      if (group.length >= this.maxPlayers || now - anchor.joinedAt >= this.fillDelayMs) return group;
    }
    return null;
  }

  tryMatch() {
    let guard = 0;
    while (guard++ < 8) {
      const group = this.findMatch(this.now());
      if (!group) break;
      this.startRace(group);
    }
  }

  startRace(group) {
    const members = new Set(group);
    this.queue = this.queue.filter(entry => !members.has(entry));
    for (const entry of group) {
      entry.client.queue = null;
      if (entry.client.freeTrack) this.leaveFree(entry.client);
    }
    const now = this.now();
    const id = 'r' + (++this.roomSeq);
    const room = {
      id, track: group[0].track, weather: group[0].weather,
      seed: Math.floor(this.random() * 1e9) + 1,
      startAt: now + this.countdownMs, createdAt: now, startedAt: now + this.countdownMs,
      players: group.map(entry => ({
        id: entry.client.id, name: entry.client.name, carId: entry.client.carId,
        paint: entry.client.paint, hp: entry.client.hp, hpt: Math.round(entry.hpt)
      })),
      clients: group.map(entry => entry.client),
      states: new Map(), reported: new Map(), finished: false, finishedAt: 0, resultsTimer: null
    };
    this.raceRooms.set(id, room);
    for (const client of room.clients) client.raceRoom = room;
    const payload = {
      id, track: room.track, weather: room.weather, seed: room.seed,
      startAt: room.startAt, now, players: room.players
    };
    for (const client of room.clients) {
      this.send(client, { type: 'raceStart', room: payload, you: client.id });
    }
    this.broadcastQueueStatus();
  }

  sanitizeState(msg) {
    const x = clampNumber(msg.x, -1e7, 1e7);
    const y = clampNumber(msg.y, -1e7, 1e7);
    const angle = clampNumber(msg.angle, -100, 100);
    if (x === null || y === null || angle === null) return null;
    const speed = clampNumber(msg.speed, -5000, 5000) ?? 0;
    const vx = clampNumber(msg.vx, -5000, 5000) ?? 0;
    const vy = clampNumber(msg.vy, -5000, 5000) ?? 0;
    const steer = clampNumber(msg.steer, -1, 1) ?? 0;
    const progress = clampNumber(msg.progress, 0, 1) ?? 0;
    const raceDistance = clampNumber(msg.raceDistance, 0, 1e9) ?? 0;
    const lap = Math.floor(clampNumber(msg.lap, 1, 999) ?? 1);
    const throttle = clampNumber(msg.throttle, 0, 1) ?? 0;
    return {
      x, y, angle, vx, vy, speed, steer, throttle, lap, progress, raceDistance,
      boosting: !!msg.boosting, drifting: !!msg.drifting, braking: !!msg.braking,
      finished: !!msg.finished, snap: !!msg.snap
    };
  }

  handleState(client, msg) {
    const now = this.now();
    if (now - client.lastStateAt < this.minStateIntervalMs) return;
    const state = this.sanitizeState(msg);
    if (!state) return;
    client.lastStateAt = now;
    client.lastState = state;
    if (client.raceRoom) {
      const room = client.raceRoom;
      if (room.finished) return;
      room.states.set(client.id, state);
      this.broadcastRoom(room, { type: 'peer', id: client.id, ...state }, client);
    } else if (client.freeTrack) {
      const room = this.freeRooms.get(client.freeTrack);
      if (!room || !room.has(client.id)) return;
      for (const other of room.values()) if (other !== client) this.send(other, { type: 'peer', id: client.id, ...state });
    }
  }

  broadcastRoom(room, message, except = null) {
    for (const client of room.clients) if (client !== except) this.send(client, message);
  }

  joinFree(client, msg) {
    if (client.raceRoom) { this.send(client, { type: 'error', message: 'Сначала заверши онлайн-заезд.' }); return; }
    const track = sanitizeId(msg.track, /^[a-z0-9-]{1,32}$/);
    if (!track || !TRACK_IDS.has(track)) { this.send(client, { type: 'error', message: 'Неизвестный маршрут.' }); return; }
    this.removeQueue(client, false);
    this.updateProfile(client, msg);
    if (client.freeTrack === track && this.freeRooms.get(track)?.has(client.id)) {
      this.sendFreeRoom(track);
      return;
    }
    if (client.freeTrack) this.leaveFree(client);
    let room = this.freeRooms.get(track);
    if (!room) { room = new Map(); this.freeRooms.set(track, room); }
    client.freeTrack = track;
    client.lastState = null;
    room.set(client.id, client);
    this.sendFreeRoom(track);
    this.broadcastCounts();
  }

  freePlayers(track) {
    const room = this.freeRooms.get(track);
    if (!room) return [];
    return [...room.values()].map(client => ({ ...this.profile(client), state: client.lastState }));
  }

  sendFreeRoom(track) {
    const room = this.freeRooms.get(track);
    if (!room) return;
    const players = this.freePlayers(track);
    for (const client of room.values()) this.send(client, { type: 'freeRoom', track, players });
  }

  leaveFree(client) {
    const track = client.freeTrack;
    if (!track) return;
    client.freeTrack = null;
    client.lastState = null;
    const room = this.freeRooms.get(track);
    if (!room) return;
    room.delete(client.id);
    if (room.size === 0) this.freeRooms.delete(track);
    else this.sendFreeRoom(track);
    this.broadcastCounts();
  }

  counts() {
    const counts = {};
    for (const [track, room] of this.freeRooms) if (room.size > 0) counts[track] = room.size;
    return counts;
  }

  sendCounts(client) {
    const counts = this.counts();
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
    this.send(client, { type: 'counts', counts, total, online: this.clients.size });
  }

  broadcastCounts() {
    const counts = this.counts();
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
    const online = this.clients.size;
    const key = JSON.stringify([counts, online]);
    if (key === this.lastCountsKey) return;
    this.lastCountsKey = key;
    for (const client of this.clients.values()) this.send(client, { type: 'counts', counts, total, online });
  }

  handleFinish(client, msg) {
    const room = client.raceRoom;
    if (!room || room.finished || room.reported.has(client.id)) return;
    const time = clampNumber(Number(msg.time), 0, 3600);
    if (time === null) return;
    const bestLap = clampNumber(Number(msg.bestLap), 0, 3600);
    const driftScore = Math.floor(clampNumber(Number(msg.driftScore), 0, 1e7) ?? 0);
    const raceDistance = clampNumber(Number(msg.raceDistance), 0, 1e9) ?? 0;
    room.reported.set(client.id, { id: client.id, time, bestLap: bestLap ?? time, driftScore, raceDistance });
    this.broadcastRoom(room, { type: 'peerFinish', id: client.id, time }, client);
    if (room.clients.length > 0 && room.clients.every(player => room.reported.has(player.id))) {
      this.finishRoom(room);
    } else if (!room.resultsTimer) {
      room.resultsTimer = setTimeout(() => this.finishRoom(room), this.resultsGraceMs);
      room.resultsTimer.unref?.();
    }
  }

  finishRoom(room) {
    if (room.finished) return;
    room.finished = true;
    room.finishedAt = this.now();
    if (room.resultsTimer) { clearTimeout(room.resultsTimer); room.resultsTimer = null; }
    const active = new Set(room.clients.map(client => client.id));
    const entries = room.players.filter(player => active.has(player.id)).map(player => {
      const report = room.reported.get(player.id);
      const state = room.states.get(player.id);
      return {
        id: player.id, name: player.name, carId: player.carId,
        finished: !!report, time: report ? report.time : null,
        bestLap: report ? report.bestLap : null, driftScore: report ? report.driftScore : 0,
        raceDistance: report ? report.raceDistance : (state?.raceDistance || 0)
      };
    });
    entries.sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.time - b.time;
      return b.raceDistance - a.raceDistance;
    });
    const standings = entries.map((entry, index) => ({ ...entry, position: index + 1 }));
    for (const client of room.clients) {
      this.send(client, { type: 'raceResults', roomId: room.id, standings });
    }
  }

  leaveRace(client) {
    const room = client.raceRoom;
    client.raceRoom = null;
    if (!room) return;
    room.clients = room.clients.filter(member => member !== client);
    if (room.clients.length === 0) {
      if (room.resultsTimer) { clearTimeout(room.resultsTimer); room.resultsTimer = null; }
      this.raceRooms.delete(room.id);
      return;
    }
    if (room.finished) return;
    this.broadcastRoom(room, { type: 'peerLeave', id: client.id });
    const activeIds = new Set(room.clients.map(member => member.id));
    const active = room.players.filter(player => activeIds.has(player.id));
    if (active.length > 0 && active.every(player => room.reported.has(player.id))) this.finishRoom(room);
    else if (room.reported.size > 0 && !room.resultsTimer) {
      room.resultsTimer = setTimeout(() => this.finishRoom(room), this.resultsGraceMs);
      room.resultsTimer.unref?.();
    }
  }

  handlePong(client) { client.pingOutstanding = false; }

  tick() {
    const now = this.now();
    // Expire abandoned queue entries.
    const expired = this.queue.filter(entry => now - entry.joinedAt > this.queueTimeoutMs);
    if (expired.length) {
      for (const entry of expired) {
        this.queue = this.queue.filter(item => item !== entry);
        entry.client.queue = null;
        this.send(entry.client, { type: 'queueLeft', reason: 'timeout' });
      }
      this.broadcastQueueStatus();
    }
    this.tryMatch();
    // Safety timeout for races that never report a finish.
    for (const room of [...this.raceRooms.values()]) {
      if (!room.finished && now >= room.startedAt && now - room.startedAt > this.raceMaxMs) this.finishRoom(room);
      else if (room.finished && now - room.finishedAt > 60000) {
        if (room.clients.length === 0) this.raceRooms.delete(room.id);
      }
    }
    if (now - this.lastPingAt >= this.wsPingMs) {
      this.lastPingAt = now;
      for (const client of [...this.clients.values()]) {
        if (client.pingOutstanding) { client.conn.terminate(); continue; }
        client.pingOutstanding = true;
        client.conn.ping();
      }
    }
  }
}

module.exports = { attachMultiplayer, GameHub, WSConnection, encodeFrame, TRACK_IDS, sanitizeName };