import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser, until } from './browser.mjs';
import { createFixture, checkRedaction } from './fixture.mjs';

const [build, output, mode] = process.argv.slice(2);
assert(build && output && ['before', 'after'].includes(mode), 'Usage: node frontend/parity/auth.mjs BUILD OUTPUT before|after');
await mkdir(output, { recursive: true });
const fixture = createFixture();
const rest = fixture.rest;
const attempts = [];
let expected, reply, hold;
fixture.rest = async (req, res, url) => {
  if (req.method === 'GET' && url.pathname === '/dashboard/metrics') {
    return res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"operators":[]}');
  }
  if (!['/auth/login', '/auth/signup'].includes(url.pathname)) return rest(req, res, url);
  const chunks = [];
  req.on('data', chunk => chunks.push(chunk));
  const attempt = { method: req.method, path: url.pathname, matches: false };
  const payload = expected;
  req.on('end', () => {
    const body = JSON.parse(Buffer.concat(chunks));
    attempt.fields = Object.keys(body).sort();
    attempt.matches = attempt.fields.join() === Object.keys(payload).sort().join() && attempt.fields.every(key => body[key] === payload[key]);
    attempts.push(attempt);
  });
  const status = reply;
  if (!status && !hold) return rest(req, res, url);
  await new Promise(resolve => req.once('end', resolve));
  if (hold) await hold;
  attempt.status = status;
  if (status === 'network') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': 20 });
    res.flushHeaders();
    await delay(50);
    return res.destroy();
  }
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(status === 200 ? {} : { error: url.pathname === '/auth/signup' ? 'ERR_USER_CREATION_DISABLED' : 'ERR_INVALID_CREDENTIALS' }));
};

const browser = await openBrowser(resolve(build), fixture, { autoCloseHours: 0 });
const { cdp, evaluate: page, navigate, viewport } = browser;
const report = { browser: (await cdp('Browser.getVersion')).product, geometry: [], controls: {}, cases: {}, attempts };
const contrast = (first, second) => {
  const luminance = color => color.match(/\d+/g).slice(0, 3).map(Number)
    .map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [a, b] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (a + 0.05) / (b + 0.05);
};
const composite = (top, bottom) => {
  const [r, g, b, alpha = 1] = top.match(/[\d.]+/g).map(Number);
  return `rgb(${bottom.match(/\d+/g).slice(0, 3).map((v, i) => Math.round(alpha * [r, g, b][i] + (1 - alpha) * Number(v))).join(', ')})`;
};
const see = sel => until(() => page(s => !!document.querySelector(s)?.checkVisibility(), sel), `visible ${sel}`);
const pathIs = path => until(() => page(p => location.pathname === p, path), `route ${path}`);
const open = async (path, destination = path) => {
  await navigate(path);
  await pathIs(destination);
  await see('form button[type=submit]');
  await until(() => page(() => document.readyState === 'complete'), 'auth document loaded');
};
const theme = async dark => {
  await page(d => localStorage.setItem('darkMode', JSON.stringify(d)), dark);
  const path = await page(() => location.pathname);
  await open(path);
  await until(() => page(d => getComputedStyle(document.documentElement).colorScheme === (d ? 'dark' : 'light'), dark), 'persisted color scheme');
};
const press = async (key, code, text) => {
  await cdp('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code: key, windowsVirtualKeyCode: code, ...(text ? { text } : {}) });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
};
const point = (sel, text) => page((s, t) => {
  const el = [...document.querySelectorAll(s)].find(el => (t === null || el.textContent.trim() === t) && el.checkVisibility({ visibilityProperty: true }));
  if (!el) return;
  el.scrollIntoView({ block: 'nearest' });
  const { x, y, width, height } = el.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}, sel, text);
const mouse = async xy => {
  for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, button: 'left', clickCount: 1, ...xy });
};
const click = async (s, text = null) => {
  const target = await until(async () => {
    const xy = await point(s, text);
    return xy && await page((s, { x, y }) => !!document.elementFromPoint(x, y)?.closest(s), s, xy) && xy;
  }, `clickable ${s}`);
  await mouse(target);
};
const fill = async fields => {
  for (const [name, value] of Object.entries(fields)) {
    await page(n => { const field = document.querySelector(`input[name=${n}]`); field.focus(); field.select(); }, name);
    if (value) await cdp('Input.insertText', { text: value });
    else await press('Backspace', 8);
  }
};
const shot = async (name, w, h) => {
  await page(() => { const style = document.createElement('style'); style.id = 'redaction'; style.textContent = 'form input { -webkit-text-fill-color: transparent !important; caret-color: transparent !important }'; document.head.append(style); });
  try { await browser.screenshot(resolve(output, `${name}.png`), w, h); }
  finally { await page(() => document.getElementById('redaction').remove()); }
};
const submit = 'form button[type=submit]';
const visibility = 'form button[type=button]';
const authRequests = name => fixture.requests.filter(row => row.path === `/auth/${name}`);
const count = n => until(() => attempts.length >= n, 'expected auth request count');
const tokenPresent = () => page(() => localStorage.getItem('token') !== null);
const headed = () => page(() => [...document.querySelectorAll('main h1, main h2')].map(node => node.textContent));

