import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture, names } from './fixture.mjs';

const [build, output, appearance] = process.argv.slice(2);
assert(build && (!appearance || appearance === '--lawet-shell'), 'Usage: node frontend/parity/maintenance.mjs <frontend-build-path> [report.json] [--lawet-shell]');

const now = Date.parse('2025-01-15T13:00:00.000Z');
const cutoff = now - 60 * 60 * 1000;
const fixture = createFixture({ maintenanceCutoff: cutoff });
const report = { now: new Date(now).toISOString(), cutoff: new Date(cutoff).toISOString() };
const expected = [
  { method: 'PUT', path: '/tickets/101', query: {}, body: { status: 'closed', userId: 21 }, authorization: 'synthetic-bearer', status: 200 },
  { method: 'PUT', path: '/tickets/104', query: {}, body: { status: 'closed', userId: null }, authorization: 'synthetic-bearer', status: 200 },
];
const mutations = () => fixture.requests.filter(e => e.path.startsWith('/tickets/') && e.method !== 'GET');
let browser;
try {
  browser = await openBrowser(resolve(build), fixture, { fixedNow: now, autoCloseHours: 1 });
  const { cdp, evaluate: page, navigate, viewport } = browser;
  report.browser = (await cdp('Browser.getVersion')).product;
  await viewport(1440);
  await navigate('/login');
  const see = selector => until(() => page(s => document.querySelector(s)?.checkVisibility({ visibilityProperty: true }), selector), selector);
  await see('input[name=email]');
  assert.deepEqual(await page(() => [Date.now(), new Date().getTime(), window.ENV.REACT_APP_HOURS_CLOSE_TICKETS_AUTO]), [now, now, 1]);
  for (const [field, text] of [['email', 'operator@fixture.invalid'], ['password', 'fixture-only-password']]) {
    await page(name => document.querySelector(`input[name=${name}]`).focus(), field);
    await cdp('Input.insertText', { text });
  }
  await page(() => document.querySelector('button[type=submit]').click());
  await until(() => fixture.requests.some(e => e.method === 'GET' && e.path === '/tickets' && e.query.status === 'open' && e.status === 200), 'open ticket list');
  await until(() => mutations().length >= expected.length, 'automatic ticket closes');
  await delay(700); // The ticket list debounces requests by 500 ms.
  assert.deepEqual(mutations().sort((a, b) => a.path.localeCompare(b.path)), expected);
  const retained = [...names.slice(1, 3), names[4], 'Fixture Frankie'];
  await until(() => page(labels => {
    const visible = [...document.querySelectorAll('span')].filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => el.textContent.trim());
    return labels.every(label => visible.includes(label));
  }, retained), 'assigned and unassigned tickets at and after cutoff remain in the inbox');
  report.retainedTicketIds = [102, 103, 105, 106];

  await until(() => page(name => {
    const row = [...document.querySelectorAll('span')].find(el => el.textContent.trim() === name && el.checkVisibility({ visibilityProperty: true }));
    if (!row) return false;
    row.click();
    return true;
  }, names[1]), 'retained cutoff ticket');
  await see('textarea:not([aria-hidden=true]):enabled');
  await until(() => fixture.rooms().some(rooms => rooms.includes('102')), 'settled thread room');
  await delay(700);
  const rest = fixture.requests.length, socket = fixture.socket.length;
  await viewport(390, 844);
  await until(() => page(() => innerWidth === 390), 'phone viewport');
  await viewport(1440);
  await until(() => page(() => innerWidth === 1440), 'desktop viewport');
  if (appearance === '--lawet-shell') {
    for (const expanded of ['false', 'true']) {
      await see('[data-sidebar-toggle]');
      await page(() => document.querySelector('[data-sidebar-toggle]').click());
      await see(`[data-sidebar-toggle][aria-expanded="${expanded}"]`);
    }
  }
  const dark = await page(() => localStorage.getItem('darkMode') === 'true');
  const themeControl = 'header button[aria-label*="theme" i], header button[aria-label*="mode" i], header [role=switch], header input[type=checkbox]';
  await see(themeControl);
  await page(selector => document.querySelector(selector).click(), themeControl);
  await until(() => page(previous => (localStorage.getItem('darkMode') === 'true') !== previous, dark), 'theme changed');
  await page(label => {
    const control = document.querySelector('button[aria-controls*="inspector"], button[aria-label*="Contact details" i]')
      || [...document.querySelectorAll('span, h1, h2, h3')].find(el => el.textContent.trim() === label && el.checkVisibility({ visibilityProperty: true }));
    control.click();
  }, `${names[1]} #102`);
  await see('a[href="tel:0000000001"]');
  await delay(700);
  report.layoutOnly = { rest: fixture.requests.slice(rest), socket: fixture.socket.slice(socket) };
  assert.deepEqual(report.layoutOnly, { rest: [], socket: [] }, 'Layout-only controls must not send traffic');
  assert.deepEqual(fixture.unexpected, []);
  assert.deepEqual(browser.fault, []);
  report.status = 'pass';
} catch (error) {
  report.status = 'failed';
  report.reason = error.message;
  process.exitCode = 1;
} finally {
  await browser?.close();
}
checkRedaction(fixture);
report.ticketCalls = fixture.requests.filter(e => e.path === '/tickets' || e.path.startsWith('/tickets/'));
report.unexpected = fixture.unexpected;
if (output) {
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
}
if (report.status === 'pass') console.log('pass: only the two older tickets auto-closed; layout-only controls sent no traffic');
else console.error(`failed: ${report.reason}`);
