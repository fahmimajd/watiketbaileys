import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { createFixture, checkRedaction } from './fixture.mjs';

const [build, output, checkpoint, mode = 'after', option] = process.argv.slice(2);
const phase6c1 = option === '--phase-6c1';
assert(build && output && ['1', '2', '3'].includes(checkpoint), 'Usage: management.mjs BUILD OUTPUT 1|2|3 before|after|red');
await mkdir(output, { recursive: true });
const report = { checkpoint, mode, journeys: [], rest: [], socket: [] };
const main = '#workspace-content';
const dialog = '[role=dialog]';
const number = '0000000055';
const contacts = [{ id: 70, name: 'Fixture Receiving', email: '', number }];
const users = [{ id: 73, name: 'Fixture Dispatch', email: 'dispatch@example.invalid', profile: 'user', queues: [] }];
const timestamp = '2025-01-15T12:30:00.000Z';

async function visit(role, run, routes = []) {
  const fixture = createFixture();
  const original = fixture.rest;
  const expected = [];
  const requests = [];
  const fixtures = new Map(routes);
  fixture.rest = async (req, res, url) => {
    const path = url.pathname.replace(/\/$/, '');
    const method = req.method;
    const query = Object.fromEntries(url.searchParams);
    const next = expected[0];
    const route = `${method} ${path}`;
    const handler = fixtures.get(route);
    if (!handler && route !== next?.route) {
      const before = fixture.unexpected.length;
      await original(req, res, url);
      if (fixture.unexpected.length > before && /^\/(?:queue|whatsapp|whatsappsession|quickAnswers|settings|users)(?:\/\d+)?$/i.test(path)) {
        fixture.unexpected.at(-1).path = path;
      }
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    try {
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : undefined;
      assert(req.headers.authorization === `Bearer synthetic-${role === 'admin' ? 'admin' : 'user'}`);
      let data, status;
      if (route === next?.route) {
        const [, response, code] = next.reply(body, query);
        data = response;
        status = code ?? 200;
        expected.shift();
      } else {
        [data, status = 200] = await handler(query);
      }
      requests.push({ method, path, query, ...(body && { fields: Object.keys(body), exactBodyMatch: true }), status, authorization: 'synthetic-bearer' });
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(data));
    } catch {
      fixture.unexpected.push({ path, method, error: 'management contract mismatch' });
      res.writeHead(400).end();
    }
  };
  const browser = await openBrowser(resolve(build), fixture, { autoCloseHours: 0, fixedNow: checkpoint === '2' ? undefined : Date.parse(timestamp) });
  const { evaluate: page, cdp } = browser;
  const see = selector => until(() => page(s => document.querySelector(s)?.checkVisibility(), selector), selector);
  const click = async selector => {
    await see(selector);
    await page(s => { const el = document.querySelector(s); el.focus(); el.click(); }, selector);
  };
  const button = async (scope, text) => {
    await until(() => page((s, t) => [...document.querySelectorAll(`${s} button`)].some(el => el.textContent.trim() === t && !el.disabled), scope, text), text);
    await page((s, t) => { const el = [...document.querySelectorAll(`${s} button`)].find(el => el.textContent.trim() === t); el.focus(); el.click(); }, scope, text);
  };
  const text = (scope, value) => until(() => page((s, t) => document.querySelector(s)?.textContent.includes(t), scope, value), `${scope}: ${value}`);
  const fill = async (selector, value) => {
    await see(selector);
    await page(s => { const el = document.querySelector(s); el.focus(); el.select(); }, selector);
    await cdp('Input.insertText', { text: value });
  };
  const go = path => click(`#workspace-navigation a[href="${path}"]`);
  const closed = () => until(() => page(s => !document.querySelector(s), dialog), 'dialog closed');
  const press = async (key, code, modifiers = 0) => {
    for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key, windowsVirtualKeyCode: code, modifiers });
  };
  const expect = (route, body, response, status, query = {}) => expected.push({ route, reply(actual, params) {
    assert.deepEqual(actual, body);
    assert.deepEqual(params, query);
    return [true, response, status];
  } });
  const settled = () => until(() => !expected.length, 'expected management requests');
  const emit = (name, action, row) => {
    const id = row.id;
    fixture.broadcast(name, { action, [action === 'delete' ? `${name}Id` : name]: action === 'delete' ? id : row });
  };
  const confirm = async (open, route, response, emitUpdate, body) => {
    const before = requests.length;
    await open();
    await button(dialog, 'Cancel');
    await closed();
    assert.equal(requests.length, before, `${route}: cancel is silent`);
    await open();
    expect(route, body, response);
    await button(dialog, 'Ok');
    await closed();
    await settled();
    emitUpdate?.();
  };
  try {
    await browser.viewport(800, 520);
    await browser.navigate('/login');
    await fill('input[name=email]', `${role}@fixture.invalid`);
    await fill('input[name=password]', 'fixture-only-password');
    await click('form button[type=submit]');
    await until(() => fixture.rooms().some(rooms => rooms.includes('notification')), 'notification room');
    await run({ browser, page, see, click, button, text, fill, go, closed, press, expect, settled, emit, confirm, requests, fixtures, fixture });
    assert.deepEqual(expected, []);
    assert.deepEqual(fixture.unexpected, []);
    assert.deepEqual(browser.fault, []);
    assert.deepEqual([...browser.blockedPage], []);
    checkRedaction(fixture);
  } finally {
    await browser.close();
    report.rest.push({ role, management: requests, surrounding: fixture.requests });
    report.socket.push({ role, events: fixture.socket });
  }
}

