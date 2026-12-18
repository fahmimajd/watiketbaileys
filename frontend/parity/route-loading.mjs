import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture } from './fixture.mjs';

const [build, output] = process.argv.slice(2);
assert(build && output, 'Usage: node frontend/parity/route-loading.mjs BUILD REPORT.json');
const fixture = createFixture();
const report = {
  status: 'fail', denied: [], attempts: [], pendingLocalized: false, pendingShellStable: false,
  failureLocalized: false, inboxVisible: false, alertCleared: false, shellStable: false,
};
const held = new Set();
const unauthorizedAssets = new Set();
let captureBeforeContacts = true;
let chunks = 'serve';
const rejectChunk = res => res.writeHead(503, { 'Cache-Control': 'no-store' }).end();
const rejectHeld = () => {
  chunks = 'reject';
  for (const res of held) rejectChunk(res);
  held.clear();
};
fixture.media = (url, res) => {
  if (!/^\/static\/[^/]+\.js$/.test(url.pathname)) return false;
  if (captureBeforeContacts) unauthorizedAssets.add(url.pathname);
  if (chunks === 'serve') return false;
  report.denied.push(url.pathname);
  if (chunks === 'hold') {
    held.add(res);
    res.once('close', () => held.delete(res));
  } else rejectChunk(res);
  return true;
};
const browser = await openBrowser(resolve(build), fixture, { autoCloseHours: 0, motion: 'no-preference' });
const { cdp, evaluate: page, navigate } = browser;
const see = (selector, text) => until(() => page((s, expected) => {
  const el = document.querySelector(s);
  return !!el?.checkVisibility({ visibilityProperty: true }) && (expected == null || el.innerText.trim() === expected);
}, selector, text), text ?? selector);
const checkpoint = label => { report.interceptionByStep ??= {}; report.interceptionByStep[label] = browser.fault.length; };
const click = selector => page(s => document.querySelector(s).click(), selector);
const contacts = '#workspace-navigation a[href="/contacts"]';
const tickets = '#workspace-navigation a[href="/tickets"]';
const failure = '#workspace-content [data-route-load-error]';
const alert = `${failure} [role="alert"]`;
const inbox = '#workspace-content section[aria-label="Conversation"]';
const sameShell = () => page(() => {
  const nav = document.getElementById('workspace-navigation');
  return window.originalNav === nav && nav.checkVisibility({ visibilityProperty: true });
});
try {
  report.browser = (await cdp('Browser.getVersion')).product;
  await browser.viewport(1366, 768);
  await navigate('/contacts');
  await see('#auth-heading');
  assert.equal(await page(() => location.pathname), '/login');
  report.unauthorizedAssets = [...unauthorizedAssets];
  checkpoint('unauthenticated redirect');
  assert(!fixture.requests.some(row => row.path === '/contacts'));
  for (const [selector, text] of [['#email', 'admin@fixture.invalid'], ['#password', 'fixture-only-password']]) {
    await page(s => document.querySelector(s).focus(), selector);
    await cdp('Input.insertText', { text });
  }
  await click('form button[type=submit]');
  await see(inbox, 'Select a ticket to start chatting.');
  await until(() => fixture.rooms().some(rooms => rooms.includes('notification') && rooms.includes('open')), 'inbox rooms');
  captureBeforeContacts = false;
  report.beforeContactsAssets = [...unauthorizedAssets];
  checkpoint('first Inbox');
  await page(() => { window.originalNav = document.getElementById('workspace-navigation'); });
  chunks = 'hold';
  await click(contacts);
  await until(() => held.size > 0 || page(() => !!document.querySelector('#management-title')), 'Contacts chunk request or eager page');
  assert(held.size > 0, 'Contacts loads eagerly: no route scripts were held');
  report.pendingLocalized = await see('#workspace-content [role="status"]', 'Loading page…');
  report.pendingShellStable = await sameShell();
  assert(report.pendingShellStable, 'Workspace navigation changed while Contacts was pending');
  rejectHeld();
  report.failureLocalized = await see(alert, 'Could not load this page.');
  await see(`${failure} button`, 'Reload page');
  checkpoint('rejected chunk');
  assert(report.denied.every(path => !report.beforeContactsAssets.includes(path)), 'protected chunks were requested before entering Contacts');
  assert(!fixture.requests.some(row => row.path === '/contacts'));
  const inboxStart = await page(() => performance.now());
  await click(tickets);
  report.inboxVisible = await see(inbox, 'Select a ticket to start chatting.');
  assert.equal(await page(() => location.pathname), '/tickets');
  report.alertCleared = await page(s => !document.querySelector(s), alert);
  assert(report.alertCleared, 'Contacts load alert persisted in the Inbox');
  report.shellStable = await sameShell();
  assert(report.shellStable);
  await until(() => page(start => {
    const completed = performance.getEntriesByType('resource').filter(entry => entry.startTime >= start).map(entry => new URL(entry.name));
    return ['open', 'pending'].every(status => completed.some(url => url.pathname === '/tickets' && url.searchParams.get('status') === status));
  }, inboxStart), 'Inbox list requests completed before reload');
  checkpoint('returned Inbox');
  chunks = 'serve';
  await click(contacts);
  await see(`${failure} button`);
  // Let the browser finish the route-change paint before starting a new document load.
  await page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  checkpoint('before reload');
  await click(`${failure} button`);
  await see('#management-title');
  assert.equal(await page(() => location.pathname), '/contacts');
  await until(() => fixture.requests.some(row => row.path === '/contacts' && row.status === 200), 'retried Contacts request');
  await until(() => fixture.rooms().length === 1 && fixture.rooms()[0].includes('notification'), 'notification room after reload');
  checkpoint('reloaded Contacts');
  assert.deepEqual(fixture.requests.filter(row => row.path === '/auth/login' || row.path === '/auth/logout').map(row => [row.path, row.status]), [['/auth/login', 200]]);
  assert.deepEqual(fixture.unexpected, []);
  assert.deepEqual(browser.fault, []);
  assert.equal(browser.blockedPage.size, 0);
  checkRedaction(fixture);
  report.status = 'pass';
} finally {
  rejectHeld();
  report.interceptionFaults = browser.fault;
  report.attempts = fixture.requests.filter(row => /^\/(?:auth\/|contacts$)/.test(row.path)).map(({ method, path, status }) => ({ method, path, status }));
  await browser.close();
  await writeFile(output, JSON.stringify(report, null, 2) + '\n');
}
console.log('pass: protected chunk guard, localized pending and failure, stable shell, Inbox recovery and authenticated reload');
