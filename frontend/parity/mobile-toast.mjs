#!/usr/bin/env node
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { createFixture, checkRedaction } from './fixture.mjs';

const [build, output] = process.argv.slice(2);
assert(build && output, 'Usage: node frontend/parity/mobile-toast.mjs BUILD OUTPUT');
await mkdir(output, { recursive: true });

const fixture = createFixture();
for (let index = 1; index <= 12; index++) fixture.deliver(101, `Fixture message ${index}`, true);
const rest = fixture.rest;
const queueError = 'Antrean tidak dapat dihapus. Coba lagi.';
const queues = new Map(['Receiving', 'Sales', 'Dispatch', 'Support', 'Returns', 'Scheduling', 'Billing', 'Warehouse'].map((name, index) => {
  const id = 51 + index;
  return [id, { id, name: `Fixture ${name}`, color: '#167365', greetingMessage: 'Ada yang bisa kami bantu?' }];
}));
const report = { language: 'id', motion: 'no-preference', cases: [], queueRequests: [], failures: [] };
const signupRejects = [];
const actionRequests = [];
const transferError = 'Percakapan tidak dapat dialihkan.';
fixture.rest = (req, res, url) => {
  if (req.method === 'POST' && url.pathname === '/auth/signup') {
    req.resume();
    const error = actionRequests.length ? `Pendaftaran ditolak (${actionRequests.length}).` : 'ERR_USER_CREATION_DISABLED';
    signupRejects.push(() => res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error })));
    actionRequests.push({ action: 'signup', status: 400 });
    return;
  }
  if (req.method === 'GET' && /^\/users\/?$/.test(url.pathname) && req.headers.authorization === 'Bearer synthetic-admin') {
    return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ users: [] }));
  }
  if (req.method === 'PUT' && url.pathname === '/tickets/101' && req.headers.authorization === 'Bearer synthetic-admin') {
    req.resume();
    actionRequests.push({ action: 'transfer', status: 500 });
    return res.writeHead(500, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: transferError }));
  }
  if (url.pathname === '/contacts/51' && req.headers.authorization === 'Bearer synthetic-admin') {
    if (req.method === 'GET') return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ id: 51, name: 'Fixture Avery', number: '0000000000', email: '', extraInfo: [] }));
    if (req.method === 'PUT') {
      req.resume();
      actionRequests.push({ action: 'edit', status: 400 });
      return res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'Perubahan kontak ditolak.' }));
    }
  }
  const id = Number(url.pathname.split('/')[2]);
  const detail = /^\/queue\/\d+$/.test(url.pathname);
  const read = req.method === 'GET' && (url.pathname === '/queue' || detail);
  const deletion = req.method === 'DELETE' && detail;
  if (!read && !deletion) return rest(req, res, url);
  if (url.search || req.headers.authorization !== 'Bearer synthetic-admin' || (detail && !queues.has(id))) {
    fixture.unexpected.push({ method: req.method, id, error: 'queue probe contract' });
    return res.writeHead(400).end();
  }
  const status = deletion && id === 51 ? 500 : 200;
  report.queueRequests.push({ method: req.method, ...(deletion ? { id } : {}), status });
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  if (read) return res.end(JSON.stringify(detail ? queues.get(id) : [...queues.values()]));
  if (status === 500) return res.end(JSON.stringify({ error: queueError }));
  queues.delete(id);
  res.end();
  fixture.broadcast('queue', { action: 'delete', queueId: id });
};

const loginTargets = {
  headings: '[data-lawet-auth] h1, #auth-heading, [data-lawet-auth] header p',
  fields: '[data-lawet-auth] form .MuiOutlinedInput-root, [data-lawet-auth] form label',
  controls: '[data-lawet-auth] form input, [data-lawet-auth] form button, [data-lawet-auth] form a',
};
const queueTargets = {
  headings: '#management-title, #workspace-content thead th',
  hint: '#management-scroll-hint',
  controls: '#workspace-content button, header .MuiSwitch-root, header button, button[aria-controls="workspace-navigation"]',
  rows: '#workspace-content tbody tr',
};
const toastSelector = '.Toastify__toast';
const submit = 'form button[type=submit]';
const dialog = '[role=dialog][aria-labelledby="confirm-dialog"]';
const region = '#workspace-content [role=region][aria-labelledby="management-title"]';
const secret = /(?:[\w.-]+@(?:fixture|example)\.invalid|fixture-only-password|synthetic-(?:admin|user))/i;
const failures = report.failures;
const check = (condition, label) => { if (!condition) failures.push(label); };

