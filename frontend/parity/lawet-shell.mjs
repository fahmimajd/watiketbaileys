import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture } from './fixture.mjs';

const [build, output] = process.argv.slice(2);
assert(build && output, 'Usage: node frontend/parity/lawet-shell.mjs <build> <output>');
await mkdir(output, { recursive: true });
const report = { autoCloseHours: 0, screenshots: {}, navigation: {} };
const toggle = '[data-sidebar-toggle]';
const mobile = 'button[aria-controls="workspace-navigation"]:not([data-sidebar-toggle])';
const drawer = '[role=dialog]#workspace-navigation';
const notifications = 'header [aria-label="Open Notifications"]';
const account = 'header [aria-label="Account"]';
const darkMode = 'header [role=switch]';
const inbox = 'main section[aria-label="Tickets"]';
const conversation = 'main section[aria-label="Conversation"]';
const row = `${inbox} [data-ticket-id="101"]`;
const inspector = 'button[aria-controls="contact-inspector"]';
const paths = ['/', '/connections', '/tickets', '/contacts', '/quickAnswers'];

async function check(role) {
  const fixture = createFixture({ inbox: true });
  const browser = await openBrowser(resolve(build), fixture, { fixedNow: '2025-01-15T13:00:00.000Z', autoCloseHours: 0 });
  const { cdp, evaluate: page, navigate, viewport } = browser;
  const see = s => until(() => page(s => document.querySelector(s)?.checkVisibility(), s), s);
  const click = async s => { await see(s); await page(s => document.querySelector(s).click(), s); };
  const focus = s => page(s => document.querySelector(s).focus(), s);
  const focused = s => until(() => page(s => document.activeElement.matches(s), s), `focus ${s}`);
  const assertTheme = dark => until(() => page(d => getComputedStyle(document.documentElement).colorScheme === (d ? 'dark' : 'light') && (localStorage.getItem('darkMode') === 'true') === d, dark), 'persisted theme');
  const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const press = async key => {
    const fields = { key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: { Enter: 13, Escape: 27, Tab: 9, ' ': 32 }[key] };
    await cdp('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...fields, ...(key === 'Enter' && { text: '\r' }) });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...fields });
  };
  const setTheme = async dark => {
    if (await page(s => document.querySelector(s).checked, darkMode) !== dark) await click(darkMode);
    await assertTheme(dark);
  };
  const nav = () => page(() => [...document.querySelectorAll('#workspace-navigation a')].map(el => ({
    path: el.getAttribute('href'), name: el.getAttribute('aria-label'), current: el.getAttribute('aria-current'),
    icon: el.querySelector('svg')?.getAttribute('aria-hidden'), size: +el.querySelector('svg')?.getAttribute('width'),
    stroke: +el.querySelector('svg')?.getAttribute('stroke-width'), labelVisible: el.querySelector('[data-nav-label]')?.checkVisibility(),
  })));
  async function capture(name, width, height) {
    await paint();
    const result = await page((inbox, conversation) => {
      const rect = node => node?.getBoundingClientRect();
      const visible = node => node?.checkVisibility({ visibilityProperty: true });
      const list = [...document.querySelectorAll(`${inbox} div[name=closed]`)].find(visible);
      const scroll = rect(list);
      const panel = document.querySelector(inbox);
      const rows = [...(list?.querySelectorAll('[data-ticket-id]') ?? [])];
      const controls = [...document.querySelectorAll('header button, main button, main [role=tab], nav a')].filter(visible);
      const offscreen = controls.filter(el => rect(el).left < -1 || rect(el).right > innerWidth + 1);
      const brand = document.querySelector('img[src="/sapuan.svg"]');
      return { viewport: [innerWidth, innerHeight], overflow: document.documentElement.scrollWidth - innerWidth,
        offscreen: offscreen.map(el => el.getAttribute('aria-label') || el.textContent), brand: !!brand?.naturalWidth,
        rail: rect(document.querySelector('nav#workspace-navigation'))?.width ?? 0,
        inbox: visible(panel) ? rect(panel).width : 0,
        conversation: rect(document.querySelector(conversation))?.width ?? 0,
        transcript: document.querySelector('#messagesList')?.clientWidth ?? 0,
        header: scroll ? scroll.top - rect(panel).top : null,
        rows: rows.filter(el => rect(el).top >= scroll.top - 0.01 && rect(el).bottom <= scroll.bottom + 0.01).length };
    }, inbox, conversation);
    assert.deepEqual(result.viewport, [width, height], name);
    assert.equal(result.overflow, 0, name);
    assert.deepEqual(result.offscreen, [], name);
    assert(result.brand, name);
    await browser.screenshot(join(output, `${name}.png`), width, height);
    report.screenshots[name] = result;
    return result;
  }

  try {
    report.browser = (await cdp('Browser.getVersion')).product;
    await viewport(1366, 768);
    await navigate('/login');
    await see('input[name=email]');
    assert.equal(await page(() => document.title), 'Lawet Kebumen');
    if (role === 'admin') await capture('login-light', 1366, 768);
    for (const [id, text] of [['email', `${role}@fixture.invalid`], ['password', 'fixture-only-password']]) {
      await focus(`input[name=${id}]`);
      await cdp('Input.insertText', { text });
    }
    await click('button[type=submit]');
    await see(row);
    await click(row);
    await see('#messagesList');
    await until(() => fixture.rooms().some(rooms => rooms.includes('101')), 'active room');
    await delay(700);
    const expectedPaths = role === 'admin' ? [...paths, '/users', '/queues', '/settings'] : paths;
    const links = await nav();
    assert.deepEqual(links.map(x => x.path), expectedPaths);
    assert(links.every(x => x.name && x.icon === 'true' && x.size === 18 && x.stroke === 1.75 && x.labelVisible));
    assert.equal(links.find(x => x.path === '/tickets').current, 'page');
    assert.equal(links[0].current, null);
    await see('a[href="/connections"] .MuiBadge-badge:not(.MuiBadge-invisible)');
    assert.equal(await page(() => document.querySelector('a[href="/connections"] .MuiBadge-badge').textContent), '!');
    await until(() => page(() => !document.querySelector('.Toastify__toast--success')), 'login toast dismissed');
    report.navigation[role] = links;
    const identity = [`${row}`, '#messagesList', notifications, account, darkMode, `${inbox} [aria-label="Queues"]`, 'a[href="/tickets"]', toggle];
    await page(s => { window.lawetNodes = s.map(sel => document.querySelector(sel)); }, identity);
    const rest = fixture.requests.length, socket = fixture.socket.length;
    const switchSidebar = async expanded => {
      await focus(toggle);
      await press('Enter');
      await see(`${toggle}[aria-expanded="${expanded}"]`);
      await focused(toggle);
      assert(await page(selectors => selectors.every((s, i) => window.lawetNodes[i] && window.lawetNodes[i] === document.querySelector(s)), identity));
      assert((await nav()).every(x => x.labelVisible === expanded));
    };
    if (role === 'admin') {
      for (const [width, height, size] of [[1366, 768, 'laptop'], [1920, 1080, 'desktop']]) {
        await viewport(width, height);
        for (const dark of [false, true]) {
          await setTheme(dark);
          for (const expanded of [true, false]) {
            if (!expanded) await switchSidebar(false);
            const frame = await capture(`${size}-${dark ? 'dark' : 'light'}-${expanded ? 'expanded' : 'rail'}`, width, height);
            assert.equal(frame.rail, expanded ? 192 : 60);
            assert.equal(frame.inbox, 324);
            assert.equal(frame.conversation, width - frame.rail - frame.inbox);
            assert(frame.rows >= 10, `${frame.rows} complete rows at ${size}`);
          }
          await switchSidebar(true);
        }
      }
      await click(inspector);
      await see('#contact-inspector a[href^="tel:"]');
      await capture('desktop-dark-inspector', 1920, 1080);
      await press('Escape');
      await focused(inspector);
      await viewport(768, 900);
      const expandedTablet = await capture('tablet-768-expanded', 768, 900);
      assert.deepEqual([expandedTablet.rail, expandedTablet.inbox, expandedTablet.conversation], [192, 324, 252]);
      await switchSidebar(false);
      const tablet = await capture('tablet-768', 768, 900);
      assert.deepEqual([tablet.rail, tablet.inbox, tablet.conversation], [60, 324, 384]);
    } else {
      await switchSidebar(false);
      await switchSidebar(true);
    }
    await delay(700);
    const layoutOnly = { rest: fixture.requests.slice(rest), socket: fixture.socket.slice(socket) };
    assert.deepEqual(layoutOnly, { rest: [], socket: [] });
    report.navigation[`${role}LayoutOnly`] = layoutOnly;
    await viewport(768, 900);
    await viewport(767, 900);
    assert(await page((s, i) => document.querySelector(s) === window.lawetNodes[i], darkMode, identity.indexOf(darkMode)));
    await viewport(390, 844);
    if (role === 'admin') await capture('phone-390-dark-thread', 390, 844);
    await click('button[aria-label="Back to inbox"]');
    await see(row);
    for (const [width, height, dark] of [[390, 844, true], [320, 640, false]]) {
      await viewport(width, height);
      await setTheme(dark);
      const targets = await page((mobile, notifications, account, theme) => {
        const rect = s => document.querySelector(s).getBoundingClientRect();
        const switchInput = document.querySelector(theme);
        const { left, right, top, bottom } = switchInput.closest('.MuiSwitch-root').getBoundingClientRect();
        const corners = [{ x: left + 1, y: top + 1 }, { x: right - 1, y: bottom - 1 }];
        return { buttons: [mobile, notifications, account].map(s => [rect(s).width, rect(s).height]),
          switchSize: [right - left, bottom - top], corner: corners[0],
          switchHit: corners.every(({ x, y }) => document.elementFromPoint(x, y) === switchInput) };
      }, mobile, notifications, account, darkMode);
      assert(targets.buttons.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(targets));
      assert.deepEqual(targets.switchSize, [44, 44]);
      assert(targets.switchHit, `Theme switch target at ${width}px`);
      for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, ...targets.corner, button: 'left', clickCount: 1 });
      await assertTheme(!dark);
      await focus(darkMode);
      await press(' ');
      await assertTheme(dark);
      await focused(darkMode);
      report.navigation[`${role}${width}ThemeTarget`] = { size: targets.switchSize, pointer: true, keyboard: true };
      const prefix = `phone-${width}-${dark ? 'dark' : 'light'}`;
      if (role === 'admin') await capture(`${prefix}-inbox`, width, height);
      await focus(mobile);
      await press('Enter');
      await focused(`${drawer} button`);
      if (role === 'admin') await capture(`${prefix}-menu`, width, height);
      assert.deepEqual((await nav()).map(x => x.path), expectedPaths);
      await press('Tab');
      await focused(`${drawer} a[href="/"]`);
      await press('Escape');
      await focused(mobile);
    }
    await setTheme(true);
    await cdp('Page.reload');
    await see(row);
    await assertTheme(true);
    assert(await page(s => document.querySelector(s).checked, darkMode));
    assert.deepEqual(fixture.unexpected, []);
    assert.deepEqual(browser.fault, []);
    checkRedaction(fixture);
  } finally {
    await browser.close();
  }
}

try {
  for (const role of ['admin', 'operator']) await check(role);
  report.status = 'pass';
  console.log(`pass: roles, keyboard sidebar, stable owners, geometry and ${Object.keys(report.screenshots).length} native PNGs`);
} catch (error) {
  report.status = 'failed';
  report.failure = error.message;
  throw error;
} finally {
  await writeFile(join(output, 'measurements.json'), `${JSON.stringify(report, null, 2)}\n`);
}
