import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { createFixture, checkRedaction } from './fixture.mjs';

const [build, output, mode = 'before', option] = process.argv.slice(2);
const phase6c1 = option === '--phase-6c1';
assert(build && output && /^(before|after)$/.test(mode), 'Usage: node frontend/parity/management-visual.mjs BUILD OUTPUT before|after');
await mkdir(output, { recursive: true });

const routes = [
  { path: '/contacts', title: 'Contacts', sample: 'Fixture Receiving', add: 'Add Contact' },
  { path: '/users', title: 'Users', sample: 'Fixture Dispatch', add: 'Add user', admin: true },
  { path: '/connections', title: 'Connections', sample: 'Fixture Main', add: 'Add WhatsApp' },
  { path: '/queues', title: 'Queues', sample: 'Fixture Sales', add: 'Add queue', admin: true },
  { path: '/quickAnswers', title: 'Quick Answers', sample: 'delivery', add: 'Add Quick Reply' },
  { path: '/settings', title: 'Settings', sample: 'Business Days', admin: true },
];
const selector = '#workspace-content';
const timestamp = '2025-01-15T12:30:00.000Z';
const queues = [
  { id: 11, name: 'Fixture Sales', color: '#167365', greetingMessage: 'Welcome to the sales desk. How can we help?' },
  { id: 12, name: 'Fixture Support', color: '#8054a6', greetingMessage: '' },
];
const connections = [
  { id: 31, name: 'Fixture Main', status: 'CONNECTED', isDefault: true, queues: [queues[0]], updatedAt: timestamp },
  { id: 32, name: 'Fixture Backup', status: 'DISCONNECTED', isDefault: false, queues: [queues[1]], updatedAt: timestamp },
];
const settings = Object.entries({ userCreation: 'disabled', userApiToken: '', outOfHours: 'enabled', outOfHoursMessage: 'The dispatch desk opens at 8:00.', businessHoursStart: '08:00', businessHoursEnd: '17:00', businessDays: '1,2,3,4,5', businessTzOffsetMin: '420' }).map(([key, value]) => ({ key, value }));
const number = '0000000055';
const list = {
  '/contacts': { contacts: [
    { id: 70, name: 'Fixture Receiving', number, email: 'receiving@example.invalid' },
    { id: 71, name: 'Fixture International Dispatch and After-Hours Coordination', number, email: 'internationaldispatchandafterhourscoordination@example.invalid' },
    { id: 72, name: 'Fixture Night Shift', number, email: '' },
  ], count: 3, hasMore: false },
  '/users': { users: [
    { id: 73, name: 'Fixture Dispatch', email: 'dispatch@example.invalid', profile: 'admin', whatsapp: connections[0] },
    { id: 74, name: 'Fixture Evening', email: 'evening@example.invalid', profile: 'user' },
  ], count: 2, hasMore: false },
  '/quickAnswers': { quickAnswers: [
    { id: 75, shortcut: 'delivery', message: 'The dispatch desk can confirm your delivery window.' },
    { id: 76, shortcut: 'hours', message: 'Our business hours are 8:00 to 17:00, Monday to Friday.' },
  ], count: 2, hasMore: false },
};

const report = { mode, contracts: {}, geometry: {}, screenshots: [], diagnostics: {}, checks: {} };

