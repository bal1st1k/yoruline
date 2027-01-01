/* Run with: node tests/multiplayer-server.cjs — built-in Node modules only. */
'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const net = require('node:net');
const base = path.resolve(__dirname, '..');
const { createServer } = require(path.join(base, 'server.cjs'));

let checks = 0;
async function check(name, work) {
  await work();
  checks++;
  console.log(`PASS ${name}`);
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function httpRequest(port, url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, path: url, method }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end();
  });
}

class TestClient {
  constructor(port) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    this.messages = [];
    this.waiters = [];
    this.id = null;
    this.closed = false;
    this.ws.addEventListener('message', event => {
      let data;
      try { data = JSON.parse(String(event.data)); } catch (_) { return; }
      if (data.type === 'welcome' && typeof data.id === 'string') this.id = data.id;
      this.messages.push(data);
      for (const waiter of [...this.waiters]) {
        if (waiter.predicate(data)) {
          this.waiters.splice(this.waiters.indexOf(waiter), 1);
          clearTimeout(waiter.timer);
          waiter.resolve(data);
        }
      }
    });
    this.ws.addEventListener('close', () => { this.closed = true; });
  }

  waitOpen() {
    if (this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', () => reject(new Error('WebSocket failed to open')), { once: true });
    });
  }

  send(message) {
    this.ws.send(JSON.stringify(message));
  }

  waitFor(type, predicate = () => true, timeoutMs = 2500, fromIndex = 0) {
    const test = data => data.type === type && predicate(data);
    for (let i = fromIndex; i < this.messages.length; i++) {
      if (test(this.messages[i])) return Promise.resolve(this.messages[i]);
    }
    return new Promise((resolve, reject) => {
      const waiter = { predicate: test, resolve, timer: null };
      waiter.timer = setTimeout(() => {
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
        reject(new Error(`Timed out waiting for "${type}". Messages: ${JSON.stringify(this.messages.map(m => m.type))}`));
      }, timeoutMs);
      this.waiters.push(waiter);
    });
  }

  mark() { return this.messages.length; }

  async waitTypeAfter(mark, type, predicate = () => true, timeoutMs = 2500) {
    const test = data => data.type === type && predicate(data);
    const existing = this.messages.slice(mark).find(test);
    if (existing) return existing;
    return new Promise((resolve, reject) => {
      const waiter = { predicate: test, resolve, timer: null };
      waiter.timer = setTimeout(() => {
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
        reject(new Error(`Timed out waiting for "${type}" after mark. Messages: ${JSON.stringify(this.messages.slice(mark).map(m => m.type))}`));
      }, timeoutMs);
      this.waiters.push(waiter);
    });
  }

  async hello(profile) {
    const mark = this.mark();
    this.send({ type: 'hello', ...profile });
    return this.waitTypeAfter(mark, 'hello');
  }

  close() {
    try { this.ws.close(); } catch (_) { /* already closed */ }
  }
}

function rawUpgrade(port, requestPath) {
  return new Promise(resolve => {
    const socket = net.connect(port, '127.0.0.1', () => {
      socket.write(
        `GET ${requestPath} HTTP/1.1\r\n` +
        'Host: 127.0.0.1\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n' +
        'Sec-WebSocket-Version: 13\r\n\r\n'
      );
    });
    let response = '';
    socket.on('data', chunk => { response += chunk.toString('utf8'); });
    socket.on('close', () => resolve(response.split('\r\n')[0]));
    socket.on('error', () => resolve('error'));
    setTimeout(() => { socket.destroy(); }, 300);
  });
}