// Clip the targets to their scrollports so offscreen queue columns cannot count as overlap.
function geometry(targets, toastSelector, expectedText) {
  const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const rect = el => {
    const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
    return { left, top, right, bottom, width, height };
  };
  const intersect = (a, b) => {
    const left = Math.max(a.left, b.left), top = Math.max(a.top, b.top);
    const right = Math.min(a.right, b.right), bottom = Math.min(a.bottom, b.bottom);
    return right > left && bottom > top ? { left, top, right, bottom, width: right - left, height: bottom - top } : null;
  };
  const visible = el => {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null;
    let clipped = intersect(rect(el), viewport);
    for (let parent = el.parentElement; clipped && parent && parent !== document.documentElement; parent = parent.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(parent);
      if (overflowX === 'visible' && overflowY === 'visible') continue;
      const bounds = rect(parent);
      const left = bounds.left + parent.clientLeft, top = bounds.top + parent.clientTop;
      clipped = intersect(clipped, {
        left: overflowX === 'visible' ? 0 : left,
        right: overflowX === 'visible' ? innerWidth : left + parent.clientWidth,
        top: overflowY === 'visible' ? 0 : top,
        bottom: overflowY === 'visible' ? innerHeight : top + parent.clientHeight,
      });
    }
    return clipped;
  };
  const hit = (el, box, fx = 0.5, fy = 0.5) => {
    const x = box.left + box.width * fx, y = box.top + box.height * fy;
    const at = document.elementFromPoint(x, y);
    return { x, y, available: el.contains(at), interceptedByToast: !!(toastSelector && at?.closest(toastSelector)) };
  };
  const notice = toastSelector && document.querySelector(toastSelector);
  const noticeBox = notice ? rect(notice) : null;
  const close = notice?.querySelector('button');
  const closeBox = close ? rect(close) : null;
  return {
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    scroll: { x: scrollX, y: scrollY },
    theme: getComputedStyle(document.documentElement).colorScheme,
    toast: notice && {
      box: noticeBox,
      inView: intersect(noticeBox, viewport)?.width === noticeBox.width && intersect(noticeBox, viewport)?.height === noticeBox.height,
      alert: notice.matches('[role=alert]') || !!notice.querySelector('[role=alert]'),
      textMatches: notice.textContent.trim() === expectedText,
      close: close && {
        box: closeBox, nameMatches: close.getAttribute('aria-label') === 'Tutup pemberitahuan',
        hits: [[0.5, 0.5], [0.125, 0.125], [0.875, 0.125], [0.125, 0.875], [0.875, 0.875]].map(([x, y]) => hit(close, closeBox, x, y)),
      },
    },
    targets: Object.fromEntries(Object.entries(targets).map(([group, selector]) => [group,
      [...document.querySelectorAll(selector)].flatMap((el, index) => {
        const box = visible(el);
        if (!box) return [];
        const overlap = noticeBox && intersect(box, noticeBox);
        return [{ index, element: el.tagName.toLowerCase(), box, overlap, center: hit(el, box),
          ...(overlap ? { overlapHit: hit(el, overlap) } : {}) }];
      }),
    ])),
  };
}