function contrast(foreground, background) {
  const rgb = value => value.match(/[\d.]+/g).map(Number);
  const fg = rgb(foreground), bg = rgb(background);
  const alpha = fg[3] ?? 1;
  const light = channels => channels.slice(0, 3).reduce((sum, channel, index) => {
    const x = channel / 255;
    return sum + [0.2126, 0.7152, 0.0722][index] * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  }, 0);
  const a = light(bg.map((channel, i) => channel * (1 - alpha) + fg[i] * alpha));
  const b = light(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function managementFixture(role) {
  const fixture = createFixture();
  const original = fixture.rest;
  const managementRequests = [];
  let queueProbe;
  fixture.rest = async (req, res, url) => {
    const path = url.pathname.replace(/\/$/, '');
    const paged = Object.hasOwn(list, path);
    if (!paged && !['/whatsapp', '/queue', '/settings'].includes(path)) return original(req, res, url);
    const query = Object.fromEntries(url.searchParams);
    const bearer = role === 'admin' ? 'synthetic-admin' : 'synthetic-user';
    const valid = req.method === 'GET' && req.headers.authorization === `Bearer ${bearer}`
      && (paged ? url.searchParams.size === 2 && query.searchParam === '' && query.pageNumber === '1' : !url.search);
    if (!valid) {
      fixture.unexpected.push({ path, method: req.method, keys: Object.keys(query), error: 'management visual fixture contract' });
      return res.writeHead(400).end();
    }
    const denied = path === '/settings' && role !== 'admin';
    const status = denied ? 403 : 200;
    if (path === '/queue' && queueProbe) {
      const [response, code] = await queueProbe;
      managementRequests.push({ method: 'GET', path, query, status: code, authorization: 'synthetic-bearer' });
      return res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(response));
    }
    const data = denied ? { error: 'ERR_NO_PERMISSION' } : paged ? list[path] : { '/whatsapp': connections, '/queue': queues, '/settings': settings }[path];
    managementRequests.push({ method: 'GET', path, query, status, authorization: 'synthetic-bearer' });
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(data));
  };
  return { fixture, managementRequests, probeQueues: response => { queueProbe = response; } };
}

