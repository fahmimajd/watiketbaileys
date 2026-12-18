import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser, until } from './browser.mjs';

export async function verifySessionTabs({ build, app, io, origin, login, replacement, userIds, privateTicketId, privateContactId, privateText, signShortAccess }) {
  const hits = [], unexpected = [], checkpoints = [];
  let denial, lastAccess, refreshFailure, rotation;
  const allowed = new Set(['GET /whatsapp', 'GET /queue', 'GET /tickets', 'GET /dashboard/metrics', ...userIds.map(id => `GET /users/${id}`),
    `GET /tickets/${privateTicketId}`, `GET /messages/${privateTicketId}`, `POST /messages/${privateTicketId}/read`, `GET /contacts/${privateContactId}`,
    'POST /auth/login', 'POST /auth/refresh_token', 'DELETE /auth/logout']);
  const browser = await openBrowser(build, {
    unexpected,
    drop() {},
    rest(req, res, url) {
      const path = url.pathname.replace(/\/\d+(?=\/|$)/g, '/:id');
      unexpected.push(`${req.method} ${/^\/[a-z.:/-]*$/i.test(path) ? path : '[redacted path]'}`);
      res.writeHead(404).end();
    },
    upgrade(req, socket, head, pageOrigin) {
      const url = new URL(req.url, pageOrigin);
      if (req.headers.origin !== pageOrigin || url.pathname !== '/socket.io/') return socket.destroy();
      if (url.searchParams.has('token')) {
        unexpected.push('socket credential in transport URL');
        return socket.destroy();
      }
      req.headers.origin = origin;
      io.engine.handleUpgrade(req, socket, head);
    },
    async forward(req, res, url) {
      const key = `${req.method} ${url.pathname.replace(/\/$/, '')}`;
      if (!allowed.has(key) || (req.method === 'GET' && !req.headers.accept?.startsWith('application/json'))) return false;
      if (req.headers.origin === url.origin) req.headers.origin = origin;
      if (key === 'GET /tickets' && req.headers.authorization) lastAccess = req.headers.authorization.slice(7);
      const hit = { key, status: null };
      hits.push(hit);
      res.once('finish', () => { hit.status = res.statusCode; });
      if (key === 'POST /auth/refresh_token' && refreshFailure) {
        refreshFailure = false;
        res.writeHead(503, { 'content-type': 'application/json' }).end('{}');
      } else if (key === 'POST /auth/refresh_token' && rotation) {
        const gate = rotation;
        gate.requests.push(req.headers.cookie);
        const end = res.end.bind(res);
        res.end = (...args) => {
          if (res.statusCode === 200) {
            gate.winner = true;
            gate.wait.then(() => end(...args));
            return res;
          }
          gate.safeLoser = res.statusCode === 409 && /ERR_REFRESH_ROTATED/.test(String(args[0])) && !res.hasHeader('Set-Cookie');
          return end(...args);
        };
        app(req, res);
      } else if (key === 'GET /tickets' && denial) {
        const response = denial;
        denial = undefined;
        response.capture?.(hit);
        await response.wait;
        if (!response.status) {
          res.writeHead(200, { 'content-type': 'application/json', 'content-length': 12 });
          res.flushHeaders();
          await delay(50);
          res.destroy();
        } else res.writeHead(response.status, { 'content-type': 'application/json' }).end(JSON.stringify({ error: response.error }));
      } else app(req, res);
      return true;
    },
  }, { autoCloseHours: 0 });
  const visible = (tab, selector) => until(() => tab.evaluate(s => !!document.querySelector(s)?.checkVisibility(), selector), `tab shows ${selector}`);
  const loginForm = 'input[name=email]';
  const account = 'button[aria-label="Account"]';
  const refreshes = () => hits.filter(h => h.key === 'POST /auth/refresh_token').map(h => h.status);
  const submit = async tab => {
    await visible(tab, loginForm);
    for (const name of ['email', 'password']) {
      await tab.evaluate(n => { document.querySelector(`input[name=${n}]`).focus(); }, name);
      await tab.cdp('Input.insertText', { text: login[name] });
    }
    await tab.evaluate(() => document.querySelector('form button[type=submit]').click());
    await visible(tab, account);
  };
  const logout = async tab => {
    await tab.evaluate(s => document.querySelector(s).click(), account);
    await visible(tab, '[role=menuitem]');
    await tab.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].find(item => item.textContent.trim() === 'Logout').click());
    await visible(tab, loginForm);
  };
  const readId = tab => tab.evaluate(() => JSON.parse(localStorage.getItem('lawet.session'))?.id || null);
  const readAccess = tab => tab.evaluate(() => JSON.parse(localStorage.getItem('lawet.session'))?.token);
  const useAccess = token => browser.evaluate(access => {
    const session = JSON.parse(localStorage.getItem('lawet.session'));
    localStorage.setItem('lawet.session', JSON.stringify({ ...session, token: access }));
    dispatchEvent(new StorageEvent('storage', { key: 'lawet.session' }));
  }, token);
  const sessionSockets = sid => [...io.sockets.sockets.values()].filter(socket => socket.data.sid === sid);
  let release, releaseWinner, second;
  try {
    second = await browser.openTab();
    await Promise.all([browser.viewport(1366, 768), second.viewport(1366, 768)]);
    await Promise.all([browser.navigate('/tickets'), second.navigate('/tickets')]);
    await visible(second, loginForm);
    assert(await second.evaluate(() => Boolean(navigator.locks) && isSecureContext));
    await submit(browser);
    const sid = await readId(browser);
    assert(sid && sid === await readId(second), 'login is shared');
    await second.navigate('/tickets');
    await visible(second, '[role=tab]');
    await until(() => refreshes().includes(200) && lastAccess && sessionSockets(sid).filter(s => s.handshake.auth.token === lastAccess).length === 2,
      'bootstrap refresh and both current sockets');
    const before = refreshes().length;
    const short = signShortAccess(lastAccess);
    await useAccess(short);
    await until(() => sessionSockets(sid).filter(socket => socket.handshake.auth.token === short).length === 2, 'both tabs on short-lived access');
    await until(async () => {
      const current = await readAccess(browser);
      return current !== short && sessionSockets(sid).filter(s => s.handshake.auth.token === current).length === 2;
    }, 'one renewal and two reconnects');
    assert.deepEqual(refreshes().slice(before), [200], 'two expired sockets share one refresh');
    checkpoints.push({ probe: 'expiry', active: sessionSockets(sid).length });
    assert.equal(await readId(second), sid);

    let ordinary = refreshes().length;
    for (const test of [{ status: 403, error: 'ERR_NO_PERMISSION' }, {}]) {
      denial = test;
      await second.navigate('/tickets');
      await visible(second, '.Toastify__toast--error');
      assert.deepEqual(refreshes().slice(ordinary), [200], 'only bootstrap refresh, no denial/transport retry');
      ordinary++;
    }
    const beforeFailure = refreshes().length;
    const transient = signShortAccess(await readAccess(browser));
    refreshFailure = true;
    await useAccess(transient);
    await until(() => sessionSockets(sid).filter(s => s.handshake.auth.token === transient).length === 2, 'both tabs take the transient probe token');
    await until(async () => {
      const current = await readAccess(browser);
      return current !== transient && refreshes().slice(beforeFailure).includes(200) &&
        sessionSockets(sid).filter(s => s.handshake.auth.token === current).length === 2;
    }, 'transient refresh failure recovers both sockets');
    assert.deepEqual(refreshes().slice(beforeFailure), [503, 200]);
    checkpoints.push({ probe: 'transient', active: sessionSockets(sid).length });

    const beforeRotation = refreshes().length;
    const fallbackAccess = signShortAccess(await readAccess(browser));
    for (const tab of [browser, second]) {
      await tab.evaluate(() => {
        Object.defineProperty(navigator, 'locks', { value: undefined });
        const open = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function (method, url, ...args) {
          if (method.toUpperCase() === 'POST' && new URL(url, location.href).pathname === '/auth/refresh_token') {
            this.addEventListener('loadend', () => { window.rotationStatus = this.status; }, { once: true });
          }
          return open.call(this, method, url, ...args);
        };
      });
    }
    rotation = { requests: [], wait: new Promise(done => { releaseWinner = done; }) };
    await useAccess(fallbackAccess);
    await until(async () => rotation.winner && (await Promise.all([browser, second].map(tab => tab.evaluate(() => window.rotationStatus)))).includes(409),
      'fallback loser reaches browser before winner');
    assert.deepEqual(refreshes().slice(beforeRotation).sort(), [409, null]);
    assert.ok(rotation.safeLoser, 'rotation loser carries the conflict code and no cookies');
    assert.ok(rotation.requests.length === 2 && rotation.requests[0] && rotation.requests[0] === rotation.requests[1], 'fallback requests share the pre-rotation cookie');
    assert.equal(await readId(second), sid);
    assert.ok(await readAccess(second) === fallbackAccess, 'loser preserves shared state while winner is held');
    rotation = undefined;
    releaseWinner();
    await until(async () => {
      const current = await readAccess(browser);
      return current !== fallbackAccess && sessionSockets(sid).filter(s => s.handshake.auth.token === current).length === 2;
    }, 'fallback winner reconnects both tabs');
    assert.deepEqual(refreshes().slice(beforeRotation).sort(), [200, 409]);
    checkpoints.push({ probe: 'fallback', active: sessionSockets(sid).length });

    let start;
    denial = { status: 403, error: 'ERR_SESSION_EXPIRED', wait: new Promise(done => { release = done; }), capture: hit => { start = hit; } };
    await second.navigate(`/tickets/${privateTicketId}`);
    await until(() => start, 'held expiry response');
    const privateVisible = () => second.evaluate(text => document.querySelector('#messagesList')?.textContent.includes(text), privateText);
    await until(privateVisible, 'original account renders its private transcript');
    await visible(second, '[role=tab]');
    await second.evaluate(() => { document.querySelector('[role=tab]').dataset.oldWorkspace = 'true'; });
    const originalSockets = sessionSockets(sid);
    checkpoints.push({ probe: 'transcript', active: originalSockets.length });
    await browser.evaluate(async ({ email, password }) => {
      const response = await fetch('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      if (!response.ok) throw Error('replacement login failed');
      const data = await response.json();
      localStorage.setItem('token', JSON.stringify(data.token));
      localStorage.setItem('lawet.session', JSON.stringify({ ...data, id: data.sessionId }));
      dispatchEvent(new StorageEvent('storage', { key: 'lawet.session' }));
    }, replacement);
    const nextId = await readId(second);
    assert(nextId && sid !== nextId, 'different-account login replaces active session without logout');
    await until(() => second.evaluate(() => !!document.querySelector('[role=tab]') && !document.querySelector('[data-old-workspace]')), 'old workspace unmounts on account replacement');
    await until(() => hits.some(hit => hit.key === `GET /messages/${privateTicketId}` && hit.status === 404), 'replacement cannot read original transcript');
    assert.ok(!await privateVisible(), 'replacement does not render previous account transcript');
    const beforeRelease = refreshes().length;
    release();
    await until(() => start.status === 403, 'stale response delivered');
    await delay(250);
    assert.equal(refreshes().length, beforeRelease, 'stale expiry must not refresh replacement session');
    assert.equal(await readId(second), nextId);
    checkpoints.push({ probe: 'replacement', old: sessionSockets(sid).length, new: sessionSockets(nextId).length,
      originalStillConnected: originalSockets.filter(socket => socket.connected).length });
    await until(() => sessionSockets(nextId).length === 2 && !sessionSockets(sid).length, 'replacement reconnects both tabs and old sockets close',
      io.engine.opts.pingInterval + io.engine.opts.pingTimeout + 2000);
    await logout(browser);
    await visible(second, loginForm);
    await until(() => !sessionSockets(nextId).length && !sessionSockets(sid).length, 'no remaining browser sockets');
    assert.deepEqual(unexpected, []);
    assert.deepEqual(browser.fault, []);
    assert.deepEqual([...browser.blockedPage], []);
    return { refreshes: refreshes(), checkpoints, checks: ['shared login/logout', 'single expiry rotation', 'both sockets reconnect after transient refresh failure', 'fallback loser preserves session until held winner arrives', 'ordinary denial and transport failure do not refresh', 'different-account login remounts workspace without logout', 'stale response fenced across new login'] };
  } catch (error) {
    const tabs = await Promise.all([browser, second].filter(Boolean).map(tab => tab.evaluate(() => ({
      loginRoute: location.pathname === '/login', hasLogin: !!document.querySelector('input[name=email]'),
      hasToken: Boolean(localStorage.getItem('token')), hasBackdrop: !!document.querySelector('.MuiBackdrop-root'),
    })).catch(() => null)));
    const current = await readAccess(browser).catch(() => null);
    const socketCount = [...io.sockets.sockets.values()].filter(socket => socket.handshake.auth.token === current).length;
    console.log(`TAB: ${JSON.stringify({ hits, sockets: io.sockets.sockets.size, socketCount, tabs, unexpected, checkpoints })}`);
    throw error;
  } finally {
    release?.();
    releaseWinner?.();
    await browser.close();
  }
}
