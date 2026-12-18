import assert from 'node:assert/strict';
import { openBrowser, until } from './browser.mjs';
import { createFixture } from './fixture.mjs';

const [build] = process.argv.slice(2);
assert(build, 'Usage: node frontend/parity/ticket-snapshots.mjs <build>');

const open = ticket => `#simple-tabpanel-open [data-ticket-id="${ticket}"]`;
const unread = ticket => `[role=presentation] [data-ticket-id="${ticket}"]`;
const bell = 'button[aria-label="Open Notifications"]';
const now = '2025-01-15T13:00:00.000Z';
const tickets = [801, 802].map(id => ({
  id, status: 'open', userId: 21, queueId: null, unreadMessages: 1,
  contact: { id, name: `Synthetic ${id}`, number: '0000000000' },
  lastMessage: 'Synthetic preview', updatedAt: '2025-01-15T11:59:00.000Z',
}));

async function run(replaceSession) {
  const fixture = createFixture();
  const release = Promise.withResolvers();
  const held = new Set();
  const closes = [];
  fixture.forward = async (req, res, url) => {
    if (req.method === 'PUT' && url.pathname.startsWith('/tickets/')) {
      closes.push(url.pathname);
      req.resume();
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
      return true;
    }
    if (req.method !== 'GET' || url.pathname !== '/tickets' || req.headers['sec-fetch-dest'] !== 'empty') return;
    const scope = url.searchParams.get('status') === 'open' ? 'open'
      : url.searchParams.get('withUnreadMessages') === 'true' ? 'notification' : null;
    if (!scope) return;
    held.add(scope);
    await release.promise;
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ tickets, count: tickets.length, hasMore: false }));
    return true;
  };
  const browser = await openBrowser(build, fixture, { fixedNow: now, autoCloseHours: replaceSession ? 1 : 0 });
  const { cdp, evaluate: page } = browser;
  const visible = selector => page(s => [...document.querySelectorAll(s)].some(el => el.checkVisibility()), selector);
  try {
    await browser.viewport(1366, 768);
    await browser.navigate('/login');
    await until(() => visible('input[name=email]'), 'login');
    for (const [name, text] of [['email', 'operator@fixture.invalid'], ['password', 'fixture-only-password']]) {
      await page(n => document.querySelector(`input[name=${n}]`).focus(), name);
      await cdp('Input.insertText', { text });
    }
    await page(() => document.querySelector('button[type=submit]').click());
    await until(() => held.size === 2 && fixture.rooms().some(rooms => rooms.includes('open') && rooms.includes('notification')), 'both snapshots held with subscribers');

    if (replaceSession) {
      // Model the storage write in another tab before this tab receives its storage event.
      await page(() => {
        const session = JSON.parse(localStorage.getItem('lawet.session'));
        localStorage.setItem('lawet.session', JSON.stringify({ ...session, id: 'replacement', token: 'synthetic-admin' }));
      });
    } else {
      for (const ticket of tickets) fixture.emit('ticket', { action: 'update', ticket }, ['open', 'notification']);
      await until(() => visible(open(801)), 'live row before removal');
      await page(s => document.querySelector(s).click(), bell);
      await until(() => visible(unread(801)), 'live unread before removal');
      fixture.emit('ticket', { action: 'remove', ticketId: 801 }, ['open', 'notification']);
      await until(async () => !(await visible(open(801))) && !(await visible(unread(801))), 'live row and unread removed');
    }

    // Wait for both GETs to reach the browser and their promise continuations to settle.
    await page(() => performance.clearResourceTimings());
    release.resolve();
    await until(() => page(() => performance.getEntriesByType('resource').filter(e => new URL(e.name).pathname === '/tickets').length >= 2), 'both snapshots returned');
    await page(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    if (replaceSession) {
      assert.deepEqual(closes, [], 'a stale Open snapshot must not initiate maintenance');
      assert(!(await visible(open(801))), 'a replaced session must not apply its Open snapshot');
    } else {
      assert(await visible(open(802)) && await visible(unread(802)), 'the unaffected rows remain');
      assert.deepEqual([await visible(open(801)), await visible(unread(801))], [false, false],
        'neither Open nor unread may restore an evicted row');
    }
    assert.deepEqual(fixture.unexpected, []);
    assert.deepEqual(browser.fault, []);
  } finally {
    release.resolve();
    await browser.close();
  }
}

const results = await Promise.allSettled([run(false), run(true)]);
for (const [index, name] of ['Inbox and unread scope loss', 'maintenance session replacement'].entries()) {
  const result = results[index];
  if (result.status === 'fulfilled') console.log(`PASS: ${name}`);
  else { console.error(`FAIL: ${name}:`, result.reason); process.exitCode = 1; }
}
