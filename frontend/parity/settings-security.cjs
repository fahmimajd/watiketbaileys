const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { createServer } = require('node:http');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { once } = require('node:events');
const { io: connect } = require('socket.io-client');

async function main() {
  assert.ok(
    /^lawets1_[a-f0-9]{20}$/.test(process.env.DB_NAME || '') &&
    process.env.DB_USER === process.env.DB_NAME &&
    process.env.DB_HOST === '127.0.0.1' && process.env.DB_PORT === '13306' &&
    process.env.DB_DIALECT === 'mysql' && process.env.NODE_ENV === 'test' &&
    process.env.JWT_SECRET && !process.env.SENTRY_DSN && process.env.LAWET_TEST_DIST,
    'disposable test configuration required'
  );
  const backend = createRequire(resolve(__dirname, '../../backend/package.json'));
  backend('reflect-metadata');
  backend('express-async-errors');
  const express = backend('express');
  const load = path => backend(resolve(process.env.LAWET_TEST_DIST, path));
  const db = load('database').default;
  const { initIO } = load('libs/socket');
  const auth = load('services/UserServices/AuthUserService').default;
  const User = load('models/User').default;
  const Setting = load('models/Setting').default;
  const AppError = load('errors/AppError').default;
  const logger = load('utils/logger').logger;
  const settingRoutes = load('routes/settingRoutes').default;
  const isAuthApi = load('middleware/isAuthApi').default;
  const logs = [];
  for (const level of ['debug', 'info', 'warn', 'error']) {
    logger[level] = (...args) => logs.push(args);
  }
  const app = express();
  app.use(express.json(), settingRoutes);
  app.get('/fixture/token-check', isAuthApi, (_, res) => res.sendStatus(204));
  app.use((error, _req, res, _next) => {
    res.sendStatus(error instanceof AppError ? error.statusCode : 500);
  });
  const http = createServer(app);
  const io = initIO(http);
  const sockets = [];
  const accounts = [];
  const priorSettings = new Map();
  const value = () => randomBytes(24).toString('hex');
  const secret = value();
  const nextSecret = value();
  const privateValue = value();
  const text = value();
  const received = new Map();
  try {
    const tokenFor = async profile => {
      const credentials = { email: `${value()}@fixture.invalid`, password: value() };
      accounts.push(await User.create({ name: 'Settings fixture', profile, ...credentials }));
      return (await auth(credentials)).token;
    };
    const [admin, peer, operator] = await Promise.all(['admin', 'admin', 'user'].map(tokenFor));
    for (const key of ['userApiToken', 'fixturePrivate', 'outOfHoursMessage']) {
      priorSettings.set(key, await Setting.findByPk(key, { raw: true }));
    }
    http.listen(0, '127.0.0.1');
    await once(http, 'listening');
    const url = `http://127.0.0.1:${http.address().port}`;
    const request = (endpoint, token, body) => fetch(url + endpoint, {
      method: body === undefined ? 'GET' : 'PUT',
      headers: { ...(token && { authorization: `Bearer ${token}` }), 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify({ value: body })
    });
    const open = async token => {
      const client = connect(url, { auth: { token }, transports: ['websocket'], reconnection: false });
      sockets.push(client);
      received.set(client, []);
      client.on('settings', data => received.get(client).push(data));
      await Promise.race([once(client, 'connect'), once(client, 'connect_error').then(() => { throw Error('socket handshake failed'); })]);
      return client;
    };
    // A harmless event after each batch is an ordered delivery barrier on every socket.
    const flush = async (...clients) => {
      const barrier = Promise.all(clients.map(client => once(client, 'fixture:barrier')));
      io.emit('fixture:barrier');
      await barrier;
    };
    const put = (key, primitive) => request(`/settings/${key}`, admin, primitive);
    const a = await open(admin);
    const b = await open(peer);
    let u = await open(operator);
    assert.equal((await request('/settings')).status, 401, 'anonymous REST read');
    assert.equal((await request('/settings/userApiToken', undefined, value())).status, 401, 'anonymous REST write');
    const anonymous = connect(url, { transports: ['websocket'], reconnection: false });
    sockets.push(anonymous);
    const [denial] = await once(anonymous, 'connect_error');
    assert.ok(denial.message === 'ERR_SOCKET_TOKEN', 'anonymous socket rejected');
    assert.equal((await request('/settings', operator)).status, 403, 'operator REST read');
    assert.equal((await request('/settings/userApiToken', operator, value())).status, 403, 'operator REST write');
    await Setting.destroy({ where: { key: 'userApiToken' } });
    assert.equal((await request('/fixture/token-check', secret)).status, 403, 'absent integration token is disabled');
    assert.equal((await put('userApiToken', secret)).status, 200, 'admin explicitly provisions an absent token');
    assert.equal((await request('/fixture/token-check', secret)).status, 204, 'provisioned token is accepted');
    assert.equal((await put('fixturePrivate', privateValue)).status, 200, 'admin extension update');
    await flush(a, b, u);
    assert.ok([a, b, u].every(client => received.get(client).length === 0), 'no private setting events');
    console.log('PASS: anonymous REST and socket denied; operator REST denied; private settings never emit');

    u.disconnect();
    u = await open(operator);
    for (const [event, room] of [['joinTickets', 'pending'], ['joinNotification', 'notification']]) {
      const membership = once(io.sockets.adapter, 'join-room');
      u.emit(event, room);
      const [joined, id] = await membership;
      assert.ok(joined === room && id === u.id, 'operator joined the requested application room');
    }
    assert.equal((await put('userApiToken', nextSecret)).status, 200, 'admin token rotation');
    assert.equal((await put('outOfHoursMessage', text)).status, 200, 'admin non-sensitive update');
    await flush(a, b, u);
    assert.equal(received.get(u).length, 0, 'no Settings events after operator reconnect or room joins');
    for (const client of [a, b]) {
      const events = received.get(client);
      assert.equal(events.length, 1, 'one admin Settings event');
      assert.ok(events[0].action === 'update' && events[0].setting.key === 'outOfHoursMessage' && events[0].setting.value === text, 'admin Settings update payload');
    }
    const list = await request('/settings', admin);
    assert.equal(list.status, 200, 'admin REST read');
    const rows = await list.json();
    assert.ok(rows.some(row => row.key === 'userApiToken' && row.value === nextSecret), 'admin reads persisted token');
    assert.ok(rows.some(row => row.key === 'outOfHoursMessage' && row.value === text), 'admin reads persisted non-sensitive setting');
    console.log('PASS: administrator synchronization and persistence; operator reconnect and room joins do not change access');

    assert.equal((await request('/fixture/token-check', nextSecret)).status, 204, 'current API token accepted');
    for (const rejected of [secret, text, privateValue]) {
      assert.equal((await request('/fixture/token-check', rejected)).status, 403, 'only the current token setting can authenticate');
    }
    const logged = JSON.stringify(logs);
    assert.ok([admin, peer, operator, secret, nextSecret, privateValue, text].every(fixture => !logged.includes(fixture)), 'logs contain no fixture values');
    console.log('PASS: API token key scoped; logs contain no fixture values');
  } finally {
    for (const client of sockets) client.disconnect();
    await new Promise(resolveClose => io.close(resolveClose));
    for (const [key, previous] of priorSettings) {
      if (previous) await Setting.upsert(previous);
      else await Setting.destroy({ where: { key } });
    }
    for (const account of accounts) await account.destroy();
    await db.close();
  }
}

const deadline = setTimeout(() => {
  console.error('FAIL: Settings security check timed out');
  process.exit(1);
}, 12_000);
main().catch(error => {
  const location = error.stack?.match(/settings-security\.cjs:\d+:\d+/)?.[0] || '';
  console.error(`FAIL: ${error.code === 'ERR_ASSERTION' ? error.message.split('\n')[0] : 'Settings security check could not run'} (${location})`);
  process.exitCode = 1;
}).finally(() => clearTimeout(deadline));
