import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { openBrowser, until } from './browser.mjs';
import { createFixture, checkRedaction } from './fixture.mjs';

const [build, output, repeats = '7'] = process.argv.slice(2);
assert(build && output && Number.isInteger(+repeats) && +repeats > 0, 'Usage: performance.mjs BUILD OUTPUT [REPEATS]');
await mkdir(output, { recursive: true });
const report = { conditions: { repeats: +repeats, width: 1366, height: 768, cpuThrottle: 4, history: '8 pages of 50 messages', contacts: '5 pages of 50 contacts', cache: 'disabled', encoding: 'identity (fixture)', runs: 'fresh browser profile per repeat; timed operations serial' }, assets: {}, samples: [] };
for (const asset of (await readdir(join(build, 'static'))).sort()) {
  const data = await readFile(join(build, 'static', asset));
  report.assets[asset] = { raw: data.length, gzip: gzipSync(data).length, sha256: createHash('sha256').update(data).digest('hex') };
}
const index = await readFile(join(build, 'index.html'), 'utf8');
report.entries = [...index.matchAll(/(?:src|href)="\/?(static\/[^" ]+)"/g)].map(m => m[1]);
const composer = 'textarea[aria-label="Message"]:not([aria-hidden=true])';
const bubbles = '#messagesList [data-message-bubble]';
const contacts = '#workspace-content tbody tr';
const count = 50;
const markers = { '/login': '#auth-heading', '/tickets/101': bubbles, '/contacts': contacts, '/': '#dashboard-operators-title' };

function instrument() {
  const perf = window.lawetPerf = { ready: {}, commits: 0, longs: [], windows: new Map(), timeouts: new Set(), intervals: new Set() };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true, inject: () => 1, onCommitFiberUnmount() {}, onCommitFiberRoot() { perf.commits++; },
  };
  new PerformanceObserver(list => perf.longs.push(...list.getEntries().map(({ startTime, duration }) => ({ startTime, duration }))))
    .observe({ type: 'longtask', buffered: true });
  const watch = (type, selector) => {
    const node = document.querySelector(selector);
    if (node) perf.ready[type] ??= performance.now();
  };
  new MutationObserver(() => {
    watch('login', '#auth-heading');
    watch('tickets', '#messagesList [data-message-bubble]');
    if (!perf.ready.contacts && document.querySelector('#workspace-content tbody tr td:nth-child(2)')?.textContent === 'Perf contact 1') watch('contacts', '#workspace-content tbody');
    watch('dashboard', '#dashboard-operators-title');
  }).observe(document, { childList: true, subtree: true });
  const on = EventTarget.prototype.addEventListener;
  const off = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function(type, listener, options) {
    if (this === window && listener) {
      const key = `${type}/${Boolean(typeof options === 'boolean' ? options : options?.capture)}`;
      if (!perf.windows.has(key)) perf.windows.set(key, new Set());
      perf.windows.get(key).add(listener);
    }
    return on.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function(type, listener, options) {
    if (this === window) perf.windows.get(`${type}/${Boolean(typeof options === 'boolean' ? options : options?.capture)}`)?.delete(listener);
    return off.call(this, type, listener, options);
  };
  const timeout = window.setTimeout;
  const clearTimeout = window.clearTimeout;
  window.setTimeout = (fn, delay, ...args) => {
    const id = timeout(() => { perf.timeouts.delete(id); fn(...args); }, delay);
    perf.timeouts.add(id);
    return id;
  };
  const interval = window.setInterval;
  const clearInterval = window.clearInterval;
  window.setInterval = (...args) => {
    const id = interval(...args);
    perf.intervals.add(id);
    return id;
  };
  window.clearTimeout = id => { perf.timeouts.delete(id); perf.intervals.delete(id); clearTimeout(id); };
  window.clearInterval = id => { perf.timeouts.delete(id); perf.intervals.delete(id); clearInterval(id); };
}

function fixtureForRun() {
  const fixture = createFixture({ conversation: true });
  const rest = fixture.rest;
  fixture.rest = (req, res, url) => {
    const path = url.pathname.replace(/\/$/, '');
    if (req.method !== 'GET' || req.headers.authorization !== 'Bearer synthetic-admin') return rest(req, res, url);
    const page = Number(url.searchParams.get('pageNumber'));
    const json = body => res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
    if (path === '/messages/101') {
      assert(page >= 1 && page <= 8);
      const createdAt = new Date(Date.UTC(2025, 0, 16 - page, 12)).toISOString();
      return json({ messages: Array.from({ length: count }, (_, i) => ({ id: `perf-${page}-${i}`, ticketId: 101, body: `Perf row ${page}/${i}: **reference** with [link](/contacts).`, createdAt, updatedAt: createdAt, fromMe: i % 2 === 1, read: true, ack: 3, mediaType: 'chat', isDeleted: false })), count: count * 8, hasMore: page < 8 });
    }
    if (path === '/contacts') {
      assert(page >= 1 && page <= 5);
      return json({ contacts: Array.from({ length: count }, (_, i) => ({ id: (page - 1) * count + i + 1, name: `Perf contact ${(page - 1) * count + i + 1}`, number: '0000000000' })), count: count * 5, hasMore: page < 5 });
    }
    if (path === '/dashboard/metrics') return json({ operators: [] });
    if (path === '/tickets' && !page && (url.searchParams.has('date') || url.searchParams.has('status'))) return json({ count: 0, tickets: [] });
    return rest(req, res, url);
  };
  return fixture;
}

