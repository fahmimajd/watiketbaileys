import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture, names } from './fixture.mjs';

const [build, output, reference, appearance] = process.argv.slice(2);
assert(build && output && (!appearance || ['--lawet-conversation', '--lawet-reliability'].includes(appearance)), 'Usage: node frontend/parity/run.mjs <frontend-build-path> <evidence-directory> [baseline-report.json] [--lawet-conversation|--lawet-reliability]');
const reliability = appearance === '--lawet-reliability';
const conversation = reliability || appearance === '--lawet-conversation';
const baseline = reference && JSON.parse(await readFile(reference, 'utf8'));
const fixture = createFixture();
const report = { browser: null, scenarios: [], screenshots: [], layoutOnly: null };
const target = resolve(output);
await mkdir(target, { recursive: true });
let browser;
const candidateOnly = [];
const counts = entries => Object.fromEntries(Object.entries(entries.reduce((all, entry) => {
  const key = entry.method ? `${entry.method} ${entry.path}` : `${entry.event}${entry.room ? ` ${entry.room}` : ''}`;
  all[key] = (all[key] || 0) + 1;
  return all;
}, {})).sort(([a], [b]) => a.localeCompare(b)));

async function scenario(name, run, extra = false) {
  const from = fixture.requests.length, start = fixture.socket.length;
  const outcome = { name, status: 'pass' };
  try { outcome.observed = await run(); } catch (error) { outcome.status = 'failed'; outcome.reason = error.message; }
  outcome.restCounts = counts(fixture.requests.slice(from));
  outcome.socketCounts = counts(fixture.socket.slice(start));
  if (extra) candidateOnly.push({ rest: [from, fixture.requests.length], socket: [start, fixture.socket.length] });
  report.scenarios.push(outcome);
  console.log(`${outcome.status}: ${name}${outcome.reason ? `: ${outcome.reason}` : ''}`);
}