async function lists() {
  await visit('admin', async ({ browser, page, see, click, button, text, fill, go, closed, press, expect, settled, emit, confirm, requests, fixtures }) => {
    for (const [path, key, add, row, event] of [['/contacts', 'contacts', 'Add Contact', contacts[0], 'contact'], ['/users', 'users', 'Add user', users[0], 'user']]) {
      const records = Array.from({ length: 20 }, (_, index) => index === 0 ? row : { ...row, id: row.id + index + 100, name: `Fixture row ${index}` });
      const pageTwo = { ...row, id: row.id + 200, name: 'Fixture next page' };
      fixtures.set(`GET ${path}`, query => {
        assert(['', 'fixture', 'absent', 'error'].includes(query.searchParam));
        assert(['1', '2'].includes(query.pageNumber));
        assert.equal(Object.keys(query).length, 2);
        if (query.searchParam === 'error') return [{ error: 'ERR_FIXTURE' }, 500];
        return [{ [key]: query.searchParam === 'absent' ? [] : query.pageNumber === '1' ? records : [pageTwo], hasMore: query.pageNumber === '1' && query.searchParam !== 'absent' }];
      });
      await go(path);
      await text('tbody', row.name);
      if (mode !== 'before') {
        assert(await page(() => {
          const region = document.querySelector('main [role=region][tabindex="0"]');
          return region?.querySelector('table') && document.getElementById(region.getAttribute('aria-labelledby'))?.textContent;
        }), 'Management table must live in a focusable named region');
        if (mode === 'red') return;
      }
      const before = requests.length;
      await fill('main input[type=search]', 'FIX');
      await fill('main input[type=search]', 'FIXTURE');
      await until(() => requests.some(r => r.path === path && r.query.searchParam === 'fixture'), 'debounced query');
      assert.deepEqual(requests.slice(before).map(r => r.query), [{ searchParam: 'fixture', pageNumber: '1' }]);
      await text('tbody', row.name);
      await page(() => { const owner = document.querySelector('main table').parentElement; owner.scrollTop = owner.scrollHeight; });
      await text('tbody', pageTwo.name);
      assert.equal(requests.at(-1).query.pageNumber, '2');
      await fill('main input[type=search]', 'ABSENT');
      await until(() => requests.some(r => r.path === path && r.query.searchParam === 'absent'), 'empty search');
      if (mode === 'after') await text('tbody', 'No records found.');
      await fill('main input[type=search]', 'ERROR');
      await until(() => requests.some(r => r.path === path && r.status === 500), 'rejected search');
      if (mode === 'after') await text('tbody', 'Could not load records.');
      await fill('main input[type=search]', 'FIXTURE');
      await text('tbody', row.name);
      const selector = `${dialog} form button[type=submit]`;
      await button(main, add);
      if (mode === 'after' && event === 'user') {
        assert.equal(await page(s => document.querySelector(s).querySelectorAll('[aria-haspopup=listbox]').length, dialog), 3);
      }
      const beforeInvalid = requests.filter(r => r.method !== 'GET').length;
      await click(selector);
      await text(dialog, 'Required');
      assert.equal(requests.filter(r => r.method !== 'GET').length, beforeInvalid);
      const name = 'Fixture Created';
      const email = 'created@example.invalid';
      await fill(`${dialog} input[name=name]`, name);
      await fill(`${dialog} input[name=email]`, email);
      if (event === 'contact') await fill(`${dialog} input[name=number]`, number);
      const payload = event === 'contact' ? { name, number, email } : { name, email, password: '', profile: 'user', whatsappId: false, queueIds: [] };
      const created = { ...row, id: row.id + 500, name, email };
      expect(`POST ${path}`, payload, created);
      await click(selector);
      await settled();
      await closed();
      if (mode === 'after') assert.equal(await page(() => document.activeElement.textContent.trim()), add);
      emit(event, 'create', created);
      await text('tbody tr:first-child', name);
      const rowAction = index => click(`main tbody tr:first-child button:nth-of-type(${index})`);
      const detail = `${path}/${created.id}`;
      expect(`GET ${detail}`, undefined, created);
      await rowAction(event === 'contact' ? 2 : 1);
      await settled();
      await until(() => page(s => document.querySelector(s)?.value === 'Fixture Created', `${dialog} input[name=name]`), 'edit populated');
      const updated = { ...created, name: 'Fixture Updated' };
      await fill(`${dialog} input[name=name]`, updated.name);
      const edit = event === 'contact' ? updated : { password: '', ...updated, whatsappId: '', queueIds: [] };
      expect(`PUT ${detail}`, edit, updated);
      await click(selector);
      await settled();
      await closed();
      emit(event, 'update', updated);
      await text('tbody tr:first-child', updated.name);
      await confirm(() => rowAction(event === 'contact' ? 3 : 2), `DELETE ${detail}`, {}, () => emit(event, 'delete', updated));
      await until(() => page(() => !document.querySelector('tbody').textContent.includes('Fixture Updated')), 'socket delete removed row');
      report.journeys.push(`${key}: debounce, page 2, empty/error/recovery, validation, CRUD and confirmation`);
    }
    await go('/contacts');
    await text('tbody', contacts[0].name);
    await button(main, 'Import Contacts');
    await button(dialog, 'Cancel');
    await closed();
    assert(!requests.some(r => r.path === '/contacts/import'));
    expect('POST /contacts/import', undefined, {});
    await button(main, 'Import Contacts');
    await button(dialog, 'Ok');
    await settled();
    await until(() => requests.filter(r => r.path === '/contacts' && r.query.searchParam === '').length >= 3, 'import reload');
    await text('tbody', contacts[0].name);
    expect('POST /tickets', { contactId: contacts[0].id, userId: 22, status: 'open' }, { id: 101 });
    await click('main tbody tr:first-child button:first-of-type');
    await settled();
    await until(() => page(() => location.pathname === '/tickets/101'), 'ticket opened from contact');
    report.journeys.push('contact import and ticket creation');
  });
  await visit('operator', async ({ browser, page, click, button, text, go, press, closed, fixtures }) => {
    fixtures.set('GET /contacts', () => [{ contacts, hasMore: false }]);
    await go('/contacts');
    await text('tbody', contacts[0].name);
    assert.equal(await page(() => document.querySelector('tbody tr').querySelectorAll('button').length), 2);
    await browser.viewport(320, 640);
    if (mode === 'after') {
      const search = 'main input[type=search]';
      await page(s => document.querySelector(s).focus(), search);
      for (let i = 0; i < 3; i++) await press('Tab', 9);
      assert(await page(() => document.activeElement.matches('main [role=region]')));
      assert.equal(await page(() => getComputedStyle(document.activeElement).outlineWidth), '2px');
      await press('ArrowRight', 39);
      await until(() => page(() => document.activeElement.scrollLeft > 0), 'keyboard scrolls the table');
    }
    await click('header button[aria-label=Account]');
    await seeProfile();
    if (mode === 'after') {
      assert(await page(s => document.querySelector(s)?.hasAttribute('aria-labelledby'), dialog));
      await press('Tab', 9);
      assert(await page(s => document.activeElement.closest(s) !== null, dialog));
    }
    await press('Escape', 27);
    await closed();
    report.journeys.push('operator contact role and account dialog');
    async function seeProfile() {
      const menu = await until(() => page(() => [...document.querySelectorAll('[role=menuitem]')].some(el => el.textContent.trim() === 'Profile')), 'profile menu');
      assert(menu);
      await page(() => [...document.querySelectorAll('[role=menuitem]')].find(el => el.textContent.trim() === 'Profile').click());
      await until(() => page(s => !!document.querySelector(`${s} form`), dialog), 'profile dialog');
      assert(!await page(() => !!document.querySelector('#profile-selection')));
    }
  });
}

