const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { createRequire } = require('node:module');
const { resolve, join } = require('node:path');
const { mkdir, writeFile } = require('node:fs/promises');
const { io: connect } = require('socket.io-client');

async function main() {
  assert.ok(/^lawets1_[a-f0-9]{20}$/.test(process.env.DB_NAME || '') &&
    process.env.DB_USER === process.env.DB_NAME && process.env.DB_HOST === '127.0.0.1' &&
    process.env.DB_PORT === '13306' && process.env.DB_DIALECT === 'mysql' &&
    ['test', 'production'].includes(process.env.NODE_ENV) && !process.env.SENTRY_DSN, 'disposable test configuration required');
  const backend = createRequire(resolve(__dirname, '../../backend/package.json'));
  const dist = resolve(process.env.LAWET_TEST_DIST);
  const app = backend(resolve(dist, 'app')).default;
  const db = backend(resolve(dist, 'database')).default;
  const User = backend(resolve(dist, 'models/User')).default;
  const createUser = backend(resolve(dist, 'services/UserServices/CreateUserService')).default;
  const { sign, decode } = backend('jsonwebtoken');
  const { initIO } = backend(resolve(dist, 'libs/socket'));
  const Queue = backend(resolve(dist, 'models/Queue')).default;
  const Whatsapp = backend(resolve(dist, 'models/Whatsapp')).default;
  const http = app.listen(0, '127.0.0.1');
  const io = initIO(http);
  const sockets = [];
  const cleanup = [];
  try {
    await once(http, 'listening');
    const url = `http://127.0.0.1:${http.address().port}`;
    const request = (path, method, headers, body) => fetch(url + path, {
      method, headers: { 'content-type': 'application/json', ...headers },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000)
    });
    const fixture = {
      name: 'Fixture session',
      email: `${randomBytes(12).toString('hex')}@fixture.invalid`,
      password: randomBytes(16).toString('hex')
    };
    const user = await createUser(fixture);
    cleanup.push(() => User.destroy({ where: { id: user.id } }));
    const login = body => request('/auth/login', 'POST', {}, body);
    assert.equal((await login({ email: fixture.email, password: randomBytes(16).toString('hex') })).status, 401);
    const signedIn = await login(fixture);
    assert.equal(signedIn.status, 200);
    const refreshCookie = response => response.headers.getSetCookie().find(value => value.startsWith('jrt='));
    const cookie = refreshCookie(signedIn);
    const { user: current, token } = await signedIn.json();
    assert.equal(current.id, user.id);
    assert.ok(cookie.startsWith('jrt=') && /; HttpOnly(?:;|$)/i.test(cookie), 'refresh cookie is HttpOnly');
    assert.ok(/; SameSite=Lax(?:;|$)/i.test(cookie), 'refresh cookie has explicit SameSite=Lax');
    assert.equal(/; Secure(?:;|$)/i.test(cookie), process.env.NODE_ENV === 'production', 'only production requires a secure refresh cookie');
    const refresh = value => request('/auth/refresh_token', 'POST', { cookie: value });
    const jrt = response => refreshCookie(response)?.split(';', 1)[0];
    const concurrent = await Promise.all([refresh(jrt(signedIn)), refresh(jrt(signedIn))]);
    assert.deepEqual(concurrent.map(response => response.status).sort(), [200, 409], 'one refresh winner, one non-terminal rotation conflict');
    const renewed = concurrent.find(response => response.ok);
    assert.equal(concurrent.find(response => !response.ok).headers.getSetCookie().length, 0, 'stale loser did not overwrite cookies');
    assert.equal(refreshCookie(renewed).split('; ').slice(1).join('; '), cookie.split('; ').slice(1).join('; '), 'refresh retains cookie options');
    assert.equal((await renewed.json()).user.id, user.id);
    const { exp: _refreshExpiry, ...refreshClaims } = decode(jrt(renewed).slice(4));
    const expired = sign(refreshClaims, process.env.JWT_REFRESH_SECRET, { expiresIn: -1 });
    const rejected = await refresh(`jrt=${expired}`);
    assert.equal(rejected.status, 401);
    assert.equal(rejected.headers.getSetCookie().length, 0, 'expired refresh leaves cookies alone');
    const origin = new URL(process.env.FRONTEND_URL).origin;
    const blocked = await request('/auth/refresh_token', 'POST', { origin: 'http://other.fixture.invalid' });
    assert.equal(blocked.status, 403);
    assert.notEqual(blocked.headers.get('access-control-allow-origin'), 'http://other.fixture.invalid');
    const allowed = await request('/auth/refresh_token', 'POST', { origin });
    assert.equal(allowed.status, 401, 'allowed origin reaches the session handler');
    assert.equal(allowed.headers.get('access-control-allow-origin'), origin);
    assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true');
    const expiredAccess = sign({ id: user.id, profile: 'user' }, process.env.JWT_SECRET, { expiresIn: -1 });
    for (const transport of ['websocket', 'polling']) {
      for (const [socketToken, socketOrigin, expected] of [[token, origin, 'connect'], [token, origin, 'connect'],
        [undefined, origin, 'ERR_SOCKET_TOKEN'], [expiredAccess, origin, 'ERR_SOCKET_TOKEN'],
        [token, 'http://other.fixture.invalid', 'origin denied']]) {
        const client = connect(url, { auth: { token: socketToken }, transports: [transport],
          extraHeaders: { origin: socketOrigin }, timeout: 2500, reconnection: false });
        try {
          const outcome = await new Promise(resolve => {
            client.once('connect', () => {
              const serverSocket = io.sockets.sockets.get(client.id);
              resolve(serverSocket && !Object.hasOwn(serverSocket.handshake.query, 'token') ? 'connect' : 'unexpected transport credentials');
            });
            client.once('connect_error', error => resolve(socketOrigin === origin
              ? (error.message === 'ERR_SOCKET_TOKEN' ? 'ERR_SOCKET_TOKEN' : 'unexpected handshake error')
              : (error.type === 'TransportError' ? 'origin denied' : 'unexpected namespace error')));
          });
          assert.equal(outcome, expected);
        } finally {
          client.disconnect();
        }
      }
    }
    console.log('PASS: WebSocket and polling enforce origin and namespace auth; accepted handshakes carry no token query field');
    const separate = await login(fixture);
    const { token: secondAccess } = await separate.json();
    const bearer = token => ({ authorization: `Bearer ${token}` });
    const { exp: _accessExpiry, iat: _issuedAt, ...accessClaims } = decode(token);
    const elapsedAccess = sign(accessClaims, process.env.JWT_SECRET, { expiresIn: -1 });
    const open = async token => {
      const client = connect(url, { auth: { token }, transports: ['websocket'],
        extraHeaders: { origin }, timeout: 2500, reconnection: false });
      sockets.push(client);
      await Promise.race([once(client, 'connect'), once(client, 'connect_error').then(() => { throw Error('socket handshake failed'); })]);
      return client;
    };
    const expires = await open(sign(accessClaims, process.env.JWT_SECRET, { expiresIn: 3 }));
    const [reason] = await once(expires, 'sessionEnd');
    assert.equal(reason, 'expired');
    assert.equal((await request(`/users/${user.id}`, 'GET', bearer(elapsedAccess))).status, 403);
    const { token: renewedAccess } = await (await refresh(jrt(renewed))).json();
    const active = await open(renewedAccess);
    const monitor = await open(secondAccess);
    const revoke = once(active, 'disconnect');
    const logout = await request('/auth/logout', 'DELETE', { ...bearer(elapsedAccess), cookie: jrt(renewed) });
    await revoke;
    assert.ok(monitor.connected, 'different browser socket stays signed in');
    assert.equal(logout.status, 200, 'refresh cookie can revoke the browser after access expiry');
    assert.deepEqual(logout.headers.getSetCookie().map(value => value.split(';', 1)[0]), ['jrt=', 'mediaAccess=']);
    assert.equal((await request(`/users/${user.id}`, 'GET', bearer(token))).status, 401);
    assert.equal((await refresh(jrt(renewed))).status, 401);
    assert.equal((await request(`/users/${user.id}`, 'GET', bearer(secondAccess))).status, 200, 'different browser stays signed in');
    assert.equal((await refresh('')).status, 401);
    console.log('PASS: one refresh winner, no cookie writes by losers, access expiry and reconnect, scoped logout');

    monitor.disconnect();
    const adminFixture = { ...fixture, email: `${randomBytes(12).toString('hex')}@fixture.invalid`, profile: 'admin' };
    const admin = await createUser(adminFixture);
    cleanup.push(() => User.destroy({ where: { id: admin.id } }));
    const [build, output] = process.argv.slice(2);
    if (build || output) {
      assert(build && output, 'provide build and output together');
      const Contact = backend(resolve(dist, 'models/Contact')).default;
      const Ticket = backend(resolve(dist, 'models/Ticket')).default;
      const Message = backend(resolve(dist, 'models/Message')).default;
      const replacement = { ...fixture, email: `${randomBytes(12).toString('hex')}@fixture.invalid` };
      const replacementUser = await createUser(replacement);
      cleanup.push(() => User.destroy({ where: { id: replacementUser.id } }));
      const contact = await Contact.create({ name: 'Synthetic private contact', number: randomBytes(8).toString('hex') });
      cleanup.push(() => contact.destroy());
      const privateTicket = await Ticket.create({ contactId: contact.id, userId: user.id, status: 'open' });
      cleanup.push(() => privateTicket.destroy());
      const privateText = 'Synthetic private transcript';
      await Message.create({ id: randomBytes(12).toString('hex'), ticketId: privateTicket.id, body: privateText, read: true });
      const { verifySessionTabs } = await import('./session-tabs.mjs');
      const result = await verifySessionTabs({ build: resolve(build), app, io, origin, login: fixture, replacement, userIds: [user.id, replacementUser.id],
        privateTicketId: privateTicket.id, privateContactId: contact.id, privateText,
        signShortAccess: access => {
          const { id, sid, jti } = decode(access);
          return sign({ id, sid, jti }, process.env.JWT_SECRET, { expiresIn: 3 });
        },
      });
      await mkdir(output, { recursive: true });
      await writeFile(join(output, 'session-tabs.json'), JSON.stringify(result, null, 2) + '\n');
      console.log('PASS: cooperating Chromium tabs, ordinary denial, transport failure and stale-response fences');
    }

    const { token: adminAccess } = await (await login(adminFixture)).json();
    const queue = await Queue.create({ name: `Session-${user.id}`, color: `#${randomBytes(3).toString('hex')}` });
    cleanup.unshift(() => queue.destroy());
    const connection = await Whatsapp.create({ name: `Session-${user.id}`, status: 'DISCONNECTED' });
    cleanup.unshift(() => connection.destroy());
    const path = `/users/${user.id}`;
    const adminHeaders = bearer(adminAccess);
    const update = (data, headers = adminHeaders) => request(path, 'PUT', headers, data);
    const stillLive = async access => assert.equal((await request(path, 'GET', bearer(access))).status, 200);
    const signIn = async () => {
      const response = await login(fixture);
      assert.equal(response.status, 200);
      return { cookie: jrt(response), access: (await response.json()).token };
    };
    for (const [label, change, same, apply] of [
      ['queue membership', { queueIds: [queue.id] }, { queueIds: [queue.id, queue.id] }],
      ['connection assignment', { whatsappId: connection.id }, { whatsappId: connection.id }],
      ['password', { password: randomBytes(16).toString('hex') }],
      ['role', { profile: 'admin' }],
      ['queue deletion', {}, {}, () => request(`/queue/${queue.id}`, 'DELETE', adminHeaders)],
      ['connection deletion', {}, {}, () => request(`/whatsapp/${connection.id}`, 'DELETE', adminHeaders)],
      ['account deletion', {}, {}, access => request(path, 'DELETE', bearer(access))]
    ]) {
      const a = await signIn();
      const b = await signIn();
      assert.equal((await update({ name: 'Session fixture renamed' })).status, 200);
      assert.equal((await update({ email: fixture.email, password: fixture.password, profile: fixture.profile })).status, 200);
      await stillLive(a.access);
      await stillLive(b.access);
      const sa = await open(a.access);
      const sb = await open(b.access);
      const disconnected = Promise.all([once(sa, 'disconnect'), once(sb, 'disconnect')]);
      const response = apply ? await apply(a.access) : await update(change);
      assert.equal(response.status, 200, label);
      await disconnected;
      for (const session of [a, b]) {
        assert.equal((await request(path, 'GET', bearer(session.access))).status, 401, label);
        assert.equal((await refresh(session.cookie)).status, 401, label);
        assert.equal((await request('/public/session-probe.png', 'GET', { cookie: `mediaAccess=${session.access}` })).status, 401, label);
      }
      if (change.password) fixture.password = change.password;
      if (change.profile) fixture.profile = change.profile;
      if (same && !apply) {
        const c = await signIn();
        assert.equal((await update(same)).status, 200);
        await stillLive(c.access);
      }
    }
    console.log('PASS: account-wide HTTP, private media and live socket revocation; unchanged fields preserve sessions');
  } finally {
    for (const socket of sockets) socket.disconnect();
    await new Promise(done => io.close(done));
    for (const remove of cleanup.reverse()) await remove();
    await db.close();
  }
}

main().catch(error => {
  const location = error.stack?.match(/session-security\.cjs:\d+:\d+/)?.[0] || '';
  const reason = error.code === 'ERR_ASSERTION' || error.message.startsWith('Timed out:')
    ? error.message.split('\n')[0] : 'session security check could not run';
  console.error(`FAIL: ${reason} (${location})`);
  process.exitCode = 1;
});