try {
  browser = await openBrowser(resolve(build), fixture, { autoCloseHours: 0 });
  const { evaluate: page, cdp, viewport, navigate } = browser;
  report.browser = (await cdp('Browser.getVersion')).product;
  await viewport(1440);
  const pathIs = path => until(() => page(p => location.pathname === p, path), path);
  const visible = async (sel, text = null) => page((selector, match) => [...document.querySelectorAll(selector)].some(el => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility === 'visible' && !el.closest('[hidden]') && (match === null || el.textContent.trim() === match);
  }), sel, text);
  const see = (sel, text = null) => until(() => visible(sel, text), text || sel);
  const click = async (sel, text = null, last = false) => {
    const location = await until(() => page((selector, match, end) => {
      const matches = [...document.querySelectorAll(selector)].filter(el => (match === null || el.textContent.trim() === match) && el.checkVisibility({ visibilityProperty: true }) && !el.closest('[hidden]'));
      if (end) matches.reverse();
      for (const el of matches) {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        const r = el.getBoundingClientRect();
        const left = Math.max(0, r.left), right = Math.min(innerWidth, r.right);
        const top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom);
        if (left >= right || top >= bottom) continue;
        const x = (left + right) / 2, y = (top + bottom) / 2;
        if (el.contains(document.elementFromPoint(x, y))) return { x, y };
      }
    }, sel, text, last), `click ${text || sel}`);
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...location });
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...location });
  };
  const press = async (key, modifiers = 0) => {
    const windowsVirtualKeyCode = { Escape: 27, Enter: 13, Tab: 9 }[key];
    await cdp('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', key, code: key, windowsVirtualKeyCode, modifiers, ...(key === 'Enter' ? { text: '\r' } : {}) });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode });
  };
  const type = async (selector, text) => {
    await see(selector);
    await page(s => { document.querySelector(s).focus(); }, selector);
    await cdp('Input.insertText', { text });
  };
  const login = async role => {
    await type('input[name=email]', `${role}@fixture.invalid`);
    await type('input[name=password]', 'fixture-only-password');
    await click('button[type=submit]');
    await pathIs('/tickets');
    await see('[role=tab]');
    await until(() => fixture.rooms().some(r => r.includes('open') && r.includes('pending') && r.includes('notification')), 'inbox rooms');
  };
  const nav = path => click(`a[href="${path}"]`);
  const row = name => click('span', name);
  const tab = async name => {
    await page(n => {
      const el = [...document.querySelectorAll('[role=tab]')].find(t => t.textContent.trim().replace(/\d+$/, '').trim() === n);
      if (el) { el.setAttribute('data-parity-tab', ''); }
    }, name);
    await click('[data-parity-tab]');
    await page(() => document.querySelector('[data-parity-tab]')?.removeAttribute('data-parity-tab'));
  };
  const detail = id => see('span, h1, h2, h3', `${names[id - 101]} #${id}`);
  const waitRoom = room => until(() => fixture.rooms().some(rooms => rooms.includes(room)), `joined ${room}`);
  const request = (method, path, predicate = () => true, from = 0) => until(() => fixture.requests.slice(from).find(entry => entry.path === path && entry.method === method && predicate(entry)), `${method} ${path}`);
  const notices = () => page(() => window.parityNotifications);
  const notificationButton = '[aria-label="Open Notifications"]';
  const popoverRow = name => until(() => page(text => {
    const row = [...document.querySelectorAll('[role=presentation] [role=button], [role=dialog] button, [role=dialog] a')].find(el => [...el.querySelectorAll('span')].some(label => label.textContent.trim() === text));
    if (!row || !row.checkVisibility({ visibilityProperty: true })) return false;
    row.click();
    return true;
  }, name), 'notification ticket row');
  const back = async () => {
    const selector = 'button[aria-label="Back to inbox"], button[aria-label="Back to tickets"], #drawer-container .MuiCard-root > button:first-child';
    if (await visible(selector)) await click(selector);
    else await nav('/tickets');
    await pathIs('/tickets');
  };
  const composer = 'textarea:not([aria-hidden=true])';
  const scrollState = () => page(s => {
    const list = document.getElementById('messagesList');
    const el = document.querySelector(s);
    const quote = !!el?.value && !!document.querySelector('[aria-label="showRecorder"], [aria-label*="cancel reply" i], [aria-label*="remove quote" i]');
    return { top: list?.scrollTop, height: list?.scrollHeight, viewport: list?.clientHeight, draft: !!el?.value, quote };
  }, composer);
  const scrollAnchor = initial => page(initial => {
    const owner = document.querySelector('#messagesList');
    const bubbles = owner.querySelectorAll('[data-message-bubble]');
    if (initial) window.parityScrollAnchor = { owner, latest: bubbles[bubbles.length - 1] };
    const anchor = window.parityScrollAnchor;
    const bounds = owner.getBoundingClientRect();
    const latest = anchor.latest?.getBoundingClientRect();
    return { sameOwner: anchor.owner === owner, sameLatest: anchor.latest === bubbles[bubbles.length - 1],
      latestVisible: !!latest && latest.top < bounds.bottom && latest.bottom > bounds.top,
      messages: bubbles.length, scrolling: getComputedStyle(owner).overflowY === 'auto' };
  }, initial);
  const openInspector = async () => {
    const candidate = 'button[aria-controls*="inspector"], button[aria-label*="Contact details" i]';
    if (await visible(candidate)) await click(candidate);
    else await click('span, h1, h2, h3', `${names[0]} #101`);
    await see('a[href="tel:0000000000"]');
  };
  const closeInspector = async () => {
    await page(() => {
      const heading = [...document.querySelectorAll('p, h2, h3')].find(el => el.textContent.trim() === 'Contact details' && el.parentElement.querySelector('button'));
      const control = document.querySelector('button[aria-label*="close" i][aria-label*="contact" i], button[aria-label*="close" i][aria-label*="inspector" i]') || heading?.parentElement.querySelector('button');
      if (!control) throw new Error('Inspector close control not found');
      control.click();
    });
    await until(async () => !(await visible('a[href="tel:0000000000"]')), 'inspector closed');
  };
  const theme = async mode => {
    if (await page(() => localStorage.getItem('darkMode') === 'true') !== (mode === 'dark')) {
      await page(() => {
        const control = document.querySelector('header button[aria-label*="theme" i], header button[aria-label*="mode" i], header [role=switch], header input[type=checkbox]');
        if (!control) throw new Error('Theme control not found');
        control.click();
      });
      await until(() => page(dark => (localStorage.getItem('darkMode') === 'true') === dark, mode === 'dark'), `persisted ${mode} theme`);
    }
  };
  const geometry = () => page(() => {
    const root = document.documentElement;
    const width = root.clientWidth;
    const thread = document.getElementById('messagesList');
    const out = [...document.querySelectorAll('main button, main textarea, main [role=tab], header button')].filter(el => el.checkVisibility({ visibilityProperty: true }) && !el.closest('[hidden]')).map(el => {
      const r = el.getBoundingClientRect();
      return { tag: el.tagName.toLowerCase(), control: el.getAttribute('aria-label') || el.getAttribute('role') || null, x: Math.round(r.left), right: Math.round(r.right) };
    }).filter(r => r.right > width + 1 || r.x < -1);
    return { viewport: width, documentWidth: root.scrollWidth, bodyWidth: document.body.scrollWidth, mainWidth: document.querySelector('main')?.clientWidth, mainScrollWidth: document.querySelector('main')?.scrollWidth, transcriptWidth: thread?.clientWidth, transcriptScrollWidth: thread?.scrollWidth, bodyBackground: getComputedStyle(document.body).backgroundColor, offscreenControls: out };
  });
  const capture = async (mode, width, view, height) => {
    await viewport(width, height);
    await page(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
      document.scrollingElement.scrollLeft = 0;
      const main = document.querySelector('main');
      if (main) main.scrollLeft = 0;
      resolve();
    }))));
    const file = `${mode}-${width}${view === 'thread' ? '' : `-${view}`}.png`;
    await browser.screenshot(join(target, file), width, height);
    report.screenshots.push({ file, mode, width, height, view, ...(await geometry()) });
  };
  const hasOutline = selector => page(s => {
    const el = document.activeElement;
    if (!el?.matches(s)) return false;
    const style = getComputedStyle(el);
    return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
  }, selector);

  await scenario('network isolation', async () => {
    await navigate('/tickets/101');
    await pathIs('/login');
    const blocked = await page(async () => {
      try { await fetch('https://fixture-isolation.invalid/never'); return false; } catch { return true; }
    });
    assert(blocked);
    return { nonFixtureFetchRejected: blocked };
  });
  await scenario('protected route and operator login fallback', async () => {
    await pathIs('/login');
    assert.equal(await page(() => history.state?.state?.from?.pathname), '/tickets/101');
    await login('operator');
    assert.equal(await visible('main input[name=showAllTickets]'), false);
    assert.equal(await page(() => !!document.querySelector('a[href="/queues" i]')), false);
    await see('span', names[0]);
    assert.equal(await visible('span', names[4]), false);
    return { signedInPath: '/tickets', showAll: false, adminNav: false, otherQueueRow: false };
  });
  await scenario('deep link refresh and initial transcript', async () => {
    const from = fixture.requests.length;
    await navigate('/tickets/101');
    await pathIs('/tickets/101');
    await detail(101);
    await request('POST', '/auth/refresh_token', e => e.status === 200, from);
    await request('GET', '/messages/101', e => e.query.pageNumber === '1', from);
    await request('POST', '/messages/101/read', () => true, from);
    await waitRoom('101');
    if (reliability) await until(() => {
      const startup = fixture.requests.slice(from).filter(e => e.method === 'GET' && e.status === 200);
      return startup.filter(e => e.path === '/whatsapp').length === 3
        && startup.some(e => e.path === '/queue') && startup.some(e => e.path === '/contacts/51');
    }, 'deep-link startup REST complete before layout-only journey');
    return { rooms: fixture.rooms() };
  });
  await scenario('layout-only thread resize, theme, inspector and screenshot matrix', async () => {
    await detail(101);
    await see(`${composer}:enabled`);
    await delay(750);
    const rest = fixture.requests.length, socket = fixture.socket.length;
    await click('#messagesList [aria-label="Message options"]', null, true);
    await click('[role=menuitem]', 'Reply');
    await type(composer, 'Synthetic layout draft');
    const before = await scrollState();
    if (conversation) {
      const anchor = await scrollAnchor(true);
      assert.equal(anchor.messages, 20);
      assert(anchor.latestVisible && anchor.scrolling && before.top > 0);
    }
    for (const mode of ['light', 'dark']) {
      await viewport(1440);
      await theme(mode);
      for (const width of [1920, 1440, 1366, 1024, 768, 390]) await capture(mode, width, 'thread', width === 390 ? 844 : 900);
    }
    await viewport(1440);
    await theme('light');
    const inspectorTrigger = 'button[aria-controls="contact-inspector"]';
    const supportsInspectorFocus = await visible(inspectorTrigger);
    await openInspector();
    const openGeometry = await geometry();
    const inspectorDismissed = s => {
      const inspector = document.getElementById('contact-inspector');
      return (!inspector || inspector.hidden) && document.activeElement?.matches(s);
    };
    let escapeRestoresFocus;
    if (supportsInspectorFocus) {
      await until(() => page(() => document.activeElement?.matches('#contact-inspector button[aria-label="Close contact details"]')), 'inspector close receives focus');
      await press('Escape');
      await until(() => page(inspectorDismissed, inspectorTrigger), 'Escape closes inspector and restores opener focus');
      await until(() => hasOutline(inspectorTrigger), 'Inspector opener must show keyboard focus after Escape');
      await press('Enter');
      const close = '#contact-inspector button[aria-label="Close contact details"]';
      await until(() => hasOutline(close), 'visible inspector close keyboard focus');
      for (const width of [1920, 1366, 768, 390]) {
        await capture('light', width, 'inspector', width === 390 ? 844 : 900);
        await page(s => document.querySelector(s).focus(), close);
        await press('Tab', 8);
        assert.equal(await page(() => !!document.activeElement?.closest('[aria-label="Conversation"]') && !document.activeElement?.closest('#contact-inspector')), width === 1920, `Shift+Tab should ${width === 1920 ? 'reach' : 'skip'} the thread at ${width}px`);
      }
      await page(s => document.querySelector(s).focus(), close);
      await press('Escape');
      await until(() => page(inspectorDismissed, inspectorTrigger), 'phone inspector Escape restores opener focus');
      await until(() => hasOutline(inspectorTrigger), 'Phone inspector opener must show keyboard focus');
      await viewport(1440);
      escapeRestoresFocus = true;
    } else await closeInspector();
    await delay(650);
    const after = await scrollState();
    const delta = { rest: fixture.requests.slice(rest), socket: fixture.socket.slice(socket) };
    report.layoutOnly = { before, after, inspector: openGeometry, ...delta };
    if (conversation) {
      const anchor = report.layoutOnly.anchor = await scrollAnchor(false);
      assert.deepEqual(anchor, { sameOwner: true, sameLatest: true, latestVisible: true, messages: 20, scrolling: true });
      assert(after.top > 0, 'layout changes must not reset a scrolled transcript');
    }
    assert(before.quote && after.quote, 'Layout changes must retain the active quote');
    assert(after.draft);
    assert.equal(delta.rest.length, 0, 'Layout changes must not send REST requests');
    assert.equal(delta.socket.length, 0, 'Layout changes must not churn rooms');
    return { draftRetained: after.draft, quoteRetained: after.quote, scrollBefore: before.top, scrollAfter: after.top, escapeRestoresFocus };
  });
  await scenario('older transcript and failed then successful send', async () => {
    await detail(101);
    const from = fixture.requests.length;
    const before = await scrollState();
    if (conversation) await scrollAnchor(true);
    const firstMessage = await page(() => document.querySelector('#messagesList')?.textContent.includes('Earlier conversation'));
    if (!firstMessage) await page(() => { document.getElementById('messagesList').scrollTop = 1; });
    await request('GET', '/messages/101', e => e.query.pageNumber === '2');
    await see('#messagesList p, #messagesList div', 'Earlier conversation [1]');
    const afterPaging = await scrollState();
    if (conversation) {
      const anchor = await scrollAnchor(false);
      assert(anchor.sameOwner && anchor.sameLatest && anchor.messages === 28 && anchor.scrolling);
      assert(afterPaging.top > 0 && afterPaging.height > before.height, 'older messages must extend the same scroll surface');
      report.pagingAnchor = anchor;
    }
    await click('#messagesList [aria-label="Message options"]', null, true);
    await click('[role=menuitem]', 'Reply');
    await type(composer, ' fixture failure');
    await click('[aria-label="sendMessage"], [aria-label="Send message"]');
    const failed = await request('POST', '/messages/101', e => e.status === 400, from);
    const failure = 'Error sending WhatsApp message. Check connections page.';
    await see('.Toastify__toast-body, [role=alert]', reliability ? `${failure} Could not confirm delivery. Check the conversation before resending.` : failure);
    const retainedAfterFailure = (await scrollState()).draft;
    if (reliability) {
      const original = await page(s => document.querySelector(s).value, composer);
      assert(original.endsWith(' fixture failure'), 'failed send must preserve submitted input');
      await see('[aria-label="Cancel reply"]');
      await click('[aria-label="Cancel reply"]');
      await page(s => document.querySelector(s).select(), composer);
    }
    await type(composer, 'Synthetic outgoing echo');
    await click('[aria-label="sendMessage"], [aria-label="Send message"]');
    const sent = await request('POST', '/messages/101', e => e.status === 200, from);
    await until(() => page(() => document.querySelector('#messagesList').textContent.includes('Synthetic outgoing echo')), 'outgoing message rendered');
    if (reliability) await request('POST', '/messages/101/read', () => true, fixture.requests.indexOf(sent) + 1);
    return { failedDraftRetained: retainedAfterFailure, failedQuoteTarget: failed.body.quotedMsg, paging: { before, after: afterPaging } };
  });
  await scenario('current and off-thread incoming, outgoing suppression and read cleanup', async () => {
    await detail(101);
    assert.deepEqual(await notices(), []);
    fixture.deliver(101, 'Synthetic current-thread event');
    await see('#messagesList span, #messagesList div', 'Synthetic current-thread event');
    assert.deepEqual(await notices(), []);
    await until(() => fixture.socket.some(e => e.event === 'ticket' && e.action === 'updateUnread' && e.ticketId === 101), 'foreground unread cleared');
    await page(() => Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' }));
    try {
      fixture.deliver(101, 'Synthetic hidden-thread event');
      await until(async () => (await notices()).some(n => n.event === 'show' && n.ticketId === 101), 'hidden current-thread desktop notification');
    } finally {
      await page(() => { delete document.visibilityState; });
    }
    fixture.clearUnread(101);
    await until(async () => (await notices()).some(n => n.event === 'close' && n.ticketId === 101), 'hidden current-thread desktop notification closed');
    fixture.deliver(102, 'Synthetic off-thread event');
    await until(async () => (await notices()).some(n => n.event === 'show' && n.ticketId === 102), 'off-thread desktop notification');
    await click(notificationButton);
    await popoverRow(names[1]);
    await pathIs('/tickets/102');
    await detail(102);
    await waitRoom('102');
    await request('POST', '/messages/102/read');
    await until(() => fixture.socket.some(e => e.event === 'leaveRoom' && e.room === '101'), 'old thread room left');
    await click(notificationButton);
    await see('span', 'No notifications.');
    await press('Escape');
    await until(() => fixture.rooms().length === 1 && fixture.rooms()[0].includes('102'), 'pre-reload socket retired', 11000);
    return { desktop: await notices(), rooms: fixture.rooms() };
  });
  await scenario('open, pending and resolved tabs; ticket switching and cleanup', async () => {
    await back();
    await see('span', names[0]);
    await tab('Queue');
    await see('span', names[2]);
    await see('button, span', 'Accept');
    await tab('Resolved');
    await see('span', names[3]);
    await row(names[3]);
    await detail(104);
    await see(`${composer}:disabled`);
    await tab('Inbox');
    await tab('Working on');
    await row(names[0]);
    await detail(101);
    await row(names[1]);
    await detail(102);
    await back();
    await until(() => fixture.rooms().every(rooms => !rooms.some(room => /^\d+$/.test(room))), 'no selected thread rooms');
    return { rooms: fixture.rooms() };
  });
  await scenario('staged attachment, rapid switches and ticket lifecycle', async () => {
    await row(names[0]);
    await detail(101);
    await waitRoom('101');
    const file = await page(() => {
      const input = document.querySelector('input[type=file]');
      if (!input) return false;
      const files = new DataTransfer();
      files.items.add(new File(['synthetic'], 'fixture-attachment.txt', { type: 'text/plain' }));
      input.files = files.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    });
    assert(file, 'Attachment input not found');
    const cancelAttachment = '[aria-label="cancel-upload"], [aria-label="Cancel attachment"]';
    await see(cancelAttachment);
    await theme('dark');
    await see(cancelAttachment);
    await theme('light');
    await click(cancelAttachment);
    const from = fixture.requests.length, socket = fixture.socket.length;
    await row(names[1]);
    await row(names[0]);
    await row(names[1]);
    await detail(102);
    await waitRoom('102');
    await until(() => fixture.rooms().every(rooms => !rooms.includes('101')), 'rapid switch leaves old thread');
    await see(`${composer}:enabled`);
    assert.equal(await visible(cancelAttachment), false);
    assert(!fixture.requests.slice(from).some(request => request.method === 'POST' && /^\/messages\/\d+$/.test(request.path)));
    await click('button', 'Resolve');
    const resolve = await request('PUT', '/tickets/102', e => e.body.status === 'closed', from);
    assert.deepEqual(resolve.body, { status: 'closed', userId: 21 });
    await pathIs('/tickets');
    await tab('Resolved');
    await row(names[1]);
    await detail(102);
    await click('button', 'Reopen');
    const reopen = await request('PUT', '/tickets/102', e => e.body.status === 'open', from);
    assert.deepEqual(reopen.body, { status: 'open', userId: 21 });
    await see(`${composer}:enabled`);
    await tab('Inbox');
    return { attachmentStagingRetainedOnThemeChange: true, threadRooms: fixture.socket.slice(socket).filter(e => /^\d+$/.test(e.room)).map(({ event, room }) => [event, room]), resolvedAndReopened: 102 };
  });
  await scenario('ticket list pagination', async () => {
    await back();
    await tab('Resolved');
    fixture.enablePaging();
    await tab('Inbox');
    await tab('Working on');
    await see('span', 'Fixture page row 38');
    const scrolled = await page(() => {
      const label = [...document.querySelectorAll('span')].find(el => el.textContent.trim() === 'Fixture page row 38');
      for (let el = label?.parentElement; el; el = el.parentElement) {
        if (!/auto|scroll/.test(getComputedStyle(el).overflowY) || el.scrollHeight <= el.clientHeight) continue;
        el.scrollTop = el.scrollHeight;
        return true;
      }
      return false;
    });
    assert(scrolled, 'Scrollable inbox not found');
    const next = await request('GET', '/tickets', e => e.query.pageNumber === '2' && e.query.status === 'open');
    await see('span', 'Fixture page row 41');
    await see('span', names[0]);
    return { receivedSecondPage: next.status === 200, retainedFirstPage: true };
  });
  await scenario('operator queue filter, REST 403 retry, reconnect and logout', async () => {
    await back();
    const from = fixture.requests.length;
    fixture.rejectListOnce();
    await click('main [role=button]', 'Queues');
    await see('[role=option] span', 'Fixture Sales');
    assert.equal(await visible('[role=option] span', 'Fixture Support'), false);
    await click('[role=option] span', 'Fixture Sales');
    await press('Escape');
    await request('GET', '/tickets', e => e.status === 403, from);
    await request('POST', '/auth/refresh_token', e => e.status === 200, from);
    await request('GET', '/tickets', e => e.status === 200 && e.query.queueIds === '[]', from);
    await row(names[0]);
    await detail(101);
    await waitRoom('101');
    const expected = ['101', 'notification', 'open', 'pending'];
    await until(() => fixture.rooms().length === 1 && JSON.stringify(fixture.rooms()[0]) === JSON.stringify(expected), 'settled inbox and thread rooms');
    const start = fixture.socket.length;
    fixture.drop();
    await until(() => fixture.socket.slice(start).some(e => e.event === 'connect') && fixture.rooms().length === 1 && JSON.stringify(fixture.rooms()[0]) === JSON.stringify(expected), 'reconnect room replay');
    const replay = fixture.socket.slice(start).filter(e => e.event.startsWith('join')).map(e => e.room).sort();
    assert.deepEqual(replay, expected);
    await click('[aria-label="account of current user"], button[aria-label*="account" i]');
    await click('[role=menuitem]', 'Logout');
    await pathIs('/login');
    await request('DELETE', '/auth/logout');
    await until(() => !fixture.rooms().length, 'socket disconnected on logout');
    return { replay, activeConnections: fixture.rooms().length };
  });
  if (baseline) await scenario('phone back restores ticket row focus', async () => {
    try {
      await viewport(390, 844);
      await login('operator');
      const ticketRow = '[data-ticket-id="101"]';
      await see(ticketRow);
      await click(ticketRow);
      await detail(101);
      await waitRoom('101');
      const backButton = 'button[aria-label="Back to inbox"]';
      await see(backButton);
      assert.equal(await visible(ticketRow), false, 'Phone should show only the active thread');
      await page(s => document.querySelector(s).focus(), backButton);
      await press('Enter');
      await pathIs('/tickets');
      await until(() => page(s => document.activeElement?.matches(s), ticketRow), 'phone back restores ticket row focus');
      assert(await hasOutline(ticketRow), 'Restored ticket row must show keyboard focus');
      await capture('light', 390, 'inbox', 844);
      await until(() => fixture.rooms().every(rooms => !rooms.includes('101')), 'phone back leaves thread room');
      await theme('dark');
      await navigate('/tickets');
      await see('header [role=switch]:checked');
      assert.equal(await page(() => getComputedStyle(document.documentElement).colorScheme), 'dark');
      await theme('light');
      await navigate('/tickets');
      await see('header [role=switch]:not(:checked)');
      assert.equal(await page(() => getComputedStyle(document.documentElement).colorScheme), 'light');
      await viewport(1440);
      await click('button[aria-label="Account"]');
      await click('[role=menuitem]', 'Logout');
      await pathIs('/login');
      await until(() => !fixture.rooms().length, 'phone cleanup disconnects sockets');
      return { backRestoresRowFocus: true, themePersistedAfterReload: ['dark', 'light'] };
    } finally {
      await viewport(1440);
    }
  }, !baseline.scenarios.some(s => s.name === 'phone back restores ticket row focus'));
  await scenario('admin permissions, queue management and failed session refresh', async () => {
    await login('admin');
    await see('a[href="/queues" i]');
    await see('a[href="/users" i]');
    await see('a[href="/settings" i]');
    await see('main input[name=showAllTickets], main [role=switch]');
    await see('span', names[4]);
    await click('main [role=button]', 'Queues');
    await see('[role=option] span', 'Fixture Sales');
    await see('[role=option] span', 'Fixture Support');
    await press('Escape');
    await click('a[href="/queues" i]');
    await until(() => page(() => location.pathname.toLowerCase() === '/queues'), 'queue management route');
    await request('GET', '/queue');
    await see('td', 'Fixture Support');
    fixture.failRefresh();
    await navigate('/tickets/101');
    await pathIs('/login');
    await request('POST', '/auth/refresh_token', e => e.status === 401);
    assert.equal(await page(() => localStorage.getItem('token')), null);
    return { showAll: true, adminNav: true, refreshClearedToken: true };
  });
} catch (error) {
  report.blocker = error.message;
  process.exitCode = 1;
} finally {
  if (browser) {
    report.errors = Object.fromEntries(browser.errors);
    report.blockedOrigins = Object.fromEntries(browser.blocked);
    report.interceptionErrors = browser.fault;
    await browser.close();
  }
  checkRedaction(fixture);
  report.rest = { counts: counts(fixture.requests), events: fixture.requests };
  report.socket = { counts: counts(fixture.socket), events: fixture.socket };
  report.unexpected = fixture.unexpected;
  if (baseline) {
    const shared = (kind, entries) => entries.filter((_, i) => !candidateOnly.some(extra => i >= extra[kind][0] && i < extra[kind][1]));
    const sort = entries => entries.map(({ connection, ...entry }) => JSON.stringify(entry)).sort();
    const compare = (kind, before, after) => JSON.stringify(sort(before)) === JSON.stringify(sort(shared(kind, after)));
    report.comparison = {
      sharedHttpEventMultisetMatches: compare('rest', baseline.rest.events, report.rest.events),
      sharedSocketEventMultisetMatches: compare('socket', baseline.socket.events, report.socket.events),
      layout: report.screenshots.map(current => {
        const previous = baseline.screenshots.find(shot => shot.file === current.file);
        return { file: current.file, baselineOverflow: previous && previous.documentWidth - previous.width, currentOverflow: current.documentWidth - current.width, baselineOffscreenControls: previous?.offscreenControls.length, currentOffscreenControls: current.offscreenControls.length };
      }),
      scenarios: report.scenarios.map(current => {
        const previous = baseline.scenarios.find(s => s.name === current.name);
        return { name: current.name, baseline: previous?.status, current: current.status, restCountsMatch: JSON.stringify(previous?.restCounts) === JSON.stringify(current.restCounts), socketCountsMatch: JSON.stringify(previous?.socketCounts) === JSON.stringify(current.socketCounts) };
      }),
    };
  }
  const file = join(target, 'browser-parity.json');
  await writeFile(file, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`${report.screenshots.length} PNGs; ${report.scenarios.filter(s => s.status === 'pass').length}/${report.scenarios.length} scenarios; ${relative(process.cwd(), file)}`);
  if (report.blocker) console.error(report.blocker);
  if (report.scenarios.some(s => s.status === 'failed') || fixture.unexpected.length || browser?.fault.length) process.exitCode = 1;
}