async function visit(role, options, run) {
  const { fixture, managementRequests, probeQueues } = managementFixture(role);
  const browser = await openBrowser(resolve(build), fixture, { autoCloseHours: 0, fixedNow: Date.parse(timestamp), ...options });
  const { cdp, evaluate: page } = browser;
  const label = options.browserZoom ? `${role}-zoom` : role;
  const view = async (width, height = 768) => browser.viewport(width, height);
  const see = s => until(() => page(s => document.querySelector(s)?.checkVisibility(), s), s);
  const press = async (key, windowsVirtualKeyCode) => {
    for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key, windowsVirtualKeyCode });
  };
  const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const click = (scope, text) => page((scope, text, candidate) => {
    const button = [...document.querySelectorAll(scope)].find(el => el.textContent.trim() === text);
    if (!button) throw new Error(`Button not found: ${text}`);
    if (candidate) button.focus();
    button.click();
  }, scope, text, mode === 'after');
  const theme = async dark => {
    await page(dark => {
      const control = document.querySelector('header [role=switch]');
      if (control.checked !== dark) control.click();
    }, dark);
    await until(() => page(d => getComputedStyle(document.documentElement).colorScheme === (d ? 'dark' : 'light'), dark), 'theme');
    await paint();
  };
  const go = async (route, visible = true) => {
    const firstRequest = managementRequests.length;
    const surroundingStart = fixture.requests.length;
    if (visible) {
      const href = route.path === '/quickAnswers' ? route.path : route.path.toLowerCase();
      const link = `#workspace-navigation a[href="${href}"]`;
      await see(link);
      await page(link => document.querySelector(link).click(), link);
    } else {
      await browser.navigate(route.path);
      await see('header button[aria-label="Account"]');
    }
    await until(() => page(path => location.pathname.toLowerCase() === path.toLowerCase(), route.path), route.path);
    if (role === 'operator' && route.path === '/settings') {
      const denials = () => managementRequests.slice(firstRequest).filter(row => row.path === '/settings').map(row => row.status);
      await until(() => denials().length >= (phase6c1 ? 1 : 2), 'Settings permission denial');
      if (mode === 'after') {
        await see(`${selector} [role=alert]`);
        assert(await page(() => !document.querySelector('main input, main select, main textarea')));
      }
      assert.deepEqual(denials(), phase6c1 ? [403] : [403, 403]);
      assert.deepEqual(fixture.requests.slice(surroundingStart).filter(row => row.path === '/auth/refresh_token').map(row => row.status), phase6c1 ? [200] : [200, 200]);
    } else {
      await until(() => page((selector, sample) => document.querySelector(selector)?.innerText.includes(sample), selector, route.sample), route.sample);
    }
    await paint();
  };
  const capture = async (name, width, height = 768) => {
    await paint();
    if (mode === 'after') {
      await page(async selector => {
        const active = document.querySelector('[role=dialog]') || document.querySelector(selector);
        await Promise.allSettled(active.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSTransition).map(animation => animation.finished));
      }, selector);
    }
    const details = await page((selector, candidate) => {
      const main = document.querySelector(selector);
      const active = document.querySelector('[role=dialog]') || main;
      const range = el => {
        const box = el.getBoundingClientRect();
        return { left: Math.round(box.left), right: Math.round(box.right), clientWidth: el.clientWidth, scrollWidth: el.scrollWidth };
      };
      const table = main.querySelector('table');
      const text = active.querySelector('h1,h2,h5,h6,label,th');
      let surface = text;
      while (surface && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)') surface = surface.parentElement;
      const details = {
        viewport: innerWidth, dpr: devicePixelRatio, document: range(document.documentElement), main: range(main), active: range(active),
        tableOwner: table ? range(table.parentElement) : null,
        importantText: text && surface ? { color: getComputedStyle(text).color, background: getComputedStyle(surface).backgroundColor } : null,
        tokenEmpty: (document.querySelector('#api-token-setting')?.value ?? '') === '',
        qrAbsent: !document.querySelector('[role=dialog] canvas, [role=dialog] [data-qrcode]'),
      };
      if (!candidate) return details;
      const background = el => {
        while (el && getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)') el = el.parentElement;
        return getComputedStyle(el || document.body).backgroundColor;
      };
      const samples = [...active.querySelectorAll('h1,h2,th,td,label,.MuiFormHelperText-root,button,.MuiOutlinedInput-notchedOutline')]
        .filter(el => el.checkVisibility() && !el.disabled && !el.closest('button:disabled'));
      const pairs = Object.values(Object.fromEntries(samples.map(el => {
        const style = getComputedStyle(el);
        const border = el.matches('.MuiOutlinedInput-notchedOutline');
        const kind = border ? 'control border' : el.matches('button') && el.textContent.trim() === '' ? 'icon' : 'text';
        const fg = border ? style.borderColor : style.color;
        const bg = background(el);
        return [`${kind}:${fg}:${bg}`, { kind, fg, bg, element: el.tagName, variant: el.matches('button') ? el.className.split(' ').filter(name => name.startsWith('MuiButton-')).join(' ') : undefined }];
      })));
      const clipped = [...active.querySelectorAll('label,.MuiFormHelperText-root,button')].filter(el => {
        if (!el.checkVisibility() || el.closest('table')) return false;
        const box = el.getBoundingClientRect();
        const owner = el.closest('.MuiFormControl-root,[role=dialog]') || active;
        const bounds = owner.getBoundingClientRect();
        return el.scrollWidth > el.clientWidth + 1 || box.left < bounds.left - 1 || box.right > bounds.right + 1;
      }).map(el => el.tagName);
      return { ...details, pairs, clipped, theme: getComputedStyle(document.documentElement).colorScheme };
    }, selector, mode === 'after');
    assert(details.tokenEmpty && details.qrAbsent, 'No token value or QR may enter visual evidence');
    report.geometry[name] = details;
    if (mode === 'after') {
      assert(details.document.scrollWidth <= details.viewport, `${name}: document overflow`);
      assert(details.main.scrollWidth <= details.main.clientWidth + 1, `${name}: main overflow`);
      assert(details.active.left >= 0 && details.active.right <= details.viewport, `${name}: active surface outside viewport`);
      assert(details.active.scrollWidth <= details.active.clientWidth + 1, `${name}: active surface overflow`);
      assert.deepEqual(details.clipped, [], `${name}: clipped form label, helper or action`);
      details.contrast = details.pairs.map(pair => ({ ...pair, ratio: Number(contrast(pair.fg, pair.bg).toFixed(2)) }));
      for (const pair of details.contrast) {
        if (pair.ratio < (pair.kind === 'text' ? 4.5 : 3)) (report.checks.contrastFailures ??= []).push({ name, ...pair });
      }
    }
    await browser.screenshot(join(output, `${name}.png`), width, height);
    report.screenshots.push(`${name}.png`);
  };
  try {
    report.browser ??= (await cdp('Browser.getVersion')).product;
    await view(options.browserZoom ? 1600 : 1366, options.browserZoom ? 1400 : 768);
    await browser.navigate('/contacts');
    await see('form button[type=submit]');
    assert.equal(await page(() => location.pathname), '/login');
    assert.deepEqual(managementRequests, []);
    for (const [name, text] of [['email', `${role}@fixture.invalid`], ['password', 'fixture-only-password']]) {
      await page(name => document.querySelector(`input[name=${name}]`).focus(), name);
      await cdp('Input.insertText', { text });
    }
    await page(() => document.querySelector('form button[type=submit]').click());
    await until(() => page(() => location.pathname === '/tickets'), 'post-login Inbox');
    await see('#workspace-navigation a[href="/contacts"]');
    const visibility = await page(paths => Object.fromEntries(paths.map(path => [path, !!document.querySelector(`#workspace-navigation a[href="${path}"]`)])), routes.map(route => route.path === '/quickAnswers' ? route.path : route.path.toLowerCase()));
    for (const route of routes) {
      const path = route.path === '/quickAnswers' ? route.path : route.path.toLowerCase();
      assert.equal(visibility[path], !route.admin || role === 'admin', `sidebar visibility: ${role} ${path}`);
    }
    await run({ view, go, theme, page, click, see, capture, press, probeQueues, paint });
    assert(![...browser.errors.keys()].some(key => key.startsWith('uncaught:')), `${label}: uncaught browser exception`);
    assert.deepEqual(fixture.unexpected, []);
    assert.deepEqual(browser.fault, []);
    assert.deepEqual([...browser.blockedPage], []);
    checkRedaction(fixture);
    report.contracts[label] = { visibility, management: managementRequests, surroundingRest: fixture.requests, socket: fixture.socket };
    report.diagnostics[label] = { browserErrors: [...browser.errors].map(([kind, count]) => [kind.split(':')[0], count]) };
  } finally {
    await browser.close();
  }
}