async function main() {
  const { sanitizeName, TRACK_IDS, encodeFrame } = require(path.join(base, 'multiplayer-server.cjs'));
  assert.ok(TRACK_IDS.has('akina'));
  assert.ok(TRACK_IDS.has('irohazaka'));
  assert.equal(TRACK_IDS.has('harbor'), false);
  assert.equal(TRACK_IDS.has('ridge'), false);
  assert.equal(TRACK_IDS.has('downtown'), false);
  assert.equal(TRACK_IDS.size, 18);
  assert.equal(sanitizeName('  <b>Racer\nOne</b>  '), 'b Racer One /b');
  assert.equal(sanitizeName('', 'Игрок'), 'Игрок');
  const frame = encodeFrame(0x1, 'hi');
  assert.equal(frame[0], 0x81);
  assert.equal(frame[1], 2);
  assert.equal(frame.subarray(2).toString('utf8'), 'hi');

  const server = createServer({
    multiplayer: { fillDelayMs: 90, countdownMs: 40, resultsGraceMs: 250, tickMs: 20, wsPingMs: 60000, queueTimeoutMs: 5000 }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  const clients = [];
  const connect = async () => {
    const client = new TestClient(port);
    clients.push(client);
    await client.waitOpen();
    await client.waitFor('welcome');
    return client;
  };

  try {
    await check('health endpoint and rejected WebSocket paths behave without external dependencies', async () => {
      const health = await httpRequest(port, '/healthz');
      assert.equal(health.status, 200);
      const body = JSON.parse(health.body);
      assert.equal(body.ok, true);
      assert.equal(body.online, 0);
      assert.deepEqual(body.free, {});
      const head = await httpRequest(port, '/healthz', 'HEAD');
      assert.equal(head.status, 200);
      assert.equal(head.body, '');
      assert.equal(await rawUpgrade(port, '/wrong'), 'HTTP/1.1 404 Not Found');
      assert.match(await rawUpgrade(port, '/ws'), /^HTTP\/1\.1 101 Switching Protocols$/);
    });

    await check('real WebSocket clients queue, reject mismatched power, then match 2 real players', async () => {
      const a = await connect();
      const b = await connect();
      assert.ok(a.id && b.id && a.id !== b.id);
      const helloA = await a.hello({ name: 'Alpha', carId: 'ae85', paint: null, hp: 120, hpt: 150 });
      assert.equal(helloA.name, 'Alpha');
      const helloB = await b.hello({ name: 'Bravo', carId: 'ae86', paint: null, hp: 130, hpt: 300 });
      assert.equal(helloB.name, 'Bravo');

      let markA = a.mark(), markB = b.mark();
      a.send({ type: 'queue', track: 'akina', weather: 'dry', hpt: 150 });
      await a.waitTypeAfter(markA, 'queueStatus', m => m.group === 1);
      markA = a.mark(); markB = b.mark();
      b.send({ type: 'queue', track: 'akina', weather: 'dry', hpt: 300 });
      const statusB = await b.waitTypeAfter(markB, 'queueStatus', m => m.group === 1 && m.waiting === 2);
      assert.equal(statusB.players.length, 1);
      await delay(220);
      assert.equal(a.messages.some(m => m.type === 'raceStart'), false, 'Far power-to-weight values must not match');
      assert.equal(b.messages.some(m => m.type === 'raceStart'), false);

      markB = b.mark(); markA = a.mark();
      b.send({ type: 'cancelQueue' });
      await b.waitTypeAfter(markB, 'queueLeft', m => m.reason === 'cancelled');

      markA = a.mark(); markB = b.mark();
      b.send({ type: 'queue', track: 'akina', weather: 'dry', hpt: 162 });
      const groupStatus = await a.waitTypeAfter(markA, 'queueStatus', m => m.group === 2);
      assert.equal(groupStatus.players.length, 2);
      assert.ok(groupStatus.players.some(p => p.id === a.id && p.self));
      assert.ok(groupStatus.players.some(p => p.name === 'Bravo' && !p.self));

      const [startA, startB] = await Promise.all([
        a.waitTypeAfter(markA, 'raceStart', () => true, 2500),
        b.waitTypeAfter(markB, 'raceStart', () => true, 2500)
      ]);
      assert.equal(startA.room.id, startB.room.id);
      assert.equal(startA.room.seed, startB.room.seed);
      assert.equal(startA.room.track, 'akina');
      assert.equal(startA.room.weather, 'dry');
      assert.equal(startA.room.players.length, 2);
      assert.equal(startA.you, a.id);
      assert.ok(startA.room.players.some(p => p.name === 'Alpha'));
      assert.ok(startA.room.players.some(p => p.name === 'Bravo'));
      assert.equal(startA.room.players.some(p => p.self !== undefined), false);
      assert.ok(startA.room.startAt > startA.room.now);

      markA = a.mark(); markB = b.mark();
      a.send({ type: 'state', x: 123.5, y: -45.25, angle: 0.5, speed: 30, vx: 12, vy: 3, steer: 0.2, throttle: 1, lap: 1, progress: 0.1, raceDistance: 500, boosting: true, drifting: false, braking: false, finished: false });
      const peer = await b.waitTypeAfter(markB, 'peer', m => m.id === a.id);
      assert.equal(peer.x, 123.5);
      assert.equal(peer.y, -45.25);
      assert.equal(peer.boosting, true);

      markA = a.mark(); markB = b.mark();
      a.send({ type: 'finish', time: 60.5, bestLap: 24.5, driftScore: 1200, raceDistance: 5500 });
      const peerFinish = await b.waitTypeAfter(markB, 'peerFinish', m => m.id === a.id);
      assert.equal(peerFinish.time, 60.5);
      assert.equal(a.messages.slice(markA).some(m => m.type === 'raceResults'), false);

      b.send({ type: 'finish', time: 58.25, bestLap: 23.75, driftScore: 900, raceDistance: 5600 });
      const [resultsA, resultsB] = await Promise.all([
        a.waitTypeAfter(markA, 'raceResults', m => m.roomId === startA.room.id),
        b.waitTypeAfter(markB, 'raceResults', m => m.roomId === startA.room.id)
      ]);
      assert.equal(resultsA.standings.length, 2);
      assert.deepEqual(resultsB.standings.map(s => [s.name, s.position, s.finished, s.time]), [
        ['Bravo', 1, true, 58.25],
        ['Alpha', 2, true, 60.5]
      ]);
      assert.equal(resultsB.standings[1].bestLap, 24.5);

      a.send({ type: 'leaveRace' });
      b.send({ type: 'leaveRace' });
      a.close(); b.close();
      await delay(80);
    });

    await check('matchmaking caps the room at four players and leaves the fifth waiting', async () => {
      const group = [];
      for (const name of ['P1', 'P2', 'P3', 'P4', 'P5']) {
        const client = await connect();
        await client.hello({ name, hpt: 200 });
        group.push(client);
      }
      const marks = group.map(client => client.mark());
      group.forEach((client, index) => client.send({ type: 'queue', track: 'irohazaka', weather: 'rain', hpt: 200 + index * 3 }));
      const starts = [];
      for (let i = 0; i < 4; i++) starts.push(await group[i].waitTypeAfter(marks[i], 'raceStart'));
      const room = starts[0].room;
      assert.equal(room.players.length, 4);
      assert.equal(room.track, 'irohazaka');
      assert.equal(room.weather, 'rain');
      assert.equal(starts.every(start => start.room.id === room.id), true);
      const fifthStatus = await group[4].waitTypeAfter(marks[4], 'queueStatus', m => m.waiting === 1 && m.group === 1);
      assert.equal(fifthStatus.players.length, 1);
      await delay(180);
      assert.equal(group[4].messages.slice(marks[4]).some(m => m.type === 'raceStart'), false);
      group[4].send({ type: 'cancelQueue' });
      await group[4].waitTypeAfter(marks[4], 'queueLeft');
      group.forEach(client => client.send({ type: 'leaveRace' }));
      group.forEach(client => client.close());
      await delay(80);
    });

    await check('free roam rooms separate routes, relay state only within a route and update counts', async () => {
      const a = await connect();
      const b = await connect();
      const c = await connect();
      await a.hello({ name: 'Free-A', carId: 'ae85', hpt: 150 });
      await b.hello({ name: 'Free-B', carId: 's15', hpt: 170 });
      await c.hello({ name: 'Free-C', carId: 'fd3s', hpt: 190 });

      let markA = a.mark(), markB = b.mark(), markC = c.mark();
      a.send({ type: 'joinFree', track: 'akina', hpt: 150 });
      const roomA = await a.waitTypeAfter(markA, 'freeRoom', m => m.track === 'akina');
      assert.equal(roomA.players.length, 1);
      assert.equal(roomA.players[0].name, 'Free-A');
      b.send({ type: 'joinFree', track: 'akina', hpt: 170 });
      await a.waitTypeAfter(markA, 'freeRoom', m => m.track === 'akina' && m.players.length === 2);
      await b.waitTypeAfter(markB, 'freeRoom', m => m.track === 'akina' && m.players.length === 2);
      const countsA = await a.waitTypeAfter(markA, 'counts', m => m.counts.akina === 2);
      assert.equal(countsA.total, 2);
      assert.ok(countsA.online >= 3);
      markC = c.mark();
      c.send({ type: 'joinFree', track: 'irohazaka', hpt: 190 });
      const roomC = await c.waitTypeAfter(markC, 'freeRoom', m => m.track === 'irohazaka');
      assert.equal(roomC.players.length, 1);
      await a.waitTypeAfter(markA, 'counts', m => m.counts.akina === 2 && m.counts.irohazaka === 1 && m.total === 3);

      const health = JSON.parse((await httpRequest(port, '/healthz')).body);
      assert.equal(health.free.akina, 2);
      assert.equal(health.free.irohazaka, 1);

      const stateMarkB = b.mark(), stateMarkC = c.mark();
      a.send({ type: 'state', x: 500, y: 600, angle: 1.2, speed: 40, snap: true, progress: 0.25, raceDistance: 700 });
      const relay = await b.waitTypeAfter(stateMarkB, 'peer', m => m.id === a.id);
      assert.equal(relay.x, 500);
      assert.equal(relay.snap, true);
      await delay(80);
      assert.equal(c.messages.slice(stateMarkC).some(m => m.type === 'peer' && m.id === a.id), false, 'Other route must not receive states');

      const freeRoomMarkB = b.mark();
      b.send({ type: 'leaveFree' });
      const afterLeave = await a.waitTypeAfter(markA, 'freeRoom', m => m.track === 'akina' && m.players.length === 1);
      assert.equal(afterLeave.players[0].name, 'Free-A');
      await a.waitTypeAfter(markA, 'counts', m => m.counts.akina === 1 && m.counts.irohazaka === 1 && m.total === 2);
      await delay(60);
      assert.equal(b.messages.slice(freeRoomMarkB).some(m => m.type === 'peer'), false);

      a.close();
      const afterDisconnect = await c.waitTypeAfter(markC, 'counts', m => m.counts.akina === undefined && m.counts.irohazaka === 1 && m.total === 1);
      assert.equal(afterDisconnect.counts.akina, undefined);
      const healthAfter = JSON.parse((await httpRequest(port, '/healthz')).body);
      assert.equal(healthAfter.free.akina, undefined);
      assert.equal(healthAfter.free.irohazaka, 1);

      c.send({ type: 'leaveFree' });
      await c.waitTypeAfter(markC, 'counts', m => m.total === 0 && Object.keys(m.counts).length === 0);
      b.close(); c.close();
      await delay(60);
    });

    await check('fill delay starts a smaller real-only race for two compatible players', async () => {
      const a = await connect();
      const b = await connect();
      await a.hello({ name: 'Wait-A', hpt: 180 });
      await b.hello({ name: 'Wait-B', hpt: 185 });
      const markA = a.mark(), markB = b.mark();
      const started = Date.now();
      a.send({ type: 'queue', track: 'akina', weather: 'fog', hpt: 180 });
      await a.waitTypeAfter(markA, 'queueStatus', m => m.group === 1);
      await delay(100);
      b.send({ type: 'queue', track: 'akina', weather: 'fog', hpt: 185 });
      const statusA = await a.waitTypeAfter(markA, 'queueStatus', m => m.group === 2);
      assert.equal(statusA.players.length, 2);
      const startA = await a.waitTypeAfter(markA, 'raceStart');
      const startB = await b.waitTypeAfter(markB, 'raceStart');
      assert.equal(startA.room.id, startB.room.id);
      assert.equal(startA.room.players.length, 2);
      assert.equal(startA.room.track, 'akina');
      assert.equal(startA.room.weather, 'fog');
      assert.ok(Date.now() - started >= 80, 'The fill delay must be respected before starting');
      a.close(); b.close();
      await delay(60);
    });

    const health = JSON.parse((await httpRequest(port, '/healthz')).body);
    assert.equal(health.online, 0, 'Disconnected clients must be cleaned up');
    assert.deepEqual(health.free, {});
  } finally {
    for (const client of clients) client.close();
    server.multiplayer?.destroy();
    server.closeAllConnections?.();
    await new Promise(resolve => {
      const timer = setTimeout(resolve, 1000);
      server.close(() => { clearTimeout(timer); resolve(); });
    });
  }
  console.log(`\n${checks} checks passed.`);
}

main().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
