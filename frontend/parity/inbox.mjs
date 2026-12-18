import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture } from './fixture.mjs';

const [build, output, reference, mode] = process.argv.slice(2);
assert(build && output && (!mode || mode === '--phase-6c1'), 'Usage: node frontend/parity/inbox.mjs <build> <output> [before/measurements.json] [--phase-6c1]');
const before = reference && JSON.parse(await readFile(reference, 'utf8'));
const fixture = createFixture({ inbox: true });
await mkdir(output, { recursive: true });
const browser = await openBrowser(resolve(build), fixture, { fixedNow: '2025-01-15T13:00:00.000Z', autoCloseHours: 0 });
const { evaluate: page, cdp, viewport, navigate } = browser;
const report = { browser: (await cdp('Browser.getVersion')).product, autoCloseHours: 0, screenshots: {}, checks: {} };
const row = id => `section [data-ticket-id="${id}"]`;
const queues = '[aria-label="Queues"]';
const search = 'input[type=search]';
const toast = '[role=alert].Toastify__toast-body, .Toastify__toast [role=alert]';
const has = s => page(selector => [...document.querySelectorAll(selector)].some(el => el.checkVisibility()), s);
const see = s => until(() => has(s), s);
const hide = s => until(async () => !(await has(s)), `hidden ${s}`);
const paint = () => page(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const click = async s => {
  const point = await until(() => page(selector => {
    const el = [...document.querySelectorAll(selector)].find(node => node.checkVisibility());
    if (!el) return;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const { x, y, width, height } = el.getBoundingClientRect();
    const px = x + width / 2, py = y + height / 2;
    if (el.contains(document.elementFromPoint(px, py))) return { x: px, y: py };
  }, s), `click ${s}`);
  for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
};
const focus = s => page(selector => document.querySelector(selector).focus(), s);
const press = async (key, windowsVirtualKeyCode, modifiers = 0) => {
  const fields = { key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode, modifiers };
  await cdp('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...fields, ...(key === 'Enter' ? { text: '\r' } : {}) });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...fields });
};
const type = async (s, text) => { await see(s); await focus(s); await cdp('Input.insertText', { text }); };
const focused = s => until(() => page(selector => document.activeElement.matches(selector), s), `focus ${s}`);
const theme = async dark => {
  if (await page(() => document.querySelector('header [role=switch]').checked) !== dark) await click('header [role=switch]');
  await until(() => page(d => getComputedStyle(document.documentElement).colorScheme === (d ? 'dark' : 'light'), dark), 'theme');
};
const requests = () => fixture.requests.filter(e => e.method === 'GET' && e.path === '/tickets');
const waitForQuery = (from, fields, status = 200) => until(() => requests().slice(from).find(e =>
  e.status === status && Object.entries(fields).every(([k, v]) => e.query[k] === v)), JSON.stringify(fields));
const pendingTab = '#simple-tabpanel-open [role=tab]:nth-child(2)';
const workingTab = '#simple-tabpanel-open [role=tab]:first-child';

async function capture(name, width, height) {
  await page(async () => {
    const transitions = document.getAnimations().filter(a => a instanceof CSSTransition);
    await Promise.allSettled(transitions.map(a => a.finished));
  });
  await paint();
  const shot = await page(() => {
    const rect = el => el.getBoundingClientRect();
    const visible = el => el.checkVisibility();
    const panel = [...document.querySelectorAll('main section')].find(el => el.querySelector('#simple-tab-open'));
    const scroll = [...panel.querySelectorAll('div[name=closed]')].find(visible);
    const box = rect(scroll);
    const rows = [...scroll.querySelectorAll('[data-ticket-id]')];
    const rgb = color => color.match(/[\d.]+/g).slice(0, 3).map(Number);
    const luminance = color => rgb(color).reduce((sum, n, i) => {
      const x = n / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    }, 0);
    const contrast = (ink, paper) => {
      const [lo, hi] = [luminance(ink), luminance(paper)].sort((a, b) => a - b);
      return +((hi + 0.05) / (lo + 0.05)).toFixed(2);
    };
    const background = el => {
      for (let node = el; node; node = node.parentElement) {
        const bg = getComputedStyle(node).backgroundColor;
        if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
      }
    };
    const colors = (el, bg = background(el)) => {
      const { color, fontSize } = getComputedStyle(el);
      return { color, background: bg, fontSize, contrast: contrast(color, bg) };
    };
    const sample = id => {
      const el = scroll.querySelector(`[data-ticket-id="${id}"]`);
      if (!el) return null;
      const lines = [...el.querySelectorAll('.MuiListItemText-root .MuiTypography-root')];
      const avatar = el.querySelector('.MuiAvatar-root');
      const badge = el.querySelector('.MuiBadge-badge:not(.MuiBadge-invisible)');
      return { current: el.getAttribute('aria-current'), height: rect(el).height, width: rect(el).width,
        avatar: { width: rect(avatar).width, height: rect(avatar).height, text: avatar.textContent.trim(), image: !!avatar.querySelector('img')?.naturalWidth, ...colors(avatar) },
        lines: lines.map(line => ({ text: line.textContent.trim(), title: line.title,
          clipped: line.scrollWidth > line.clientWidth, ellipsis: getComputedStyle(line).textOverflow === 'ellipsis', ...colors(line) })),
        unread: badge && { text: badge.textContent, ...colors(badge) } };
    };
    const control = el => ({ text: el.textContent.trim(), height: rect(el).height, ...colors(el) });
    const controls = [...panel.querySelectorAll('button, [role=button], [role=tab], input')].filter(visible);
    const fullyVisible = rows.filter(el => { const r = rect(el); return r.top >= box.top - 0.01 && r.bottom <= box.bottom + 0.01; }).length;
    const error = document.querySelector('.Toastify__toast--error');
    return { width: innerWidth, height: innerHeight, theme: getComputedStyle(document.documentElement).colorScheme,
      documentOverflow: document.documentElement.scrollWidth - innerWidth, listOverflow: scroll.scrollWidth - scroll.clientWidth,
      controlsOutsideViewport: controls.filter(el => rect(el).left < -1 || rect(el).right > innerWidth + 1).map(el => el.textContent.trim()),
      header: box.top - rect(panel).top, listHeight: box.height, loaded: rows.length, fullyVisible,
      pitch: rows.length > 1 ? rect(rows[1]).top - rect(rows[0]).top : null,
      heading: panel.querySelector('h1').textContent, tabs: [...panel.querySelectorAll('[role=tab]')].map(control),
      search: panel.querySelector('input[type=search]')?.getBoundingClientRect().height ?? null,
      filter: control(panel.querySelector('[aria-label="Queues"]')),
      selected: sample(101), long: sample(102), pending: sample(103), longQueue: sample(105),
      error: error && colors(error), skeletons: scroll.querySelectorAll('.MuiSkeleton-root').length };
  });
  assert.equal(shot.width, width);
  assert.equal(shot.height, height);
  await browser.screenshot(join(output, `${name}.png`), width, height);
  report.screenshots[name] = shot;
}

try {
  await viewport(1366, 768);
  await navigate('/tickets');
  await type('input[name=email]', 'admin@fixture.invalid');
  await type('input[name=password]', 'fixture-only-password');
  await click('button[type=submit]');
  await see(row(212));
  assert(await has('main input[name=showAllTickets]'));
  await see(`${row(101)} img`);
  await focus(workingTab);
  await press('Tab', 9);
  await focused(row(101));
  const outline = await until(() => page(() => {
    const { outlineColor, outlineStyle, outlineWidth } = getComputedStyle(document.activeElement);
    return outlineStyle !== 'none' && parseFloat(outlineWidth) > 0 && { color: outlineColor, width: outlineWidth };
  }), 'visible row focus');
  await press('Enter', 13);
  await see(`${row(101)}[aria-current=true]`);
  await until(() => ['/messages/101', '/tickets/101', '/contacts/51', '/queue'].every(path => fixture.requests.some(e => e.path === path)) &&
    fixture.requests.some(e => e.method === 'POST' && e.path === '/messages/101/read') && fixture.requests.filter(e => e.path === '/whatsapp').length === 3,
  'selected ticket, transcript and inspector requests');
  await until(() => fixture.rooms().some(r => r.includes('101')), 'selected room');
  report.checks.keyboardSelection = { outline, ticket: 101 };
  const quiet = [fixture.requests.length, fixture.socket.length];
  for (const [size, w, h] of [['laptop', 1366, 768], ['desktop', 1920, 1080]]) {
    await viewport(w, h);
    for (const dark of [false, true]) {
      await theme(dark);
      await capture(`${size}-${dark ? 'dark' : 'light'}`, w, h);
    }
  }
  assert.deepEqual([fixture.requests.length, fixture.socket.length], quiet, 'viewport/theme changes must not fetch or rejoin');
  await click('a[href="/tickets"]');
  await until(() => page(() => location.pathname === '/tickets'), 'return to inbox');
  await viewport(390, 844);
  await theme(false);
  await capture('phone-390', 390, 844);
  await viewport(320, 640);
  await theme(true);
  await capture('phone-320', 320, 640);
  await focus(queues);
  await press('Enter', 13);
  await see('[role=option][data-value="12"][aria-selected=true]');
  await capture('queue-filter-320', 320, 640);
  let from = requests().length;
  await click('[role=option][data-value="12"]');
  await press('Escape', 27);
  await focused(queues);
  await waitForQuery(from, { status: 'open', queueIds: '[11]' });
  await waitForQuery(from, { status: 'pending', queueIds: '[11]' });
  await hide(row(105));
  await see(row(201));
  report.checks.queueFilter = '[11]';
  from = requests().length;
  await click(pendingTab);
  await see(row(103));
  await hide(`${row(103)} img`);
  await capture('pending-320', 320, 640);
  await click(workingTab);
  await see(row(201));
  assert.equal(requests().length, from, 'subtabs must reuse both loaded lists');
  await viewport(1366, 768);
  await theme(false);
  await page(s => { window.inboxQueue = document.querySelector(s); }, queues);
  await click('#simple-tab-search');
  await focused(search);
  assert(await page(s => window.inboxQueue === document.querySelector(s), queues), 'queue control remounted');
  await hide('div[name=closed] .MuiSkeleton-root');
  await capture('search-empty', 1366, 768);
  from = requests().length;
  await type(search, 'SHIPMENT 042');
  await waitForQuery(from, { searchParam: '[redacted]', queueIds: '[11]' });
  await see(row(102));
  await hide('div[name=closed] .MuiSkeleton-root');
  const retainsUnfilteredRows = await has(row(101));
  await capture('search-match', 1366, 768);
  from = requests().length;
  await press('a', 65, 2);
  await cdp('Input.insertText', { text: 'nothing matches this fixture' });
  await waitForQuery(from, { searchParam: '[redacted]', queueIds: '[11]' });
  await hide('div[name=closed] .MuiSkeleton-root');
  const retainsPreviousMatch = await has(row(102));
  await press('a', 65, 2);
  await press('Backspace', 8);
  await see('#simple-tab-open[aria-selected=true]');
  await see(row(101));
  report.checks.search = { match: 102, retainsUnfilteredRows, retainsPreviousMatch, clearReturnsToInbox: true };
  for (const dark of [false, true]) {
    await theme(dark);
    const reply = Promise.withResolvers();
    fixture.holdInboxList('closed', reply.promise);
    try {
      await click('#simple-tab-closed');
      await see('div[name=closed] .MuiSkeleton-root');
      await capture(`loading-${dark ? 'dark' : 'light'}`, 1366, 768);
    } finally {
      reply.resolve('error');
    }
    await see(toast);
    assert.match(await page(s => document.querySelector(s).textContent, toast), /Could not load tickets\. Try again\./);
    await hide('div[name=closed] .MuiSkeleton-root');
    await until(() => page(() => {
      const toast = document.querySelector('.Toastify__toast.inbox-ticket-error');
      const rect = toast?.getBoundingClientRect();
      return rect && rect.left >= 0 && rect.right <= innerWidth && !toast.getAnimations().length;
    }), 'inbox error toast fully in view');
    await capture(`error-${dark ? 'dark' : 'light'}`, 1366, 768);
    await hide(toast);
    await click('#simple-tab-open');
    await see(row(101));
  }
  await click('#simple-tab-closed');
  await see(row(104));
  report.checks.errorRecovery = { failedResponses: requests().filter(e => e.status === 500).length, recovered: 104 };
  await capture('resolved', 1366, 768);
  assert.equal(report.checks.errorRecovery.failedResponses, 2);
  await until(() => fixture.rooms().some(rooms => rooms.includes('closed') && !rooms.includes('open') && !rooms.includes('pending')), 'settled resolved subscription');
  report.comparedEvents = { rest: fixture.requests.length, socket: fixture.socket.length };
  if (before) {
    const shots = report.screenshots;
    for (const [name, shot] of Object.entries(shots)) {
      assert.equal(shot.documentOverflow, 0, name);
      assert.equal(shot.listOverflow, 0, name);
      assert.deepEqual(shot.controlsOutsideViewport, [], name);
    }
    assert(shots['loading-light'].skeletons && shots['loading-dark'].skeletons);
    for (const name of ['laptop-light', 'laptop-dark', 'desktop-light', 'desktop-dark']) {
      const shot = shots[name];
      assert(shot.header < before.screenshots[name].header && shot.fullyVisible >= 8, name);
      assert(shot.selected.height >= 56 && shot.selected.height <= 64);
      assert.equal(shot.selected.avatar.width, 30);
      assert(shot.selected.avatar.image && !shot.long.avatar.image);
      assert.equal(shot.long.avatar.text, 'BC');
      assert.equal(shot.selected.current, 'true');
      assert.equal(shot.long.unread.text, '3');
      assert(shot.long.unread.contrast >= 4.5 && shot.long.avatar.contrast >= 4.5);
      assert(shot.long.lines.filter(line => line.clipped).length >= 2);
      assert(shot.long.lines.every(line => line.contrast >= 4.5 && (!line.clipped || (line.ellipsis && line.title))));
      assert(shot.selected.lines.every(line => line.contrast >= 4.5));
    }
    assert.equal(shots['pending-320'].pending.avatar.text, 'FC');
    assert(!shots['pending-320'].pending.avatar.image);
    assert(shots['error-light'].error.contrast >= 4.5 && shots['error-dark'].error.contrast >= 4.5);
    assert.deepEqual(report.checks, { ...before.checks, keyboardSelection: report.checks.keyboardSelection });
    const multiset = (events, socket = false) => events.map(({ connection, ...entry }) => JSON.stringify(socket ? entry : { ...entry, connection })).sort();
    assert.deepEqual(multiset(fixture.requests), multiset(before.rest));
    assert.deepEqual(multiset(fixture.socket, true), multiset(before.socket.slice(0, before.comparedEvents.socket), true));
    report.checks.eventMultisetsMatch = true;

    await click('#simple-tab-open');
    await see(row(201));
    await viewport(320, 640);
    const loadedCount = selector => page(s => Number(document.querySelector(`${s} .MuiTab-wrapper span`).textContent), selector);
    assert.equal(await loadedCount(workingTab), 8);
    assert.equal(await loadedCount(pendingTab), 1);
    const newButton = '[aria-label="New conversation"]';
    await focus(newButton);
    await press('Enter', 13);
    await see('[role=dialog] #form-dialog-title');
    await press('Escape', 27);
    await hide('[role=dialog]');
    await focused(newButton);

    const all = 'main input[name=showAllTickets]';
    assert(await page(s => document.querySelector(s).checked, all));
    from = requests().length;
    await focus(all);
    await press(' ', 32);
    await waitForQuery(from, { status: 'open', showAll: 'false', queueIds: '[11]' });
    await hide(row(201));
    await hide(`${workingTab} .MuiTab-wrapper span`);
    assert.deepEqual(requests().slice(from).map(e => e.query.status), ['open']);
    assert.equal(await loadedCount(pendingTab), 1);
    await click(pendingTab);
    const accept = `${row(103)} button`;
    await see(accept);
    const release = Promise.withResolvers();
    fixture.holdInboxAccept(release.promise);
    try {
      await focus(accept);
      await press('Enter', 13);
      await see(`${accept}:disabled [role=progressbar]`);
      await capture('accept-loading-320', 320, 640);
      await press('Enter', 13);
    } finally {
      release.resolve();
    }
    await until(() => page(() => location.pathname === '/tickets/103'), 'accepted ticket route');
    assert.deepEqual(fixture.requests.filter(e => e.method === 'PUT'), [{ method: 'PUT', path: '/tickets/103', query: {},
      body: { status: 'open', userId: 22 }, authorization: 'synthetic-bearer', status: 200 }]);
    report.checks.controls = { newDialogReturnsFocus: true, allFiltersWorkingListOnly: true, loadedCounts: [8, 1, 0, 1],
      accept: { disabledWhilePending: true, requests: 1, openedTicket: 103 } };
  }
  if (mode === '--phase-6c1') {
    await click('#simple-tab-open');
    const all = 'main input[name=showAllTickets]';
    if (await page(s => document.querySelector(s).checked, all)) {
      const from = requests().length;
      await focus(all);
      await press(' ', 32);
      await waitForQuery(from, { status: 'open', showAll: 'false' });
    }
    await until(() => fixture.rooms().some(rooms => rooms.includes('open') && rooms.includes('notification')), 'live list and unread subscriptions');
    const rowId = 999;
    const popover = `[role=presentation] [data-ticket-id="${rowId}"]`;
    const liveTicket = (userId, unreadMessages, status = 'open') => ({
      id: rowId, status, userId, queueId: null, unreadMessages,
      contact: { id: rowId, name: 'Synthetic handoff', number: '0000000000' }, lastMessage: 'Synthetic preview',
      updatedAt: '2025-01-15T12:00:00Z', createdAt: '2025-01-15T12:00:00Z'
    });
    const update = (userId, unreadMessages, status) => fixture.emit('ticket', { action: 'update', ticket: liveTicket(userId, unreadMessages, status) }, ['open', 'notification']);
    const bell = 'button[aria-label="Open Notifications"]';
    await click(bell);
    update(22, 2);
    await see(popover);
    await press('Escape', 27);
    await see(row(rowId));
    update(21, 2);
    await hide(row(rowId));
    await click(bell);
    await see(popover);
    update(21, 0);
    await hide(popover);
    await press('Escape', 27);
    const incoming = liveTicket(22, 1);
    fixture.emit('appMessage', { action: 'create', ticket: incoming, contact: incoming.contact,
      message: { id: 'synthetic-live', ticketId: rowId, body: 'Synthetic alert', read: false } }, ['notification']);
    const alert = event => page(({ id, event }) => window.parityNotifications.some(n => n.ticketId === id && n.event === event), { id: rowId, event });
    await until(() => alert('show'), 'desktop alert shown');
    update(22, 1, 'closed');
    await until(() => alert('close'), 'closing dismisses the desktop alert');
    report.checks.liveHandoff = { unreadUpsert: true, filteredListRemoval: true, adminUnreadScope: true, readRemoval: true, closeDismissesDesktop: true };
    const unfilteredStart = requests().length;
    await click('#simple-tab-search');
    await waitForQuery(unfilteredStart, { searchParam: '[redacted]', queueIds: '[11]' });
    await hide('#simple-tabpanel-search [aria-busy=true]');
    const searchStart = requests().length;
    await type(search, 'SHIPMENT 042');
    await waitForQuery(searchStart, { searchParam: '[redacted]', queueIds: '[11]' });
    const searchRow = id => `#simple-tabpanel-search [data-ticket-id="${id}"]`;
    await see(searchRow(102));
    const beforeArchive = requests().length;
    const archive = (ticketId, queueId, queue = null) => fixture.emit('ticket', {
      action: 'archive', ticketId, queueId, queue, unreadMessages: 0,
    }, ['notification']);
    archive(999, 11);
    const sales = { id: 11, name: 'Fixture Sales', color: '#167365' };
    archive(102, 11, sales);
    await until(() => page(s => [...document.querySelectorAll(s)].some(el => el.checkVisibility() &&
      el.textContent.includes('Resolved') && el.textContent.includes('Fixture Sales')), searchRow(102)), 'matching Search archive updates status and queue');
    assert(!(await has(searchRow(999))), 'archive metadata cannot insert a Search match');
    archive(102, 12);
    await hide(searchRow(102));
    fixture.emit('ticket', { action: 'update', ticket: { id: 102, status: 'pending', queueId: 11 } }, ['notification']);
    await paint();
    assert(!(await has(searchRow(102))), 'matching updates do not reinsert an evicted Search row');
    assert.deepEqual(requests().slice(beforeArchive), [], 'Search archive reconciliation does not refetch');
    const beforeCasey = requests().length;
    await press('a', 65, 2);
    await cdp('Input.insertText', { text: 'Fixture Casey' });
    await waitForQuery(beforeCasey, { searchParam: '[redacted]', queueIds: '[11]' });
    await hide('#simple-tabpanel-search [aria-busy=true]');
    await see(`${searchRow(103)} button`);
    archive(103, 11, sales);
    await hide(`${searchRow(103)} button`);
    await see(searchRow(103));
    const reopened = { ...liveTicket(null, 2, 'pending'), id: 103, queueId: 11, queue: sales,
      contact: { id: 53, name: 'Fixture Casey', number: '0000000002' }, lastMessage: 'Reopened Search preview' };
    fixture.emit('ticket', { action: 'update', ticket: reopened }, ['notification']);
    const delivered = async id => {
      const ticket = { ...incoming, id };
      fixture.emit('appMessage', { action: 'create', ticket, contact: ticket.contact,
        message: { id: `synthetic-${id}`, ticketId: id, body: 'Synthetic checkpoint', read: false } }, ['notification']);
      await until(() => page(id => window.parityNotifications.some(n => n.ticketId === id && n.event === 'show'), id), 'socket checkpoint delivered');
    };
    await delivered(998);
    const reopenVisible = await has(`${searchRow(103)} button`) &&
      await page(s => document.querySelector(s).textContent.includes('Reopened Search preview'), searchRow(103));
    fixture.emit('ticket', { action: 'remove', ticketId: 103 }, ['notification']);
    await hide(searchRow(103));
    let heldIds;
    const release = Promise.withResolvers();
    const beforeHeldPage = requests().length;
    const term = '000000000';
    fixture.holdInboxSearch(term, ids => { heldIds = ids; }, release.promise);
    try {
      await press('a', 65, 2);
      await cdp('Input.insertText', { text: term });
      await until(() => heldIds, 'Search snapshot held');
      for (const id of [101, 102, 103, 104, 201]) assert(heldIds.includes(id), `held Search snapshot includes ${id}`);
      fixture.emit('ticket', { action: 'remove', ticketId: 101 }, ['notification']);
      archive(102, 11, sales);
      archive(103, 12);
      archive(104, 12);
      fixture.emit('ticket', { action: 'update', ticket: {
        ...reopened, id: 104, status: 'open', contact: { id: 54, name: 'Fixture Drew', number: '0000000003' },
        lastMessage: 'Returned to the selected queue',
      } }, ['notification']);
      await delivered(997);
      assert(!(await has(searchRow(104))), 'queue restoration does not insert a Search match before REST');
    } finally {
      release.resolve();
    }
    await waitForQuery(beforeHeldPage, { searchParam: '[redacted]', queueIds: '[11]' });
    await hide('#simple-tabpanel-search [aria-busy=true]');
    await see(searchRow(201));
    await paint();
    report.checks.searchArchive = { refresh: true, acceptRemoved: true, queueRemoval: true, scopeRemoval: true, noInsert: true,
      reopenVisible, delayedScopeLoss: !(await has(searchRow(101))), delayedQueueLoss: !(await has(searchRow(103))),
      delayedArchive: await page(s => document.querySelector(s)?.textContent.includes('Resolved') ?? false, searchRow(102)),
      queueRestored: await page(s => document.querySelector(s)?.textContent.includes('Returned to the selected queue') ?? false, searchRow(104)),
      delayedPageRequests: requests().slice(beforeHeldPage).length };
    assert.deepEqual(report.checks.searchArchive, { refresh: true, acceptRemoved: true, queueRemoval: true, scopeRemoval: true, noInsert: true,
      reopenVisible: true, delayedScopeLoss: true, delayedQueueLoss: true, delayedArchive: true, queueRestored: true, delayedPageRequests: 1 });

    const obsolete = Promise.withResolvers();
    const latest = Promise.withResolvers();
    let obsoleteIds, latestIds;
    try {
      fixture.holdInboxSearch('fixture casey', ids => { obsoleteIds = ids; }, obsolete.promise);
      await press('a', 65, 2);
      await cdp('Input.insertText', { text: 'Fixture Casey' });
      assert((await until(() => obsoleteIds, 'obsolete Search snapshot')).includes(103));
      fixture.holdInboxSearch('shipment 042', ids => { latestIds = ids; }, latest.promise);
      await press('a', 65, 2);
      await cdp('Input.insertText', { text: 'Shipment 042' });
      assert((await until(() => latestIds, 'latest Search snapshot')).includes(102));
      const fromObsolete = requests().length;
      obsolete.resolve();
      await waitForQuery(fromObsolete, { searchParam: '[redacted]', queueIds: '[11]' });
      await paint();
      assert(!(await has(searchRow(103))), 'superseded query cannot insert a Search match');
      await see('#simple-tabpanel-search [aria-busy=true]');
    } finally {
      obsolete.resolve();
      latest.resolve();
    }
    await hide('#simple-tabpanel-search [aria-busy=true]');
    assert(!(await has(searchRow(103))), 'superseded result stays absent after the latest response');
    report.checks.searchArchive.supersededPageIgnored = true;
  }
  assert.deepEqual(fixture.unexpected, []);
  const browserBackground = new Set(['http://edge.microsoft.com', ...[
    'edge.microsoft.com', 'www.bing.com', 'arc.msn.com', 'mss.office.com', 'substrate.office.com',
    'prod.rewardsplatform.microsoft.com', 'turing-writingassistance.edge.microsoft.com',
  ].map(host => `CONNECT://${host}:443`)]);
  assert.deepEqual([...browser.blocked.keys()].filter(origin => !browserBackground.has(origin)), []);
  assert.deepEqual([...browser.blockedPage], []);
  assert.deepEqual(browser.fault, []);
  assert(![...browser.errors.keys()].some(key => key.startsWith('uncaught:')));
} catch (error) {
  report.failure = error.stack;
  throw error;
} finally {
  await browser.close();
  checkRedaction(fixture);
  Object.assign(report, { rest: fixture.requests, socket: fixture.socket, unexpected: fixture.unexpected,
    blocked: Object.fromEntries(browser.blocked), blockedPage: Object.fromEntries(browser.blockedPage),
    faults: browser.fault, browserErrors: Object.fromEntries(browser.errors) });
  await writeFile(join(output, 'measurements.json'), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(`${Object.keys(report.screenshots).length} original PNGs; inbox checks passed: ${output}`);