async function connectionsAndQueues() {
  const first = { id: 31, name: 'Fixture Main', status: 'CONNECTED', isDefault: true, updatedAt: timestamp, queues: [] };
  const backup = { ...first, id: 32, name: 'Fixture Backup', status: 'DISCONNECTED', isDefault: false, updatedAt: 'invalid' };
  const sale = { id: 11, name: 'Fixture Sales', color: '#b80000', greetingMessage: 'dispatch'.repeat(32) };
  const list = mode === 'red' ? [first] : [first, backup, { id: 33, name: 'Fixture Missing' }];
  const routes = [['GET /whatsapp', () => [list]], ['GET /queue', () => [[sale]]]];
  const refresh = (fixture, connection, remove = false) => {
    const index = list.findIndex(row => row.id === connection.id);
    if (remove) list.splice(index, 1);
    else if (index === -1) list.push(connection);
    else list[index] = connection;
    fixture.broadcast('whatsapp', { action: 'refresh' });
  };
  await visit('admin', async ({ browser, page, see, click, button, text, fill, go, closed, press, expect, settled, emit, confirm, requests, fixtures, fixture }) => {
    await go('/connections');
    await text('tbody', first.name);
    assert(await page(() => document.querySelector('tbody tr')?.cells[1].innerText.trim() === 'Connected'),
      'Connection status must be visible text inside the status cell');
    if (mode === 'red') return;
    assert(await page(() => {
      const rows = document.querySelectorAll('tbody tr');
      return /^15\/01\/25 \d\d:\d\d$/.test(rows[0].cells[3].textContent) && rows[1].cells[3].textContent === '–' &&
        rows[2].cells[3].textContent === '–' && rows[2].cells[1].textContent === 'Unknown';
    }), 'Valid, invalid and missing dates');
    const status = 'tbody tr:nth-child(2) td:nth-child(2)';
    const session = (status, qrcode = '') => {
      fixture.broadcast('whatsappSession', { action: 'update', session: { ...backup, status } });
      fixture.broadcast('whatsappPairing', { id: backup.id, qrcode, complete: status === 'TIMEOUT' || status === 'DISCONNECTED' });
    };
    expect('POST /whatsappsession/32', undefined, {});
    await button(main, 'Try Again');
    await settled();
    session('OPENING');
    await text(status, 'Connecting');
    assert(await page(() => document.querySelector('tbody tr:nth-child(2) td:nth-child(3) button')?.disabled));
    session('DISCONNECTED');
    expect('PUT /whatsappsession/32', undefined, {});
    await button(main, 'New QR CODE');
    await settled();
    session('qrcode', 'management-canvas-fixture');
    expect('GET /whatsappsession/32', undefined, { qrcode: '' });
    await browser.viewport(320, 700);
    await button(main, 'QR CODE');
    await settled();
    await text(`${dialog}[aria-labelledby="qr-dialog-title"]`, 'Waiting for QR code');
    session('qrcode', 'management-canvas-fixture-first');
    await see(`${dialog} canvas`);
    assert(await page(() => {
      const canvas = document.querySelector('[role=dialog] canvas');
      const box = canvas.getBoundingClientRect();
      window.firstFixtureCanvas = canvas.toDataURL();
      return box.width > 0 && box.width <= 256 && Math.abs(box.width - box.height) < 1 && box.right <= innerWidth;
    }), 'QR canvas fits phone dialog');
    session('qrcode', 'management-canvas-fixture-second');
    await until(() => page(() => {
      const canvas = document.querySelector('[role=dialog] canvas');
      return canvas && canvas.toDataURL() !== window.firstFixtureCanvas;
    }), 'matching QR update');
    session('TIMEOUT');
    await closed();
    await text(status, 'Timed out');
    await confirm(() => button('tbody tr:nth-child(2)', 'Disconnect'), 'DELETE /whatsappsession/32', {}, () => session('DISCONNECTED'));
    await text(status, 'Disconnected');
    report.journeys.push('connection dates and session transitions');

    const form = { name: 'Fixture New', greetingMessage: '', farewellMessage: '', isDefault: false, queueIds: [11] };
    const created = { ...first, ...form, id: 34, queues: [sale] };
    await button(main, 'Add WhatsApp');
    await see(`${dialog}[aria-labelledby="connection-dialog-title"]`);
    await button(dialog, 'Add');
    await text(dialog, 'Required');
    await fill(`${dialog} input[name=name]`, form.name);
    await click(`${dialog} [role=button][aria-haspopup=listbox]`);
    await press('ArrowDown', 40);
    await click('[role=option][data-value="11"]');
    await press('Escape', 27);
    expect('POST /whatsapp', form, created);
    await button(dialog, 'Add');
    await settled();
    await closed();
    refresh(fixture, created);
    await text('tbody', form.name);
    const { queueIds, ...detail } = created;
    expect('GET /whatsapp/34', undefined, detail);
    await click('button[aria-label="Edit Fixture New"]');
    await settled();
    await text(dialog, sale.name);
    await fill(`${dialog} input[name=name]`, 'Fixture Edited');
    const edited = { ...detail, name: 'Fixture Edited' };
    expect('PUT /whatsapp/34', { ...edited, queueIds }, edited);
    await button(dialog, 'Save');
    await settled();
    await closed();
    refresh(fixture, edited);
    await text('tbody', edited.name);
    await confirm(() => click('button[aria-label="Delete Fixture Edited"]'), 'DELETE /whatsapp/34', {}, () => refresh(fixture, edited, true));
    await until(() => page(() => !document.querySelector('[aria-label="Edit Fixture Edited"]')), 'connection removed');
    report.journeys.push('connection CRUD, validation and queue selection');

    await browser.viewport(800, 520);
    await go('/queues');
    await text('tbody', sale.name);
    await browser.viewport(320, 700);
    assert(await page(() => {
      const [, color, greeting] = document.querySelector('tbody tr').cells;
      const style = getComputedStyle(greeting);
      return color.innerText.trim() === '#b80000' && greeting.scrollWidth <= greeting.clientWidth &&
        greeting.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) > parseFloat(style.fontSize) * 2 &&
        document.documentElement.scrollWidth <= innerWidth;
    }), 'Color text and wrapped greeting with no document overflow');
    const queueForm = { name: 'Fixture Overflow', color: '#b80000', greetingMessage: 'Welcome.' };
    const createdQueue = { ...queueForm, id: 14 };
    await button(main, 'Add queue');
    await see(`${dialog}[aria-labelledby="queue-dialog-title"]`);
    await fill(`${dialog} input[name=name]`, queueForm.name);
    await click(`${dialog} button[aria-label="Color"]`);
    await click('[title="#B80000"]');
    await until(() => page(() => document.querySelector('#color')?.value === '#b80000'), 'selected color');
    await fill(`${dialog} textarea[name=greetingMessage]`, queueForm.greetingMessage);
    expect('POST /queue', queueForm, createdQueue);
    await button(dialog, 'Add');
    await settled();
    await closed();
    emit('queue', 'update', createdQueue);
    await text('tbody', queueForm.name);
    fixtures.set('GET /queue/14', () => [createdQueue]);
    await click('button[aria-label="Edit Fixture Overflow"]');
    await until(() => page(() => document.querySelector('#color')?.value === '#b80000'), 'queue hydration');
    await fill(`${dialog} input[name=name]`, 'Fixture Queue Edited');
    const editedQueue = { ...createdQueue, name: 'Fixture Queue Edited' };
    expect('PUT /queue/14', editedQueue, editedQueue, 201);
    await button(dialog, 'Save');
    await settled();
    await closed();
    emit('queue', 'update', editedQueue);
    await text('tbody', editedQueue.name);
    const mutations = () => requests.filter(req => req.method !== 'GET').length;
    const before = mutations();
    const remove = () => click('button[aria-label="Delete Fixture Queue Edited"]');
    await remove();
    await button(dialog, 'Cancel');
    await closed();
    assert.equal(mutations(), before);
    await remove();
    expect('DELETE /queue/14', undefined, {});
    await button(dialog, 'Ok');
    await settled();
    await closed();
    emit('queue', 'delete', editedQueue);
    await until(() => page(() => !document.querySelector('[aria-label="Edit Fixture Queue Edited"]')), 'queue removed');
    assert.equal([...browser.errors.keys()].filter(key => key.startsWith('uncaught:')).length, 0, 'Management raised a browser exception');
    report.journeys.push('queue color, wrapping, picker, CRUD and silent cancel');
  }, routes);
  if (mode === 'red') return;
  await visit('operator', async ({ page, go, text, fixture, fixtures, requests }) => {
    assert(!await page(() => document.querySelector('#workspace-navigation a[href="/queues"]') !== null));
    await go('/connections');
    await text('tbody', first.name);
    report.journeys.push('operator Connections visible and Queues absent from navigation');
    if (!phase6c1) return;

    const { promise, resolve: release } = Promise.withResolvers();
    let requested = false;
    const { queues, ...safe } = first;
    fixtures.set('GET /whatsapp', async () => {
      requested = true;
      await promise;
      return [[{ ...safe, name: 'Fixture Main Renamed' }]];
    });
    const index = requests.length;
    fixture.broadcast('whatsapp', { action: 'refresh' });
    try {
      await until(() => requested, 'scoped list is in flight');
      fixture.broadcast('whatsappSession', { action: 'update', session: { ...safe, status: 'OPENING' } });
      fixture.broadcast('whatsappSession', { action: 'update', session: { ...backup, status: 'CONNECTED' } });
      await text('tbody tr:first-child td:nth-child(2)', 'Connecting');
      await text('tbody tr:nth-child(2) td:nth-child(2)', 'Connected');
    } finally { release(); }
    await until(() => requests.length > index, 'scoped list completes');
    await text('tbody', 'Fixture Main Renamed');
    assert.deepEqual(await page(() => [...document.querySelectorAll('tbody tr')].map(row => row.cells[1].innerText.trim())), ['Connecting']);
    report.journeys.push('delayed scoped list preserves newer status without restoring removed channels or stale names');
  }, routes);
}