async function openProfile({ page, click, see }) {
  await page(() => document.querySelector('header button[aria-label="Account"]').click());
  await see('[role=menuitem]');
  await click('[role=menuitem]', 'Profile');
  await see('[role=dialog] form');
}

try {
  await visit('admin', {}, async controls => {
    const { view, go, theme, capture, click, see, page, press, probeQueues, paint } = controls;
    for (const route of routes) {
      await view(1366);
      await go(route);
      for (const [width, dark] of [[1366, false], [1366, true], [390, false], [390, true], [320, false], [320, true]]) {
        await view(width);
        await theme(dark);
        const prefix = `${route.path.slice(1)}-${width}-${dark ? 'dark' : 'light'}`;
        await capture(prefix, width);
        if (route.add && (width === 1366 || width === 320)) {
          await click(`${selector} button`, route.add);
          await see('[role=dialog] form');
          await capture(`${prefix}-add`, width);
          if (mode === 'after' && width === 320) await press('Escape', 27);
          else await click('[role=dialog] button', 'Cancel');
          await until(() => page(() => !document.querySelector('[role=dialog]')), 'add dialog closed');
          if (mode === 'after' && width === 320) {
            assert(await page(add => document.activeElement.textContent.trim() === add, route.add), `${prefix}: focus returned to add button`);
          }
        }
      }
    }
    await openProfile(controls);
    await capture('profile-admin-320-dark', 320);
    if (mode === 'after') {
      await press('Escape', 27);
      await until(() => page(() => !document.querySelector('[role=dialog]')), 'profile closed');
      await view(1366);
      await go(routes[4]);
      report.checks.breakpoint = {};
      for (const width of [767, 768]) {
        await view(width);
        await paint();
        const geometry = await page(() => {
          const main = document.querySelector('main');
          return { column: getComputedStyle(main).gridColumnStart, left: main.getBoundingClientRect().left, overflow: document.documentElement.scrollWidth > innerWidth };
        });
        assert.equal(geometry.column, width === 767 ? '1' : '2');
        assert.equal(geometry.overflow, false);
        report.checks.breakpoint[width] = geometry;
      }
      report.checks.focus = {};
      for (const dark of [false, true]) {
        await view(320);
        await theme(dark);
        await page(() => document.querySelector('main input[type=search]').focus());
        await press('Tab', 9);
        await press('Tab', 9);
        const focus = await page(() => {
          const el = document.activeElement;
          const style = getComputedStyle(el);
          return { region: el.matches('main [role=region]'), width: style.outlineWidth, fg: style.outlineColor, bg: style.backgroundColor };
        });
        focus.ratio = Number(contrast(focus.fg, focus.bg).toFixed(2));
        assert(focus.region && focus.width === '2px' && focus.ratio >= 3, 'Visible table focus');
        await press('ArrowRight', 39);
        await until(() => page(() => document.activeElement.scrollLeft > 0), 'keyboard horizontal table scroll');
        report.checks.focus[dark ? 'dark' : 'light'] = focus;
      }
      await view(1366);
      await go(routes[0]);
      let release;
      probeQueues(new Promise(resolve => { release = resolve; }));
      const queuesLink = '#workspace-navigation a[href="/queues"]';
      try {
        await page(link => document.querySelector(link).click(), queuesLink);
        await see('tbody [role=status]');
        await view(320);
        await capture('queues-loading-320-dark', 320);
      } finally {
        release([[], 200]);
      }
      await until(() => page(() => document.querySelector('tbody [role=status]')?.textContent === 'No records found.'), 'empty queue list');
      await capture('queues-empty-320-dark', 320);
      await view(1366);
      await go(routes[0]);
      probeQueues([{ error: 'ERR_FIXTURE' }, 500]);
      await page(link => document.querySelector(link).click(), queuesLink);
      await see('tbody [role=alert]');
      await view(320);
      await capture('queues-error-320-dark', 320);
      await view(1366);
      await go(routes[0]);
      probeQueues([[{ id: 91, name: 'Regional dispatch and after-hours support coordination', color: '#167365', greetingMessage: 'dispatch'.repeat(32) }, { id: 92, name: 'Overflow' }], 200]);
      await page(link => document.querySelector(link).click(), queuesLink);
      await until(() => page(() => document.querySelectorAll('tbody tr').length === 2), 'long and missing queue data');
      await view(320);
      const rows = await page(() => Array.from(document.querySelectorAll('tbody tr'), row => ({ height: Math.round(row.getBoundingClientRect().height), cells: [...row.cells].map(cell => cell.textContent.length) })));
      assert(rows[0].height > rows[1].height && rows[1].cells[1] === 1 && rows[1].cells[2] === 1, 'Queue text wraps and missing fields have fallbacks');
      report.checks.queueRows = rows;
      await capture('queues-long-missing-320-dark', 320);
    }
  });
  await visit('operator', {}, async controls => {
    const { go, page, view, capture } = controls;
    await go(routes[0]);
    assert.equal(await page(() => document.querySelector('tbody tr').querySelectorAll('button').length), 2, 'operator has no contact delete action');
    for (const route of routes.filter(route => route.admin)) await go(route, false);
    if (mode === 'after') {
      await view(320);
      await capture('settings-denied-320-light', 320);
      await view(1366);
    }
    await go(routes[0]);
    await view(390);
    await openProfile(controls);
    assert.equal(await page(() => !!document.querySelector('[role=dialog] #profile-selection')), false, 'operator cannot edit profile role');
    await capture('profile-operator-390-light', 390);
  });
  await visit('admin', { browserZoom: 2, motion: 'reduce' }, async ({ go, view, capture, page }) => {
    await go(routes[0]);
    await view(640, 1220);
    await until(() => page(() => devicePixelRatio === 2 && innerWidth === 320 && matchMedia('(prefers-reduced-motion: reduce)').matches), 'native 200% zoom and reduced motion');
    await capture('contacts-zoom200-light', 640, 1220);
    if (mode === 'after') {
      const durations = await page(() => {
        const rendered = [document.querySelector('main [role=region]'), document.querySelector('main button')];
        return rendered.map(el => {
          const style = getComputedStyle(el);
          return { animation: style.animationDuration, transition: style.transitionDuration, scroll: style.scrollBehavior };
        });
      });
      assert(durations.every(({ animation, transition, scroll }) => [animation, transition].every(duration => duration.split(',').every(value => parseFloat(value) <= 0.00001)) && scroll === 'auto'));
      report.checks.reducedMotion = durations;
    }
  });
  assert(!report.checks.contrastFailures?.length, `Rendered contrast failures: ${JSON.stringify(report.checks.contrastFailures?.slice(0, 4))}`);
} finally {
  const serialized = JSON.stringify(report, null, 2) + '\n';
  assert.doesNotMatch(serialized, /fixture\.invalid|fixture-only-password|synthetic-(?:admin|user)/);
  await writeFile(join(output, 'management-visual.json'), serialized);
}
console.log(`${report.screenshots.length} native management PNGs, ${Object.keys(report.contracts).length} isolated sessions`);