let browser;
try {
  browser = await openBrowser(resolve(build), fixture, { language: 'id', autoCloseHours: 0, motion: report.motion });
  const { evaluate: page, cdp } = browser;
  report.browser = (await cdp('Browser.getVersion')).product;
  const see = selector => until(() => page(s => document.querySelector(s)?.checkVisibility(), selector), selector);
  const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const move = (x, y) => cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const tap = async ({ x, y }) => {
    for (const type of ['mousePressed', 'mouseReleased']) {
      await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    }
    // A stationary pointer over the notice pauses its timer.
    await move(0, 0);
  };
  const click = async (selector, text) => {
    await see(selector);
    await page((selector, text) => {
      [...document.querySelectorAll(selector)].find(el => !text || el.textContent.trim() === text)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }, selector, text);
    const point = await until(() => page((selector, text) => {
      const target = [...document.querySelectorAll(selector)].find(el => !text || el.textContent.trim() === text);
      if (!target || target.disabled) return;
      const { x, y, width, height } = target.getBoundingClientRect();
      const center = { x: x + width / 2, y: y + height / 2 };
      if (target.contains(document.elementFromPoint(center.x, center.y))) return center;
    }, selector, text), 'action is hittable');
    await tap(point);
  };
  const clearNotice = () => until(() => page(s => !document.querySelector(s), toastSelector), 'notice removed');
  const enterText = async (selector, text) => {
    await page(s => document.querySelector(s).focus(), selector);
    await cdp('Input.insertText', { text });
  };
  const key = async (key, code, modifiers = 0) => {
    const event = { key, code: key, windowsVirtualKeyCode: code, modifiers };
    await cdp('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...event, ...(key === 'Enter' && { text: '\r' }) });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  };
  const settled = selector => until(() => page(s => {
    const notice = document.querySelector(s);
    return notice?.checkVisibility() && !notice.getAnimations().length;
  }, selector), `settled ${selector}`);
  const screen = (width, height) => browser.viewport(width, height);
  const cases = [[320, 680, 'light'], [320, 680, 'dark'], [390, 760, 'light'], [390, 760, 'dark']];
  const matchesTheme = theme => until(() => page(t => getComputedStyle(document.documentElement).colorScheme === t, theme), `${theme} theme`);
  const runNotice = async ({ width, height, theme, label, targets, severity, text, auto, trigger, anchor }) => {
    const name = `${label}-${width}-${theme}`;
    const sample = { name, width, height, theme, severity, dismissal: auto ? 'auto' : 'manual' };
    report.cases.push(sample);
    await paint();
    sample.before = await page(geometry, targets, null);
    await trigger();
    const specific = `${toastSelector}--${severity}`;
    const appeared = await until(() => page(s => document.querySelector(s)?.checkVisibility() && performance.now(), specific), 'notice appeared');
    await until(() => page(s => {
      const el = document.querySelector(s);
      return el?.checkVisibility() && !el.getAnimations().length && !document.querySelector('[role=dialog][aria-modal=true], [role=dialog][aria-labelledby="confirm-dialog"]');
    }, specific), 'settled notice and closed dialog');
    await anchor?.();
    await paint();
    const active = sample.active = await page(geometry, targets, specific, text);
    assert(await page(() => ![...document.querySelectorAll('#email, #password')].some(input => input.value)
      && !/[\w.-]+@(?:fixture|example)\.invalid|fixture-only-password|synthetic-(?:admin|user)/i.test(document.body.innerText)), 'No fixture credentials in capture');
    const screenshot = `${name}.png`;
    await browser.screenshot(join(output, screenshot), width, height);
    sample.screenshot = screenshot;

    check(active.viewport.width === width && active.viewport.height === height && active.viewport.dpr === 1 && active.theme === theme, `${name}: viewport or theme mismatch`);
    check(active.toast?.inView && active.toast.alert && active.toast.textMatches, `${name}: visible localized alert`);
    check(active.toast?.close?.nameMatches && active.toast.close.box.width >= 44 && active.toast.close.box.height >= 44
      && active.toast.close.hits.every(point => point.available), `${name}: named, hittable 44×44 close`);
    for (const [group, entries] of Object.entries(active.targets)) {
      check(entries.length > 0 || group === 'hint', `${name}: no visible ${group} to measure`);
      for (const entry of entries) {
        check(!entry.overlap, `${name}: overlaps ${group}[${entry.index}]`);
        check(!entry.center.interceptedByToast, `${name}: intercepts ${group}[${entry.index}] center`);
      }
    }

    if (!auto && active.toast?.close?.hits[0].available) {
      await tap(active.toast.close.hits[0]);
      sample.dismissedByClick = await until(() => page(s => !document.querySelector(s), specific), 'manual dismissal', 1200).catch(() => false);
      check(sample.dismissedByClick, `${name}: close click did not dismiss notice`);
    } else if (!auto) check(false, `${name}: cannot click the close button`);
    await clearNotice();
    sample.visibleMs = Math.round(await page(() => performance.now()) - appeared);
    if (auto) check(sample.visibleMs >= 2300 && sample.visibleMs <= 4500, `${name}: expected roughly three-second auto-dismiss`);
  };

  await browser.navigate('/login');
  await see(submit);
  for (const [width, height, theme] of cases) {
    await screen(width, height);
    await page(t => localStorage.setItem('darkMode', String(t === 'dark')), theme);
    const query = `?mobile-toast=${width}-${theme}`;
    await browser.navigate(`/login${query}`);
    await until(() => page(query => location.search === query && !!document.querySelector('#auth-heading'), query), 'fresh login');
    await matchesTheme(theme);
    await runNotice({ width, height, theme, label: 'login-error', targets: loginTargets, severity: 'error',
      text: 'Gagal masuk. Coba lagi.', trigger: () => click(submit) });
  }

  await screen(320, 320);
  await browser.navigate('/signup');
  await see('#name');
  for (const [selector, text] of [['#name', 'Fixture Signup'], ['#email', 'signup@fixture.invalid'], ['#password', 'fixture-only-password']]) {
    await enterText(selector, text);
  }
  const scrollForm = () => page(() => {
    document.querySelector('form a').scrollIntoView({ block: 'end' });
    return document.querySelector('main').scrollTop + scrollY;
  });
  await scrollForm();
  const formScroll = () => page(() => {
    const main = document.querySelector('main');
    return { top: main.scrollTop + scrollY, range: main.scrollHeight - main.clientHeight };
  });
  const signup = report.shortSignup = {};
  await click(submit);
  await until(() => signupRejects.length === 1, 'held Signup rejection');
  signup.beforeScroll = await formScroll();
  assert(signup.beforeScroll.top > 60, 'the short Signup form was scrolled before rejection');
  signupRejects.shift()();
  await settled(toastSelector);
  signup.active = await page(geometry, loginTargets, toastSelector, 'Admin menonaktifkan pembuatan akun pengguna.');
  signup.afterScroll = await formScroll();
  check(signup.active.toast.inView && signup.active.toast.alert && signup.active.toast.textMatches
    && signup.active.toast.close.hits.every(point => point.available), 'short Signup: server alert and dismissal in view');
  check(Math.abs(signup.afterScroll.top - signup.beforeScroll.top) <= 1, 'short Signup: scroll position preserved');
  check(Object.values(signup.active.targets).flat().every(target => !target.overlap), 'short Signup: no title or control overlap');
  signup.activeBottom = await scrollForm();
  const bottom = await page(geometry, { actions: 'form button[type=submit], form a' }, toastSelector, 'Admin menonaktifkan pembuatan akun pengguna.');
  check(bottom.toast.inView && bottom.targets.actions.length === 2 && bottom.targets.actions.every(target => target.box.height >= 44 && target.center.available && !target.overlap),
    'short Signup: submit and login link remain reachable while the notice is active');
  await page(() => {
    const style = document.createElement('style');
    style.id = 'fixture-redaction';
    style.textContent = 'form input { -webkit-text-fill-color: transparent !important; caret-color: transparent !important }';
    document.head.append(style);
  });
  await browser.screenshot(join(output, 'signup-error-320-short.png'), 320, 320);
  await page(() => document.getElementById('fixture-redaction').remove());
  await clearNotice();
  signup.dismissedScroll = await formScroll();
  check(signup.dismissedScroll.range === signup.beforeScroll.range && signup.dismissedScroll.top <= signup.dismissedScroll.range + 1,
    'short Signup: original scroll range restored on dismissal');

  for (let i = 0; i < 4; i++) await click(submit);
  await until(() => signupRejects.length === 4, 'four simultaneous Signup rejections');
  signupRejects.splice(0).forEach(release => release());
  const stack = report.stack = await until(() => page(() => {
    const close = [...document.querySelectorAll('.Toastify__close-button')];
    if (close.length !== 4 || close.some(button => button.closest('.Toastify__toast').getAnimations().length)) return;
    const stack = close[0].closest('.Toastify__toast-container');
    return { height: stack.clientHeight, scrollHeight: stack.scrollHeight };
  }), 'settled overflow stack');
  assert(stack.scrollHeight > stack.height, 'test exercises a clipped stack');
  await page(() => document.activeElement.blur());
  for (let i = 0; i < 12; i++) {
    await key('Tab', 9);
    const focus = await page(() => {
      const button = document.activeElement;
      if (!button.matches('.Toastify__close-button')) return null;
      const stack = button.closest('.Toastify__toast-container');
      const box = button.getBoundingClientRect(), bounds = stack.getBoundingClientRect();
      const ring = getComputedStyle(button);
      return { index: [...stack.querySelectorAll('button')].indexOf(button), scroll: stack.scrollTop,
        visible: box.top >= Math.max(bounds.top, 0) && box.bottom <= Math.min(bounds.bottom, innerHeight),
        buttonBounds: [box.top, box.bottom], stackBounds: [bounds.top, bounds.bottom],
        focusVisible: button.matches(':focus-visible') && ring.outlineStyle !== 'none' && parseFloat(ring.outlineWidth) > 0,
        hittable: button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)) };
    });
    if (focus?.index !== 3) continue;
    stack.focus = focus;
    const closing = await page(() => {
      const button = document.activeElement;
      window.focusedNotice = button.closest('.Toastify__toast');
      button.addEventListener('click', event => { window.noticeKeyboardClick = event.isTrusted && event.detail === 0; }, { capture: true, once: true });
      return window.focusedNotice.id;
    });
    await key('Enter', 13);
    stack.dismissed = await until(() => page(id => window.noticeKeyboardClick === true
      && !window.focusedNotice.isConnected && !document.getElementById(id)), 'Enter dismisses the focused notice', 1450).catch(() => false);
    break;
  }
  check(stack.focus?.visible && stack.focus.focusVisible && stack.focus.hittable && stack.focus.scroll > 0 && stack.dismissed, 'over-cap notices: Tab scroll, visible focus and Enter dismissal');
  await clearNotice();
  await screen(390, 760);
  await browser.navigate('/login');
  await see(submit);
  for (const [selector, text] of [['#email', 'admin@fixture.invalid'], ['#password', 'fixture-only-password']]) {
    await page(s => document.querySelector(s).focus(), selector);
    await cdp('Input.insertText', { text });
  }
  await click(submit);
  await until(() => page(() => location.pathname === '/tickets' && !!document.querySelector('#workspace-content')), 'signed-in workspace');
  await clearNotice();
  const navigation = '#workspace-navigation';
  await click(`button[aria-controls="workspace-navigation"]`);
  await click(`${navigation} a[href="/queues"]`);
  await see('#management-title');
  await until(() => page(() => document.querySelector('#workspace-content tbody tr')?.cells[0].textContent === 'Fixture Receiving'), 'loaded queue rows');

  const anchor = () => page(s => { const table = document.querySelector(s); table.scrollTop = 0; table.scrollLeft = 0; }, region);

  async function deleteQueue(name) {
    await click(`#workspace-content button[aria-label="Hapus ${name}"]`);
    await see(dialog);
    await click(`${dialog} button`, 'OK');
  }

  for (const [index, [width, height, theme]] of cases.entries()) {
    await screen(width, height);
    if (await page(t => getComputedStyle(document.documentElement).colorScheme !== t, theme)) {
      await page(() => document.querySelector('header [role=switch]').click());
    }
    await matchesTheme(theme);
    const name = queues.get(52 + index).name;
    await runNotice({ width, height, theme, label: 'queue-success', targets: queueTargets, severity: 'success',
      text: 'Antrean dihapus.', trigger: () => deleteQueue(name), anchor });
    check(await page(name => ![...document.querySelectorAll('#workspace-content tbody tr')].some(row => row.cells[0].textContent === name), name), `queue-success-${width}-${theme}: deleted row removed`);
    await runNotice({ width, height, theme, label: 'queue-error', targets: queueTargets, severity: 'error', auto: true,
      text: queueError, trigger: () => deleteQueue('Fixture Receiving'), anchor });
    check(await page(() => document.querySelector('#workspace-content tbody tr')?.cells[0].textContent === 'Fixture Receiving'), `queue-error-${width}-${theme}: rejected row retained`);
  }

  await browser.navigate('/tickets/101');
  const list = '#messagesList';
  await see(`${list} [data-message-bubble]`);
  const editor = '[data-composer-frame] textarea[aria-label="Pesan"]';
  const send = '[data-composer-frame] button[aria-label="Kirim pesan"]';
  await until(() => page(s => {
    const input = document.querySelector(s);
    return input?.checkVisibility() && !input.disabled;
  }, editor), 'writable composer');
  await enterText(editor, 'fixture failure');
  assert.equal(await page(s => document.querySelector(s).value, editor), 'fixture failure', 'composer accepted the draft');
  const transcript = () => page(() => {
    const scroller = document.querySelector('#messagesList');
    const bounds = scroller.getBoundingClientRect();
    const bubbles = [...scroller.querySelectorAll('[data-message-bubble]')];
    const first = bubbles.findIndex(node => node.getBoundingClientRect().bottom > bounds.top);
    const range = scroller.scrollHeight - scroller.clientHeight;
    return { count: bubbles.length, first, offset: bubbles[first].getBoundingClientRect().top - bounds.top,
      range, gap: range - scroller.scrollTop,
      height: scroller.clientHeight, width: scroller.offsetWidth, clientWidth: scroller.clientWidth };
  });
  report.transcript = {};
  for (const position of ['bottom', 'history']) {
    await page(position => {
      const scroller = document.querySelector('#messagesList');
      scroller.scrollTop = scroller.scrollHeight - scroller.clientHeight - (position === 'bottom' ? 0 : 260);
    }, position);
    await paint();
    const sample = report.transcript[position] = { before: await transcript() };
    assert(position === 'bottom' ? sample.before.gap <= 1 : sample.before.gap >= 250);
    await click(send);
    await settled(toastSelector);
    sample.active = await transcript();
    sample.draftRetained = await page(s => document.querySelector(s).value === 'fixture failure', editor);
    await browser.screenshot(join(output, `send-${position}-390-dark.png`), 390, 760);
    await clearNotice();
    sample.after = await transcript();
    check(sample.draftRetained && sample.active.count === sample.before.count, `${position}: rejected send retains draft and messages`);
    for (const state of [sample.active, sample.after]) {
      check(position === 'bottom' ? state.gap <= 1 : state.first === sample.before.first && Math.abs(state.offset - sample.before.offset) <= 1,
        `${position}: transcript position preserved`);
    }
  }

  const pageReads = () => fixture.requests.filter(row => row.path === '/messages/101' && row.method === 'GET').map(row => row.query.pageNumber);
  assert.deepEqual(pageReads(), ['1'], 'notices did not page while reading latest or history');
  const fitHeight = await page(() => {
    const scroller = document.querySelector('#messagesList');
    return innerHeight + scroller.scrollHeight - scroller.clientHeight + 20;
  });
  await browser.navigate('/tickets');
  await until(() => page(() => location.pathname === '/tickets' && !document.querySelector('#messagesList')), 'exited transcript');
  await screen(390, fitHeight);
  await browser.navigate('/tickets/101');
  await until(() => page(() => document.querySelectorAll('#messagesList [data-message-bubble]').length === 32), 'fitting transcript loaded');
  await until(() => page(s => document.querySelector(s)?.matches(':enabled'), editor), 'fitting writable composer');
  await enterText(editor, 'fixture failure');
  await paint();
  const fit = report.transcript.fitting = { before: await transcript() };
  assert.deepEqual([fit.before.first, fit.before.range], [0, 0], 'transcript fits before the notice');
  await click(send);
  await settled(toastSelector);
  fit.active = await transcript();
  assert(fit.active.range > 50, 'the notice makes a previously fitting transcript overflow');
  check(fit.active.gap <= 1, 'fitting transcript: latest message stays visible when a notice makes it overflow');
  await page(() => { const list = document.querySelector('#messagesList'); list.scrollTop = list.scrollHeight; });
  await paint();
  await click('.Toastify__close-button');
  await clearNotice();
  fit.after = await transcript();
  // A page request would be issued after the transcript's 500 ms debounce.
  await new Promise(resolve => setTimeout(resolve, 600));
  fit.pages = pageReads();
  check(fit.after.range === 0 && fit.after.first === 0 && fit.pages.join() === '1,1', 'fitting transcript: dismissal clamp does not page history');
  await screen(390, fitHeight - 21);
  await paint();
  const range = (await transcript()).range;
  if (range !== 1) await screen(390, fitHeight - 21 + range - 1);
  await paint();
  const shortRange = fit.shortRange = await transcript();
  assert.deepEqual([shortRange.range, shortRange.gap], [1, 0], 'one pixel of overflow at latest');
  await new Promise(resolve => setTimeout(resolve, 600));
  assert.deepEqual(pageReads(), ['1', '1'], 'resize to one pixel does not page before the deliberate scroll');
  await page(() => { document.querySelector('#messagesList').scrollTop = 0; });
  fit.deliberatePaging = await until(() => pageReads().includes('2'), 'deliberate older-page request', 1500).catch(() => false);
  check(fit.deliberatePaging && pageReads().join() === '1,1,2', 'fitting transcript: deliberate scroll through one pixel requests one older page');
  await screen(390, 760);

  const transfer = '[role=dialog][aria-labelledby="transfer-ticket-title"]';
  await click('button[aria-label="Tindakan"]');
  await click('[role=menuitem]', 'Alihkan');
  await see(transfer);
  await enterText(`${transfer} input[type=text]`, 'Fixture Operator');
  await click(`${transfer} button`, 'Alihkan');
  await settled(toastSelector);
  report.transfer = await page(geometry, { dialog: `${transfer} h2, ${transfer} input, ${transfer} button:not([data-workspace-toasts] *), ${transfer} [role=button]` }, toastSelector, transferError);
  check(report.transfer.targets.dialog.length > 0 && report.transfer.targets.dialog.every(target => !target.overlap), 'transfer: dialog stays open and controls are clear');
  check(report.transfer.toast.inView && report.transfer.toast.alert && report.transfer.toast.textMatches && report.transfer.toast.close.hits.every(point => point.available), 'transfer: visible error and close above dialog');
  report.transfer.accessible = await page(s => !!document.querySelector('.Toastify__toast')?.closest(s)
    && !document.querySelector('.Toastify__toast')?.closest('[aria-hidden=true], [inert]'), transfer);
  check(report.transfer.accessible, 'transfer: notice belongs to the active dialog and is not hidden from assistive technology');
  await browser.screenshot(join(output, 'transfer-error-390-dark.png'), 390, 760);
  if (report.transfer.toast.close.hits[0].available) {
    await tap(report.transfer.toast.close.hits[0]);
    check(await until(() => page(() => !document.querySelector('.Toastify__toast')), 'dismiss transfer notice', 1200).catch(() => false), 'transfer: pointer dismisses notice');
  }
  await clearNotice();
  await click(`${transfer} button`, 'Alihkan');
  await settled(toastSelector);
  const transferQueue = `${transfer} [role=button][aria-labelledby~="transfer-ticket-queue"]`;
  await click(transferQueue);
  await see('[role=listbox]');
  await until(() => page(() => !document.querySelector('[role=listbox]')?.closest('.MuiPopover-paper')?.getAnimations().length), 'settled Queue Select');
  report.transfer.selectAccessible = await page(() => {
    const notice = document.querySelector('.Toastify__toast');
    const listbox = document.querySelector('[role=listbox]');
    const popup = listbox.closest('body > [role=presentation]');
    return !!notice && popup.contains(notice) && !listbox.contains(notice) && !notice.closest('[aria-hidden=true], [inert]');
  });
  check(report.transfer.selectAccessible, 'transfer: notice remains accessible while Queue Select is open');
  const popupGeometry = report.transfer.selectGeometry = await page(geometry, { options: '[role=listbox] [role=option]' }, toastSelector, transferError);
  check(popupGeometry.toast?.close.box.width >= 44 && popupGeometry.toast.close.box.height >= 44
    && popupGeometry.toast.close.hits.every(point => point.available)
    && popupGeometry.targets.options.length > 0 && popupGeometry.targets.options.every(option => option.center.available && !option.overlap),
  'transfer: 44px close and visible Select options remain hittable without overlap');
  await key('Escape', 27);
  check(await until(() => page(() => !document.querySelector('[role=listbox]')), 'Escape closes only Queue Select', 1200).catch(() => false), 'transfer: Escape closes the Select');
  report.transfer.returned = await page(s => !!document.querySelector('.Toastify__toast')?.closest(s), transfer);
  check(report.transfer.returned, 'transfer: notice returns to the open dialog');
  const transferClose = `${transfer} .Toastify__close-button`;
  await until(() => page(s => document.activeElement.matches(s), transferQueue), 'focus returns to Queue Select');
  for (let tab = 0; tab < 4 && !await page(s => document.activeElement.matches(s), transferClose); tab++) {
    await key('Tab', 9, 8);
  }
  assert(await page(s => document.activeElement.matches(s), transferClose), 'reverse Tab reaches the notice close after Queue Select closes');
  await key('Escape', 27);
  report.transfer.escaped = await until(() => page(s => !document.querySelector(s)?.checkVisibility(), transfer), 'Escape from transfer notice closes dialog', 1000).catch(() => false);
  check(report.transfer.escaped, 'transfer: Escape from focused notice closes its dialog');
  if (report.transfer.escaped) {
    check(await until(() => page(() => document.activeElement.matches('button[aria-label="Tindakan"]')), 'transfer trigger regained focus', 1000).catch(() => false), 'transfer: action trigger regains focus');
  }
  if (!report.transfer.escaped) await click(`${transfer} button`, 'Batal');
  await clearNotice();

  const inspector = '#contact-inspector';
  const edit = '[role=dialog][aria-labelledby="form-dialog-title"]';
  await click('button[aria-controls="contact-inspector"]');
  await click(`${inspector} button`, 'Edit kontak');
  await until(() => page(s => document.querySelector(`${s} input[name=name]`)?.value === 'Fixture Avery', edit), 'loaded Edit Contact');
  await click(`${edit} button[type=submit]`);
  await settled(toastSelector);
  const editClose = `${edit} .Toastify__close-button`;
  await page(s => document.querySelector(s)?.focus(), editClose);
  assert(await page(s => document.activeElement.matches(s), editClose), 'nested edit notice close receives focus');
  await key('Escape', 27);
  const nested = report.nested = {};
  nested.closedEditOnly = await until(() => page((edit, inspector) => !document.querySelector(edit)?.checkVisibility()
    && document.querySelector(inspector)?.checkVisibility(), edit, inspector), 'Escape closes Edit, keeps Inspector', 1000).catch(() => false);
  check(nested.closedEditOnly, 'nested edit: Escape from the focused notice closes only Edit');
  if (nested.closedEditOnly) {
    nested.restoredFocusAndNotice = await page(s => !!document.querySelector('.Toastify__toast')?.closest(s)
      && document.activeElement.closest(s) && document.activeElement.textContent.trim() === 'Edit kontak', inspector);
    check(nested.restoredFocusAndNotice, 'nested edit: Inspector regains Edit focus and the live notice');
  }
  await clearNotice();
  report.actionRequests = actionRequests;
  assert.deepEqual(actionRequests, [...Array(5).fill({ action: 'signup', status: 400 }), ...Array(2).fill({ action: 'transfer', status: 500 }), { action: 'edit', status: 400 }]);
  assert.deepEqual(fixture.requests.filter(row => row.path === '/messages/101' && row.method === 'POST').map(row => row.status), [400, 400, 400]);

  report.loginStatuses = fixture.requests.filter(row => row.path === '/auth/login' && row.method === 'POST').map(row => row.status);
  assert.deepEqual(report.loginStatuses, [401, 401, 401, 401, 200], 'login request outcomes');
  assert.deepEqual(report.queueRequests.filter(row => row.method === 'DELETE').map(({ id, status }) => [id, status]),
    [52, 53, 54, 55].flatMap(id => [[id, 200], [51, 500]]), 'queue request outcomes');
  checkRedaction(fixture);
  report.unexpected = fixture.unexpected;
  assert.equal(fixture.unexpected.length, 0, 'unexpected fixture requests');
  assert.equal(browser.blockedPage.size, 0, 'blocked app requests');
  assert.equal(browser.fault.length, 0, 'browser interception faults');
  assert(![...browser.errors.keys()].some(kind => kind.startsWith('uncaught:')), 'uncaught browser exception');
} catch (error) {
  report.interrupted = report.cases.at(-1)?.name ?? 'setup';
  throw error;
} finally {
  signupRejects.splice(0).forEach(release => release());
  try {
    report.status = report.interrupted ? 'incomplete' : failures.length ? 'fail' : 'pass';
    const json = JSON.stringify(report, null, 2) + '\n';
    assert.doesNotMatch(json, secret);
    await writeFile(join(output, 'mobile-toast.json'), json);
  } finally {
    await browser?.close();
  }
}
assert(!failures.length, `${failures.length} failed checks; see mobile-toast.json for geometry and PNGs`);
console.log(`${report.cases.length} mobile notices passed; see mobile-toast.json`);