try {
  await viewport(1366, 768);
  await open('/tickets/101', '/login');
  report.cases.protectedRedirect = true;
  if (mode === 'after') assert((await headed()).includes('Lawet Kebumen'), 'approved identity on auth page');
  if (process.env.AUTH_DESIGN_ONLY) {
    assert(await page(() => document.querySelector('main form').getBoundingClientRect().width <= 380), 'form is not yet within the approved 340–380px desktop measure');
  } else {
    for (const dark of [false, true]) {
      for (const route of ['/login', '/signup']) {
        await viewport(1366, 768);
        await open(route);
        await theme(dark);
        for (const [w, h] of [[1920, 1080], [1366, 768], [1024, 768], [768, 720], [390, 844], [320, 620], [320, 320]]) {
          await viewport(w, h);
          const geometry = await page(() => {
            window.scrollTo(0, 0);
            const authPage = document.querySelector('main[data-lawet-auth]');
            if (authPage) authPage.scrollTop = 0;
            const form = document.querySelector('form');
            const box = el => { const { x, y, width, height } = el.getBoundingClientRect(); return { x, y, width, height }; };
            const link = form.querySelector('a');
            const controls = [...form.querySelectorAll('input,button,a')];
            const colors = (el, fg = 'color') => getComputedStyle(el)[fg];
            const outline = form.querySelector('.MuiOutlinedInput-root:not(:focus-within) fieldset');
            const result = { form: box(form), inputs: [...form.querySelectorAll('input')].map(box), submit: box(form.querySelector('[type=submit]')), toggle: box(form.querySelector('[type=button]')), link: box(link), viewport: [innerWidth, innerHeight], horizontalOverflow: document.documentElement.scrollWidth > innerWidth, clipped: controls.some(el => { const b = box(el); return b.x < 0 || b.x + b.width > innerWidth || b.y < 0; }),
              colors: { canvas: colors(document.body, 'backgroundColor'), heading: colors(document.querySelector('main h1')), label: colors(form.querySelector('label:not(.Mui-focused)')), inputBorder: colors(outline, 'borderColor'), action: colors(form.querySelector('[type=submit]'), 'backgroundColor'), actionText: colors(form.querySelector('[type=submit]')), link: colors(link) } };
            const input = form.querySelector('input');
            const inputRoot = input.closest('.MuiOutlinedInput-root');
            Object.assign(result.colors, { input: colors(inputRoot, 'backgroundColor'), inputText: colors(input), focus: colors(form.querySelector('.MuiOutlinedInput-root:focus-within fieldset') ?? outline, 'borderColor') });
            link.scrollIntoView({ block: 'nearest' });
            const b = box(link);
            result.reachableBottom = b.y >= 0 && b.y + b.height <= innerHeight;
            window.scrollTo(0, 0);
            if (authPage) authPage.scrollTop = 0;
            return result;
          });
          const c = geometry.colors;
          geometry.contrast = {
            heading: contrast(c.heading, c.canvas), label: contrast(c.label, c.canvas), link: contrast(c.link, c.canvas),
            action: contrast(c.actionText, c.action), border: contrast(c.inputBorder, c.canvas), focus: contrast(c.focus, c.canvas),
            ...(c.input.startsWith('rgb(') ? { input: contrast(c.inputText, c.input) } : {}),
          };
          report.geometry.push({ route, dark, w, h, ...geometry });
          if (mode === 'after') {
            assert(!geometry.horizontalOverflow && !geometry.clipped && geometry.reachableBottom, `clipping or overflow at ${route} ${w}×${h}`);
            assert(geometry.submit.height >= 44 && geometry.toggle.width >= 44 && geometry.toggle.height >= 44 && geometry.link.height >= 44, `target size at ${route} ${w}×${h}`);
            if (w >= 768) assert(geometry.form.width >= 340 && geometry.form.width <= 380, 'approved desktop form width');
            assert(Object.entries(geometry.contrast).every(([name, ratio]) => ratio >= (['border', 'focus'].includes(name) ? 3 : 4.5)), `control contrast at ${route} ${w}×${h}`);
          }
          if ([1920, 1366, 390, 320].includes(w) && h !== 320) await shot(`${route.slice(1)}-${dark ? 'dark' : 'light'}-${w}`, w, h);
        }
        report.controls[route] = await page(() => [...document.querySelectorAll('form input')].map(el => ({ name: el.name, type: el.type, autocomplete: el.autocomplete, required: el.required, label: !!el.labels.length })));
      }
    }

    await viewport(1366, 768);
    await open('/login');
    await theme(false);
    await until(() => page(() => document.activeElement?.name === 'email'), 'initial email focus');
    await page(() => {
      const email = document.activeElement;
      email.blur();
      email.focus();
    });
    const fieldFocus = await until(async () => {
      const result = await page(() => {
        const field = document.activeElement.closest('.MuiOutlinedInput-root');
        const outline = getComputedStyle(field.querySelector('fieldset'));
        return { width: parseFloat(outline.borderWidth), color: outline.borderColor, canvas: getComputedStyle(document.body).backgroundColor };
      });
      return (mode === 'before' || result.width >= 2) && result;
    }, 'focused email outline');
    report.fieldFocusWidth = fieldFocus.width;
    report.fieldFocus = contrast(fieldFocus.color, fieldFocus.canvas);
    if (mode === 'after') assert(report.fieldFocus >= 3, 'focused email outline contrast');
    await shot('login-focus', 1366, 768);
    await press('Tab', 9);
    assert(await page(() => document.activeElement?.name === 'password'), 'password follows email');
    await press('Tab', 9);
    assert(await page(s => document.activeElement?.matches(s), visibility), 'visibility control follows password');
    report.keyboardFocus = await page(() => {
      const { outlineColor, outlineStyle, outlineWidth } = getComputedStyle(document.activeElement);
      return { outlineColor, outlineStyle, outlineWidth };
    });
    if (mode === 'after') assert(report.keyboardFocus.outlineStyle === 'solid' && parseFloat(report.keyboardFocus.outlineWidth) >= 2, 'keyboard visibility control focus ring');
    await press('Enter', 13, '\r');
    assert(await page(() => document.querySelector('input[name=password]').type === 'text'), 'keyboard reveals password');
    await press('Enter', 13, '\r');
    assert(await page(() => document.querySelector('input[name=password]').type === 'password'), 'keyboard restores masking');
    await press('Tab', 9);
    assert(await page(s => document.activeElement?.matches(s), submit), 'submit follows visibility control');
    await press('Tab', 9);
    assert(await page(() => document.activeElement?.matches('a[href="/signup"]')), 'signup follows submit');
    assert.equal(attempts.length, 0);
    await press('Enter', 13, '\r');
    await pathIs('/signup');
    await see('input[name=name]');
    await page(() => { document.querySelector('form a[href="/login"]').focus(); });
    await press('Enter', 13, '\r');
    await pathIs('/login');
    report.cases.keyboardAndVisibility = true;

    const reject = async (label, payload, status, capture) => {
      await open('/login');
      expected = payload;
      reply = status;
      await fill(payload);
      const start = attempts.length;
      await click(submit);
      await count(start + 1);
      await see('.Toastify__toast--error');
      if (capture) {
        await until(() => page(() => {
          const toast = document.querySelector('.Toastify__toast--error');
          if (!toast) return false;
          const box = toast.getBoundingClientRect();
          return box.left >= 0 && box.right <= innerWidth && getComputedStyle(toast).opacity === '1';
        }), 'error toast enters viewport');
        const c = await page(() => {
          const style = getComputedStyle(document.querySelector('.Toastify__toast--error'));
          return { color: style.color, background: style.backgroundColor };
        });
        report.toastContrast = contrast(c.color, c.background);
        if (mode === 'after') assert(report.toastContrast >= 4.5, 'error toast text contrast');
        await shot(capture, 1366, 768);
      }
      assert.equal(await tokenPresent(), false);
      await pathIs('/login');
      assert.equal(attempts.length - start, 1, 'no automatic login retry');
      report.cases[label] = true;
    };
    await reject('missingLogin', { email: '', password: '' }, 401);
    await reject('malformedLogin', { email: 'invalid', password: 'invalid' }, 401);
    await reject('invalidCredentials', { email: 'unknown@fixture.invalid', password: 'invalid' }, 401, 'login-invalid-credentials');
    await reject('networkFailure', { email: 'unknown@fixture.invalid', password: 'invalid' }, 'network');

    await open('/login');
    await theme(true);
    expected = { email: 'unknown@fixture.invalid', password: 'invalid' };
    reply = 401;
    let release;
    hold = new Promise(done => { release = done; });
    await fill(expected);
    let start = attempts.length;
    try {
      const xy = await point(submit, null);
      await press('Enter', 13, '\r');
      await count(start + 1);
      await see('.MuiBackdrop-root');
      if (mode === 'after') {
        const status = await until(() => page(() => {
          const backdrop = document.querySelector('.MuiBackdrop-root');
          const text = backdrop?.querySelector('span:last-child');
          if (getComputedStyle(backdrop).opacity !== '1' || text?.textContent !== 'Signing in…') return;
          const { backgroundColor, color } = getComputedStyle(text);
          return { backgroundColor, color };
        }), 'visible dark login pending text');
        report.pendingContrast = contrast(status.color, status.backgroundColor);
        assert(report.pendingContrast >= 4.5, 'login pending text contrast');
      }
      await shot('login-submitting', 1366, 768);
      await press('Enter', 13, '\r');
      await delay(200);
      const keyboard = attempts.length - start - 1;
      await mouse(xy);
      await delay(200);
      report.cases.loginWhilePending = { pointer: attempts.length - start - 1 - keyboard, keyboard };
    } finally { release(); hold = undefined; }
    await see('.Toastify__toast--error');
    await theme(false);

    await open('/signup');
    await fill({ name: 'X', email: 'invalid', password: 'x' });
    start = attempts.length;
    await click(submit);
    await until(() => page(() => document.querySelectorAll('input[aria-invalid=true]').length === 3), 'all existing signup field errors');
    const error = await page(() => {
      const helper = document.querySelector('.MuiFormHelperText-root.Mui-error');
      const outline = document.querySelector('.Mui-error fieldset');
      return { canvas: getComputedStyle(document.body).backgroundColor, text: getComputedStyle(helper).color,
        border: getComputedStyle(outline).borderColor,
        associated: [...document.querySelectorAll('input[aria-invalid=true]')].every(input => !!document.getElementById(input.getAttribute('aria-describedby'))) };
    });
    report.fieldError = { text: contrast(error.text, error.canvas), border: contrast(error.border, error.canvas), associated: error.associated };
    if (mode === 'after') assert(report.fieldError.associated && report.fieldError.text >= 4.5 && report.fieldError.border >= 3, 'associated signup errors with sufficient contrast');
    await shot('signup-invalid-input', 1366, 768);
    assert.equal(attempts.length, start);
    report.cases.signupValidation = true;
    expected = { name: 'Auth fixture', email: 'new@fixture.invalid', password: '' };
    reply = 403;
    await fill(expected);
    await click(submit);
    await count(start + 1);
    await see('.Toastify__toast--error');
    await pathIs('/signup');
    report.cases.signupEmptyPasswordAndServerRejection = true;

    await open('/signup');
    expected = { ...expected, password: 'fixture-only-password' };
    reply = 403;
    hold = new Promise(done => { release = done; });
    await fill(expected);
    start = attempts.length;
    try {
      await click(submit);
      await count(start + 1);
      await shot('signup-submitting', 1366, 768);
      await click(submit);
      await count(start + 2);
      report.cases.signupWhilePending = attempts.length - start;
    } finally { release(); hold = undefined; }
    await see('.Toastify__toast--error');
    reply = 200;
    await click(submit);
    await pathIs('/login');
    assert.equal(await tokenPresent(), false);
    report.cases.signupSuccessRedirect = true;

    reply = undefined;
    for (const role of ['operator', 'admin']) {
      await open('/login');
      expected = { email: `${role}@fixture.invalid`, password: 'fixture-only-password' };
      await fill(expected);
      await press('Enter', 13, '\r');
      await pathIs('/tickets');
      await see('[role=tab]');
      assert(await tokenPresent());
      assert.equal(await page(() => !!document.querySelector('a[href="/users" i]')), role === 'admin');
      await navigate('/signup');
      await pathIs('/');
      await see('button[aria-label="Account"]');
      await until(() => page(() => !document.querySelector('.MuiBackdrop-root')), 'refreshed route ready');
      if (role === 'operator') {
        await until(() => authRequests('refresh_token').some(r => r.status === 200), 'successful session refresh');
        await page(() => { document.querySelector('header [role=switch]').click(); });
        await click('button[aria-label="Account"]');
        await click('[role=menuitem]', 'Logout');
        await pathIs('/login');
        assert.equal(await tokenPresent(), false);
        assert.equal(authRequests('logout').at(-1)?.authorization, 'synthetic-bearer');
        await open('/login');
        assert(await page(() => getComputedStyle(document.documentElement).colorScheme === 'dark' && localStorage.getItem('darkMode') === 'true'));
      } else {
        fixture.failRefresh();
        await open('/tickets/101', '/login');
        assert.equal(await tokenPresent(), false);
        assert.equal(authRequests('refresh_token').at(-1)?.status, 401);
      }
      report.cases[role] = true;
    }
    await cdp('DOM.enable');
    await cdp('Autofill.enable');
    report.autofill = [];
    for (const dark of [false, true]) {
      await open('/signup');
      await theme(dark);
      const { root } = await cdp('DOM.getDocument');
      const { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[name=name]' });
      const { node } = await cdp('DOM.describeNode', { nodeId });
      await cdp('Autofill.trigger', { fieldId: node.backendNodeId, address: { fields: [
        { name: 'NAME_FULL', value: 'Lawet Autofill Fixture' },
        { name: 'EMAIL_ADDRESS', value: 'autofill@fixture.invalid' },
      ] } });
      const fields = await page(() => [...document.querySelectorAll('form input')].map(input => {
        const { backgroundColor, color } = getComputedStyle(input);
        const surface = getComputedStyle(input.closest('.MuiOutlinedInput-root')).backgroundColor;
        const underlay = surface === 'rgba(0, 0, 0, 0)' ? getComputedStyle(document.body).backgroundColor : surface;
        return { name: input.name, filled: !!input.value, autofilled: input.matches(':autofill'),
          labelFloats: input.labels[0].dataset.shrink === 'true', backgroundColor, color, underlay };
      }));
      assert(fields.slice(0, 2).every(field => field.filled && field.autofilled) && !fields[2].filled, 'browser address autofill fills name and email only');
      const text = fields.slice(0, 2).map(field => contrast(field.color, composite(field.backgroundColor, field.underlay)));
      if (mode === 'after') assert(fields.every(field => field.labelFloats) && Math.min(...text) >= 4.5, 'autofilled fields remain readable');
      report.autofill.push({ dark, fields, text });
      await shot(`signup-autofill-${dark ? 'dark' : 'light'}`, 1366, 768);
    }
    assert(attempts.every(a => a.matches && a.method === 'POST'), 'auth methods, fields and exact fixture values must match');
    assert.equal(fixture.unexpected.length, 0, `unhandled fixture traffic (${fixture.unexpected.map(entry => entry.method || entry.error || entry.event || 'unknown').join(', ')})`);
    assert.equal(browser.blockedPage.size, 0, 'off-origin page requests');
    report.cancelledInterceptions = browser.fault.filter(text => text === 'Fetch.continueRequest: Invalid InterceptionId.').length;
    assert.equal(browser.fault.length, report.cancelledInterceptions, 'unexpected fixture interception faults');
    assert(![...browser.errors.keys()].some(key => key.startsWith('uncaught:')), 'uncaught browser error');
    checkRedaction(fixture);
    report.session = fixture.requests.filter(row => ['/auth/login', '/auth/refresh_token', '/auth/logout'].includes(row.path));
    const zoom = await openBrowser(resolve(build), createFixture(), { autoCloseHours: 0, browserZoom: 2 });
    try {
      await zoom.viewport(640, 620);
      await zoom.navigate('/signup');
      await until(() => zoom.evaluate(() => !!document.querySelector('form')), 'zoomed signup');
      report.zoom = await zoom.evaluate(() => {
        const link = document.querySelector('form a');
        link.scrollIntoView({ block: 'end' });
        const { bottom } = link.getBoundingClientRect();
        return { dpr: devicePixelRatio, width: innerWidth, height: innerHeight,
          horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
          bottomReachable: bottom <= innerHeight && bottom > 0 };
      });
      assert.equal(report.zoom.dpr, 2, '200% Chromium page zoom applied');
      if (mode === 'after') assert(!report.zoom.horizontalOverflow && report.zoom.bottomReachable, 'zoomed form reflows');
    } finally { await zoom.close(); }
    await writeFile(resolve(output, 'auth.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`pass: auth ${mode}; ${report.geometry.length} viewport cases, ${attempts.length} redacted calls`);
  }
} finally {
  await browser.close();
}