async function quickAnswersAndSettings() {
  const reply = { id: 75, shortcut: 'delivery', message: 'The dispatch desk confirms delivery.' };
  const next = { ...reply, id: 95, shortcut: 'next-page' };
  const records = Array.from({ length: 20 }, (_, i) => i === 0 ? reply : { ...reply, id: 100 + i, shortcut: `delivery-${i}` });
  const settings = Object.entries({
    userCreation: 'disabled', userApiToken: 'readonly-fixture-value', outOfHours: 'disabled',
    outOfHoursMessage: '', businessHoursStart: '08:00', businessHoursEnd: '17:00', businessDays: '1,2,3,4,5',
  }).map(([key, value]) => ({ key, value }));
  await visit('admin', async ({ browser, page, see, click, button, text, fill, go, closed, expect, settled, emit, confirm, requests, fixtures, fixture }) => {
    fixtures.set('GET /settings', query => { assert.deepEqual(query, {}); return [settings]; });
    await go('/settings');
    await see('#userCreation-setting');
    assert(await page(() => ['Account creation', 'Integration API', 'Out-of-hours reply', 'Business hours'].every(title =>
      Array.from(document.querySelectorAll('main section[aria-labelledby]')).some(section =>
        document.getElementById(section.getAttribute('aria-labelledby'))?.textContent === title))),
    'Settings must expose four named sections');
    if (mode === 'red') return;

    const before = requests.length;
    assert(await page(() => document.querySelector('#api-token-setting').readOnly));
    await fill('#api-token-setting', 'attempted-edit');
    assert(await page(() => document.querySelector('#api-token-setting').value === 'readonly-fixture-value'), 'Read-only input retained its content');
    assert.equal(requests.length, before, 'Read-only input did not send a write');
    for (const [id, key, value] of [
      ['userCreation-setting', 'userCreation', 'enabled'], ['outofhours-setting', 'outOfHours', 'enabled'],
      ['outofhours-message', 'outOfHoursMessage', 'Reply after hours.'], ['business-start', 'businessHoursStart', '09:00'],
      ['business-end', 'businessHoursEnd', '18:00'], ['business-days', 'businessDays', '1,2,3'],
      ['business-tz', 'businessTzOffsetMin', '420'],
    ]) {
      const row = { key, value };
      expect(`PUT /settings/${key}`, { value }, row);
      if (id === 'userCreation-setting' || id === 'outofhours-setting') {
        await page((id, value) => {
          const select = document.getElementById(id);
          Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, value);
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }, id, value);
      } else await fill(`#${id}`, value);
      await settled();
      fixture.broadcast('settings', { action: 'update', setting: row });
      if (key !== 'businessTzOffsetMin') await until(() => page((id, value) => document.getElementById(id).value === value, id, value), `synchronized ${key}`);
    }
    fixture.broadcast('settings', { action: 'update', setting: { key: 'userCreation', value: 'disabled' } });
    await until(() => page(() => document.querySelector('#userCreation-setting').value === 'disabled'), 'socket processing barrier');
    assert(await page(() => document.querySelector('#business-tz').value === ''), 'Missing row was not added by socket update');
    await text('.Toastify', 'Settings saved successfully.');
    expect('PUT /settings/businessHoursStart', { value: '10:00' }, { error: 'ERR_FIXTURE' }, 500);
    await fill('#business-start', '10:00');
    await settled();
    await text('.Toastify', 'ERR_FIXTURE');
    assert(await page(() => document.querySelector('#business-start').value === '09:00'), 'Rejected write did not replace the saved value');
    assert(![...browser.errors.keys()].some(key => key.startsWith('uncaught:')), 'Settings raised a browser exception');
    report.journeys.push('Settings grouping, read-only token, immediate writes, rejection and socket state');

    fixtures.set('GET /quickAnswers', query => {
      assert.deepEqual(Object.keys(query), ['searchParam', 'pageNumber']);
      assert(['', 'delivery', 'none', 'error'].includes(query.searchParam));
      assert(query.pageNumber === '1' || (query.pageNumber === '2' && query.searchParam === 'delivery'));
      if (query.searchParam === 'error') return [{ error: 'ERR_FIXTURE' }, 500];
      return [{ quickAnswers: query.searchParam === 'none' ? [] : query.pageNumber === '2' ? [next] : records,
        hasMore: query.searchParam === 'delivery' && query.pageNumber === '1' }];
    });
    await go('/quickAnswers');
    await text('tbody', 'Loading records');
    await text('tbody', reply.message);
    const search = 'main input[type=search]';
    const start = requests.length;
    await fill(search, 'DEL');
    await fill(search, 'DELIVERY');
    await text('tbody', reply.message);
    assert.deepEqual(requests.slice(start).map(row => row.query), [{ searchParam: 'delivery', pageNumber: '1' }]);
    await page(() => { const region = document.querySelector('main [role=region]'); region.scrollTop = region.scrollHeight; });
    await text('tbody', next.shortcut);
    assert.deepEqual(requests.at(-1).query, { searchParam: 'delivery', pageNumber: '2' });
    await fill(search, 'NONE');
    await text('tbody', 'No records found.');
    await fill(search, 'ERROR');
    await text('tbody', 'Could not load records.');
    await fill(search, 'DELIVERY');
    await text('tbody', reply.message);
    let rejectObsolete;
    const obsolete = new Promise(resolve => { rejectObsolete = () => resolve([{ error: 'ERR_OBSOLETE' }, 500]); });
    const listReplies = fixtures.get('GET /quickAnswers');
    let obsoleteStarted = false;
    fixtures.set('GET /quickAnswers', query => {
      if (query.searchParam !== 'obsolete') return listReplies(query);
      assert.deepEqual(query, { searchParam: 'obsolete', pageNumber: '1' });
      obsoleteStarted = true;
      return obsolete;
    });
    try {
      await fill(search, 'OBSOLETE');
      await until(() => obsoleteStarted, 'obsolete search in flight');
      await fill(search, 'DELIVERY');
      await text('tbody', reply.message);
      const failed = () => page(() => performance.getEntriesByType('resource').some(({ name }) => {
        const url = new URL(name);
        return url.pathname === '/quickAnswers/' && url.searchParams.get('searchParam') === 'obsolete';
      }));
      rejectObsolete();
      await until(failed, 'obsolete request completed');
      await page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      assert(await page(() => !document.querySelector('tbody [role=alert]')), 'Obsolete request must not mark current results as failed');
      await page(() => { const region = document.querySelector('main [role=region]'); region.scrollTop = region.scrollHeight; });
      await text('tbody', next.shortcut);
    } finally {
      rejectObsolete();
      fixtures.set('GET /quickAnswers', listReplies);
    }
    report.journeys.push('Quick Answers debounce, filtered paging, loading, empty, error, recovery and obsolete failure');

    const form = { shortcut: 'pickup', message: 'Collection from the dispatch desk.' };
    const created = { id: 77, ...form };
    await button(main, 'Add Quick Reply');
    await see(`${dialog}[aria-labelledby="quick-reply-dialog-title"]`);
    await button(dialog, 'Add');
    await text(dialog, 'Required');
    await fill('#quick-reply-shortcut', form.shortcut);
    await fill('#quick-reply-message', form.message);
    expect('POST /quickAnswers', form, created);
    await button(dialog, 'Add');
    await settled();
    await closed();
    emit('quickAnswer', 'create', created);
    await text('tbody', form.message);
    expect('GET /quickAnswers/77', undefined, created);
    await click('button[aria-label="Edit pickup"]');
    await settled();
    await until(() => page(() => document.querySelector('#quick-reply-message')?.value.startsWith('Collection')), 'Quick Reply detail');
    const edited = { ...created, message: 'Collection from the receiving desk.' };
    await fill('#quick-reply-message', edited.message);
    expect('PUT /quickAnswers/77', edited, edited);
    await button(dialog, 'Save');
    await settled();
    await closed();
    emit('quickAnswer', 'update', edited);
    await text('tbody', edited.message);
    await confirm(() => click('button[aria-label="Delete pickup"]'), 'DELETE /quickAnswers/77', {}, () => emit('quickAnswer', 'delete', edited));
    await until(() => page(() => !document.querySelector('[aria-label="Edit pickup"]')), 'Quick Reply removed');
    await until(() => requests.some((row, i) => i > start && row.path === '/quickAnswers' && row.query.searchParam === ''), 'clear search after deletion');
    report.journeys.push('Quick Answers CRUD, validation, socket updates and silent cancel');
  });
  if (mode === 'red') return;
  await visit('operator', async ({ browser, page, go, text, requests, fixture }) => {
    assert(await page(() => !document.querySelector('#workspace-navigation a[href="/settings"]')));
    await go('/quickAnswers');
    await text('tbody', reply.message);
    await browser.navigate('/settings');
    await text(main, 'Only administrators can view settings.');
    assert(await page(() => location.pathname === '/settings' && !document.querySelector('main input, main select, main textarea')));
    const denials = requests.filter(row => row.path === '/settings').map(({ method, status }) => [method, status]);
    const refreshes = fixture.requests.filter(row => row.path === '/auth/refresh_token').map(row => row.status);
    assert.deepEqual(denials, phase6c1 ? [['GET', 403]] : [['GET', 403], ['GET', 403]]);
    assert.deepEqual(refreshes, phase6c1 ? [200] : [200, 200], 'Ordinary Settings denial must not refresh a restored session');
    report.journeys.push(phase6c1 ? 'Operator Quick Answers visibility and direct Settings denial without retry' : 'Operator Quick Answers visibility and direct Settings denial after refresh');
  }, [
    ['GET /settings', query => { assert.deepEqual(query, {}); return [{ error: 'ERR_NO_PERMISSION' }, 403]; }],
    ['GET /quickAnswers', query => { assert.deepEqual(query, { searchParam: '', pageNumber: '1' }); return [{ quickAnswers: [reply], hasMore: false }]; }],
  ]);
}

try {
  await ({ 1: lists, 2: connectionsAndQueues, 3: quickAnswersAndSettings })[checkpoint]();
} finally {
  const log = JSON.stringify(report, null, 2) + '\n';
  assert.doesNotMatch(log, /fixture\.invalid|fixture-only-password|synthetic-(?:admin|user)|example\.invalid|management-canvas-fixture|readonly-fixture-value/);
  await writeFile(join(output, `management-${checkpoint}.json`), log);
}
console.log(`${report.journeys.length} management journeys passed (${mode})`);