for (let run = 0; run < +repeats; run++) {
  const fixture = fixtureForRun();
  const browser = await openBrowser(resolve(build), fixture, { autoCloseHours: 0, motion: 'no-preference' });
  const { cdp, evaluate: page } = browser;
  const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(performance.now())))));
  const route = async path => {
    await page(path => { history.pushState(null, '', path); dispatchEvent(new PopStateEvent('popstate')); }, path);
    await until(() => page(selector => !!document.querySelector(selector), markers[path]), path);
  };
  const heap = async () => {
    await cdp('HeapProfiler.collectGarbage');
    return (await cdp('Runtime.getHeapUsage')).usedSize;
  };
  const listeners = () => page(() => Object.fromEntries([...lawetPerf.windows].filter(([, v]) => v.size).map(([k,v]) => [k,v.size])));
  const socketCounts = () => fixture.socket.reduce((result, { event }) => {
    result[event] = (result[event] ?? 0) + 1;
    return result;
  }, {});
  const sample = { initial: {}, cycle: {}, conversation: [], contacts: [] };
  try {
    report.browser ??= (await cdp('Browser.getVersion')).product;
    await browser.viewport(1366, 768);
    await cdp('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if(location.origin === ${JSON.stringify(browser.origin)}) (${instrument})();` });
    const initial = async (path, label) => {
      await browser.navigate(path);
      await until(() => page((path, label) => location.pathname === path && lawetPerf.ready[label] && document.readyState === 'complete', path, label), `initial ${path}`, 12000);
      await paint();
      sample.initial[label] = await page(label => {
        const navigation = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource');
        const assets = resources.filter(x => /\/static\/.*\.(?:js|css)$/.test(new URL(x.name).pathname)).map(x => ({ path: new URL(x.name).pathname, transferred: x.transferSize, body: x.encodedBodySize }));
        return { readyMs: lawetPerf.ready[label], domContentLoadedMs: navigation.domContentLoadedEventEnd, loadMs: navigation.loadEventEnd, paintMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null, htmlTransfer: navigation.transferSize, appTransfer: navigation.transferSize + assets.reduce((sum, x) => sum + x.transferred, 0), totalTransfer: navigation.transferSize + resources.reduce((sum, x) => sum + x.transferSize, 0), assets, commits: lawetPerf.commits };
      }, label);
    };
    await initial('/login', 'login');
    await page(() => document.querySelector('#email').focus());
    await cdp('Input.insertText', { text: 'admin@fixture.invalid' });
    await page(() => document.querySelector('#password').focus());
    await cdp('Input.insertText', { text: 'fixture-only-password' });
    await page(() => document.querySelector('form button[type=submit]').click());
    await until(() => page(() => location.pathname === '/tickets' && !!document.querySelector('#workspace-navigation')), 'synthetic admin');
    await initial('/', 'dashboard');
    const navStart = await page(() => performance.now());
    await page(() => document.querySelector('#workspace-navigation a[href="/contacts"]').click());
    await until(() => page(() => location.pathname === '/contacts' && !!lawetPerf.ready.contacts), 'first Contacts navigation');
    sample.firstContacts = await page(start => ({
      readyMs: lawetPerf.ready.contacts - start,
      assets: performance.getEntriesByType('resource').filter(x => x.startTime >= start && /\/static\/.*\.(?:js|css)$/.test(new URL(x.name).pathname)).map(x => ({ path: new URL(x.name).pathname, transferred: x.transferSize, body: x.encodedBodySize })),
    }), navStart);
    await initial('/contacts', 'contacts');
    await initial('/tickets/101', 'tickets');
    const countRows = (selector, rows) => until(() => page((selector, rows) => document.querySelectorAll(selector).length === rows, selector, rows), `${rows} rows of ${selector}`, 9000);
    for (let n = 2; n <= 8; n++) {
      await page(() => { document.querySelector('#messagesList').scrollTop = 0; });
      await countRows(bubbles, count * n);
    }
    await until(() => fixture.rooms().some(rooms => rooms.includes('101')), 'message room');
    await page(() => { const el = document.querySelector('#messagesList'); el.scrollTop = el.scrollHeight; });
    sample.conversationHeap = await heap();
    for (let n = 0; n < 5; n++) {
      const text = `Perf live ${n}`;
      const start = await page(() => ({ ms: performance.now(), commits: lawetPerf.commits }));
      fixture.deliver(101, text, true);
      await until(() => page((selector, text) => [...document.querySelectorAll(selector)].at(-1)?.textContent.includes(text), bubbles, text), text);
      const end = await paint();
      sample.conversation.push(await page((start, end) => ({ paintMs: end - start.ms, commits: lawetPerf.commits - start.commits, longTasks: lawetPerf.longs.filter(x => x.startTime >= start.ms && x.startTime < end).map(x => x.duration) }), start, end));
    }
    assert.equal(await page(selector => document.querySelectorAll(selector).length, bubbles), 405);
    await page(selector => document.querySelector(selector).focus(), composer);
    const typing = await page(() => ({ ms: performance.now(), commits: lawetPerf.commits }));
    await cdp('Input.insertText', { text: 'synthetic unsent draft' });
    const typed = await paint();
    assert.equal(await page(selector => document.querySelector(selector).value, composer), 'synthetic unsent draft');
    sample.typing = await page((a, b) => ({ paintMs: b - a.ms, commits: lawetPerf.commits - a.commits }), typing, typed);
    await route('/contacts');
    for (let n = 1; n <= 5; n++) {
      await countRows(contacts, count * n);
      await until(() => page(() => !!document.querySelector('#workspace-content table[aria-busy=false]')), 'contacts settled');
      if (n < 5) await page(() => { const region = document.querySelector('#workspace-content [role=region]'); region.scrollTop = region.scrollHeight; });
    }
    sample.contactsHeap = await heap();
    for (let n = 0; n < 5; n++) {
      const name = `Perf renamed ${n}`;
      const start = await page(() => ({ ms: performance.now(), commits: lawetPerf.commits }));
      fixture.broadcast('contact', { action: 'update', contact: { id: 1, name, number: '0000000000' } });
      await until(() => page((selector, name) => document.querySelector(selector)?.textContent.includes(name), contacts, name), name);
      const end = await paint();
      sample.contacts.push(await page((start, end) => ({ paintMs: end - start.ms, commits: lawetPerf.commits - start.commits, longTasks: lawetPerf.longs.filter(x => x.startTime >= start.ms && x.startTime < end).map(x => x.duration) }), start, end));
    }
    await route('/');
    await until(() => !fixture.rooms().some(r => r.includes('101')), 'chat room released');
    sample.cycle.start = { heap: await heap(), listeners: await listeners(), socket: socketCounts(), rooms: fixture.rooms() };
    sample.cycle.start.timers = await page(() => ({ timeouts: lawetPerf.timeouts.size, intervals: lawetPerf.intervals.size }));
    for (let n = 0; n < 3; n++) {
      await route('/tickets/101');
      await until(() => fixture.rooms().some(r => r.includes('101')), 'joined visit');
      await route('/contacts');
      await route('/');
      await until(() => !fixture.rooms().some(r => r.includes('101')), 'left visit');
    }
    const connects = socketCounts().connect;
    fixture.drop();
    await until(() => socketCounts().connect > connects && fixture.rooms().some(r => r.includes('notification')), 'notification rejoined on new connection', 9000);
    sample.cycle.finish = { heap: await heap(), listeners: await listeners(), socket: socketCounts(), rooms: fixture.rooms() };
    sample.cycle.finish.timers = await page(() => ({ timeouts: lawetPerf.timeouts.size, intervals: lawetPerf.intervals.size }));
    assert.deepEqual(sample.cycle.finish.rooms, sample.cycle.start.rooms);
    assert.deepEqual(fixture.unexpected, []);
    assert.deepEqual([...browser.blockedPage], []);
    assert.deepEqual(browser.fault, []);
    assert.deepEqual([...browser.errors], []);
    checkRedaction(fixture);
    report.samples.push(sample);
    await writeFile(join(output, 'performance.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`sample ${run + 1}/${repeats}: login ${sample.initial.login.appTransfer} B, chat update ${sample.conversation[0].paintMs.toFixed(1)} ms`);
  } catch (error) {
    const safe = value => String(value).replace(/(?:\w+@)?[\w.-]*fixture\.invalid|fixture-only-password|synthetic-(?:admin|user)/g, '[redacted]').replaceAll(browser.origin, '<app>');
    const failure = { run: run + 1, error: safe(error.message), unexpected: JSON.parse(safe(JSON.stringify(fixture.unexpected))), browserErrors: [...browser.errors].map(([message, count]) => [safe(message), count]) };
    await writeFile(join(output, `failure-${run + 1}.json`), JSON.stringify(failure, null, 2) + '\n');
    throw new Error(failure.error);
  } finally {
    await browser.close();
  }
}
