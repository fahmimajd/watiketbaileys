import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture } from './fixture.mjs';

const [build, output, mode] = process.argv.slice(2);
assert(build && output && (!mode || mode === '--before'), 'Usage: node frontend/parity/refinement.mjs <build> <output> [--before]');
const before = mode === '--before';
const fixture = createFixture();
fixture.enablePaging();
const browser = await openBrowser(resolve(build), fixture, { fixedNow: '2025-01-15T13:00:00.000Z', autoCloseHours: 0 });
const { evaluate: page, cdp, viewport, navigate } = browser;
const report = { browser: (await cdp('Browser.getVersion')).product, autoCloseHours: 0, screenshots: {}, checks: {}, failures: [] };
const row = '[data-ticket-id="101"]';
const trigger = '[aria-controls="contact-inspector"]';
const panel = '#contact-inspector';
const close = `${panel} [aria-label="Close contact details"]`;
const menu = '[aria-controls="workspace-navigation"][aria-haspopup="dialog"]';
const drawer = '#workspace-navigation[role="dialog"]';
const composer = 'textarea:not([aria-hidden=true])';
const tel = `${panel} a[href^="tel:"]`;
const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
const seen = sel => page(s => !!document.querySelector(s)?.checkVisibility({ visibilityProperty: true }), sel);
const see = sel => until(() => seen(sel), sel);
const hidden = sel => until(async () => !(await seen(sel)), `${sel} hidden`);
const path = pathname => until(() => page(p => location.pathname === p, pathname), pathname);
const focus = sel => page(s => document.querySelector(s).focus(), sel);
const focused = sel => until(() => page(s => document.activeElement.matches(s), sel), `${sel} focused`);
const outline = sel => until(() => page(s => {
  const el = document.activeElement;
  const style = getComputedStyle(el);
  return el.matches(s) && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
}, sel), `${sel} focus outline`);
const press = async (key, modifiers = 0) => {
  const windowsVirtualKeyCode = { Escape: 27, Enter: 13, Tab: 9 }[key];
  await cdp('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', key, code: key, windowsVirtualKeyCode, modifiers, ...(key === 'Enter' ? { text: '\r' } : {}) });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode });
};
const clickAt = async (x, y) => {
  for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
};
const click = async (selector, text = null, last = false) => {
  const point = await until(() => page((s, t, end) => {
    const matches = [...document.querySelectorAll(s)].filter(el => el.checkVisibility({ visibilityProperty: true }) && (!t || el.textContent.trim() === t));
    const el = end ? matches.at(-1) : matches[0];
    if (!el) return;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const { x, y, width, height } = el.getBoundingClientRect();
    const px = x + width / 2, py = y + height / 2;
    if (el.contains(document.elementFromPoint(px, py))) return [px, py];
  }, selector, text, last), text || selector);
  await clickAt(...point);
};
const type = async (sel, text) => {
  await see(sel);
  await focus(sel);
  await cdp('Input.insertText', { text });
};
const size = async (width, height = 900) => { await viewport(width, height); await paint(); };
const currentRoom = room => until(() => fixture.rooms().some(rooms => rooms.includes(room)), `room ${room}`);
const login = async role => {
  await type('input[name=email]', `${role}@fixture.invalid`);
  await type('input[name=password]', 'fixture-only-password');
  await click('button[type=submit]');
  await path('/tickets');
  await currentRoom('open');
};
const theme = async dark => {
  if (await page(() => document.querySelector('header [role=switch]').checked) !== dark) await click('header [role=switch]');
  await until(() => page(d => getComputedStyle(document.documentElement).colorScheme === (d ? 'dark' : 'light'), dark), 'theme painted');
};
const openInspector = async () => { await click(trigger); await see(tel); await focused(close); };
const dismiss = async () => { await press('Escape'); await hidden(panel); await outline(trigger); };
const capture = async (name, width, height) => {
  await paint();
  await browser.screenshot(join(output, `${name}.png`), width, height);
  report.screenshots[name] = await page((w, h) => {
    const rect = el => { const { x, y, width, height } = el.getBoundingClientRect(); return { x, y, width, height }; };
    const styles = el => { const s = getComputedStyle(el); return { color: s.color, background: s.backgroundColor, size: s.fontSize, lineHeight: s.lineHeight }; };
    const rows = [...document.querySelectorAll('[data-ticket-id]')].filter(row => row.getClientRects().length);
    const first = rows[0];
    const list = first?.closest('div[name=closed]');
    const box = list && rect(list);
    const full = box ? rows.filter(row => { const r = rect(row); return r.y >= box.y - 0.01 && r.y + r.height <= box.y + box.height + 0.01; }).length : null;
    const el = document.getElementById('messagesList');
    const nav = document.querySelector('#workspace-navigation, nav[aria-label="Workspace navigation"]');
    const inspector = document.querySelector('#contact-inspector:not([hidden])');
    return {
      width: w, height: h, documentWidth: document.documentElement.scrollWidth, theme: getComputedStyle(document.documentElement).colorScheme,
      visibleControlsOutsideViewport: [...document.querySelectorAll('button, [role=tab], nav a, textarea:not([aria-hidden=true])')]
        .filter(el => el.checkVisibility({ visibilityProperty: true }) && !el.closest('[inert], [aria-hidden=true]'))
        .map(rect).filter(r => r.x < -1 || r.x + r.width > w + 1),
      inbox: box && { ...box, full, loaded: rows.length, first: rect(first), rowPitch: rect(rows[1]).y - rect(first).y,
        avatar: rect(first.querySelector('.MuiAvatar-root')), row: styles(first), lines: [...first.querySelectorAll('.MuiListItemText-root .MuiTypography-root')].map(styles) },
      thread: el && { ...rect(el), top: el.scrollTop, horizontalOverflow: el.scrollWidth - el.clientWidth },
      inspector: inspector && { ...rect(inspector), role: inspector.getAttribute('role') },
      scrim: document.querySelector('.contact-inspector-scrim')?.style.backgroundColor || null,
      nav: nav && { ...rect(nav), links: [...nav.querySelectorAll('a')].map(a => ({ text: a.textContent.trim(), href: a.getAttribute('href'), current: a.getAttribute('aria-current'), ...rect(a), ...styles(a) })) },
    };
  }, width, height);
};
const check = async (name, test) => {
  try { report.checks[name] = await test(); }
  catch (error) { report.failures.push({ name, reason: error.message }); }
};
const checkpoint = () => [fixture.requests.length, fixture.socket.length];
const delta = ([rest, socket]) => [fixture.requests.length - rest, fixture.socket.length - socket];
const navigationLinks = ['/','/connections','/tickets','/contacts','/quickAnswers'];
const openMenu = async () => {
  await see(menu);
  await focus(menu);
  await press('Enter');
  await see(drawer);
  await focused(`${drawer} button`);
};
const checkLinks = async (paths, active) => {
  const links = await page(s => [...document.querySelectorAll(`${s} a`)].map(el => ({ path: el.getAttribute('href'), label: el.textContent.trim(), current: el.getAttribute('aria-current'), height: el.getBoundingClientRect().height })), drawer);
  assert.deepEqual(links.map(l => l.path), paths);
  assert(links.every(l => l.label && l.height >= 44));
  assert.deepEqual(links.filter(l => l.current === 'page').map(l => l.path), [active]);
  return links;
};

try {
  await mkdir(output, { recursive: true });
  await size(1366, 768);
  await navigate('/tickets');
  await login('operator');
  await see('[data-ticket-id="237"]');
  await click(row);
  await path('/tickets/101');
  await currentRoom('101');
  await see(`${composer}:enabled`);
  await click('#messagesList [aria-label="Message options"]', null, true);
  await until(() => page(() => {
    const reply = [...document.querySelectorAll('[role=menuitem]')].find(el => el.textContent.trim() === 'Reply');
    return reply?.checkVisibility() && !reply.closest('.MuiPopover-paper').getAnimations().length;
  }), 'Reply menu settled');
  await click('[role=menuitem]', 'Reply');
  await see('[aria-label="Cancel reply"]');
  await type(composer, 'Synthetic layout draft');
  await until(() => page(() => !document.querySelector('.Toastify__toast--success')), 'login notice cleared');
  await delay(650);
  const quiet = checkpoint();
  await page(s => {
    window.refinementNodes = { row: document.querySelector('[data-ticket-id="101"]'), draft: document.querySelector(s), thread: document.getElementById('messagesList') };
    window.refinementNodes.thread.scrollTop = window.refinementNodes.thread.scrollHeight;
  }, composer);
  for (const dark of [false, true]) {
    await theme(dark);
    await capture(`laptop-${dark ? 'dark' : 'light'}`, 1366, 768);
  }
  await theme(false);
  await size(1920, 1080);
  await capture('desktop-workspace', 1920, 1080);
  await size(1440);
  const top = await page(() => window.refinementNodes.thread.scrollTop);
  await openInspector();
  await press('Tab', 8);
  assert(await page(s => !!document.activeElement.closest('[aria-label="Conversation"]') && !document.activeElement.closest(s), panel), 'Inline inspector allows thread focus');
  await size(1439);
  await focused(close);
  await size(1440);
  await focused(close);
  await focus(close);
  await dismiss();
  const after = await page((s, expectedTop) => {
    const { row, draft, thread } = window.refinementNodes;
    return { row: row === document.querySelector('[data-ticket-id="101"]'), draft: draft === document.querySelector(s) && draft.value === 'Synthetic layout draft',
      thread: thread === document.getElementById('messagesList'), quote: document.querySelector('[aria-label="Cancel reply"], [aria-label="showRecorder"]')?.parentElement.textContent,
      ticket: row.getAttribute('aria-current') === 'true', scroll: [expectedTop, thread.scrollTop] };
  }, composer, top);
  await check('mounted ticket state', async () => {
    assert(after.row && after.draft && after.thread && after.ticket && after.scroll[0] === after.scroll[1], JSON.stringify(after));
    assert(after.quote?.includes('Great, I will be available then. [20]'), `Unexpected quote: ${after.quote}`);
    return after;
  });
  await size(768);
  for (const dark of [false, true]) {
    await theme(dark);
    await openInspector();
    await capture(`tablet-inspector-${dark ? 'dark' : 'light'}`, 768, 900);
    if (!dark) await check('modal name, scrim, blocked background and keyboard containment', async () => {
      const semantics = await page(() => {
        const dialog = document.getElementById('contact-inspector');
        const scrim = document.querySelector('.contact-inspector-scrim');
        const row = document.querySelector('[data-ticket-id="102"]');
        const r = row.getBoundingClientRect();
        const point = [r.x + r.width / 2, r.y + r.height / 2];
        return { role: dialog.role, modal: dialog.getAttribute('aria-modal'), name: document.getElementById(dialog.getAttribute('aria-labelledby')).textContent,
          backdrop: scrim && getComputedStyle(scrim).backgroundColor, blur: scrim && getComputedStyle(scrim).backdropFilter,
          hitBlocked: !row.contains(document.elementFromPoint(...point)), point };
      });
      assert.equal(semantics.role, 'dialog');
      assert.equal(semantics.modal, 'true');
      assert.equal(semantics.name, 'Contact details');
      assert.equal(semantics.blur, 'none');
      assert(semantics.hitBlocked && semantics.backdrop !== 'rgba(0, 0, 0, 0)');
      await clickAt(...semantics.point);
      await path('/tickets/101');
      await see(panel);
      await focus('[data-ticket-id="102"]');
      await until(() => page(s => !!document.activeElement.closest(s), panel), 'programmatic focus cannot reach inbox');
      await focus(close);
      for (const modifiers of [8, 0]) for (let n = 0; n < 7; n++) {
        await press('Tab', modifiers);
        assert(await page(s => !!document.activeElement.closest(s), panel));
        if (await page(s => document.activeElement.matches(s), panel)) await outline(panel);
      }
      return semantics;
    });
    await focus(close);
    await dismiss();
  }
  await theme(false);
  await size(390, 844);
  await capture('phone-thread', 390, 844);
  await openInspector();
  await capture('phone-inspector', 390, 844);
  await click(close);
  await hidden(panel);
  await check('phone inspector Close restores opener', async () => { await focused(trigger); return true; });
  await check('phone composer accessible name', async () => {
    const { nodes } = await cdp('Accessibility.getFullAXTree');
    const button = nodes.find(n => n.role?.value === 'button' && n.name?.value === 'Message actions');
    assert(button?.properties?.some(p => p.name === 'hasPopup' && p.value.value === 'menu'));
    return button.name.value;
  });
  await delay(600);
  await check('settled layout-only traffic', async () => { assert.deepEqual(delta(quiet), [0, 0]); return { rest: 0, socket: 0 }; });
  await check('eight fully visible laptop tickets in both themes', async () => {
    const inboxes = ['laptop-light', 'laptop-dark'].map(key => report.screenshots[key].inbox);
    assert(inboxes.every(i => i.full >= 8 && i.loaded === 40 && i.first.height >= 56 && i.first.height <= 64), inboxes.map(i => `${i.full} full at ${i.height}px, row ${i.first.height}px`).join('; '));
    return inboxes.map(i => i.full);
  });
  if (!before) {
    await check('staged attachment survives inspector and breakpoint changes', async () => {
      const start = checkpoint();
      const filename = 'fixture-attachment.txt';
      await page(name => {
        const input = document.querySelector('input[type=file]');
        const files = new DataTransfer();
        files.items.add(new File(['synthetic'], name, { type: 'text/plain' }));
        input.files = files.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }, filename);
      const cancel = '[aria-label="cancel-upload"], [aria-label="Cancel attachment"]';
      await see(cancel);
      await openInspector();
      await size(1440);
      await focused(close);
      await size(1439);
      await focused(close);
      await dismiss();
      await size(390, 844);
      await see(cancel);
      assert(await page((s, name) => document.querySelector(s).parentElement.textContent.includes(name), cancel, filename));
      await click(cancel);
      await see(`${composer}:enabled`);
      assert.equal(await page(s => document.querySelector(s).value, composer), 'Synthetic layout draft');
      await delay(550);
      assert.deepEqual(delta(start), [0, 0]);
      return filename;
    });
    await check('nested Edit Escape, breakpoint focus and contact requests', async () => {
      const editInput = '[role=dialog] input[name=name]';
      const start = checkpoint();
      const transitions = [[1439, 1439], [1440, 1440], [1439, 1440], [1440, 1439]];
      for (const [from, to] of transitions) {
        await size(from);
        await openInspector();
        const editStart = checkpoint();
        const editButton = `${panel} button:not([aria-label])`;
        await focus(editButton);
        await press('Enter');
        await focused(editInput);
        await until(() => delta(editStart)[0] === 1, 'Edit contact fetch');
        await size(to);
        await focused(editInput);
        await press('Escape');
        await hidden(editInput);
        await see(panel);
        await until(() => page(s => !!document.activeElement.closest(s), panel), 'focus returns to inspector');
        await until(() => page(s => !document.querySelector(s), editInput), 'Edit dialog unmounted');
        await until(() => page((s, role) => document.querySelector(s)?.getAttribute('role') === role, panel, to < 1440 ? 'dialog' : null), `inspector presentation at ${to}px`);
        if (from === to) await outline(editButton);
        else await outline(close);
        await until(() => delta(editStart)[0] === 2, 'Edit contact close fetch');
        await focus(close);
        await dismiss();
      }
      await delay(550);
      const requests = fixture.requests.slice(start[0]).map(({ method, path }) => `${method} ${path}`);
      assert.deepEqual(requests, Array(2 * transitions.length).fill('GET /contacts/51'));
      assert.equal(delta(start)[1], 0);
      return { transitions, requests, socket: 0 };
    });
    if (await seen('[role=dialog] input[name=name]')) {
      await press('Escape');
      await hidden('[role=dialog] input[name=name]');
    }
    if (await seen(panel)) { await focus(close); await dismiss(); }
    await size(390, 844);
  }
  await focus('[aria-label="Back to inbox"]');
  await press('Enter');
  await path('/tickets');
  await outline(row);
  await until(() => fixture.rooms().every(rooms => !rooms.includes('101')), 'phone Back leaves thread');
  for (const [width, height] of [[390, 844], [320, 760]]) {
    await size(width, height);
    if (before) { await capture(`phone-${width}-inbox`, width, height); continue; }
    await check(`labeled operator navigation at ${width}px`, async () => {
      await delay(600);
      const navQuiet = checkpoint();
      await openMenu();
      const links = await checkLinks(navigationLinks, '/tickets');
      await capture(`phone-${width}-navigation`, width, height);
      await press('Tab', 8);
      await outline(drawer);
      await press('Tab');
      await focused(`${drawer} button`);
      await press('Tab');
      await focused(`${drawer} a[href="/"]`);
      await press('Escape');
      await hidden(drawer);
      await outline(menu);
      await openMenu();
      await click(`${drawer} button`);
      await hidden(drawer);
      await focused(menu);
      await delay(550);
      assert.deepEqual(delta(navQuiet), [0, 0]);
      return links;
    });
  }
  report.navigationBaseline = before ? 'Unavailable equivalent drawer state: Phase 1 has no expandable drawer. These phone captures show the closed inbox.' : undefined;
  if (!before) {
    await check('compact breakpoint, current destination and route focus', async () => {
      await size(767);
      await openMenu();
      await size(768);
      await hidden(drawer);
      await hidden(menu);
      const activeRail = 'nav a[href="/tickets"][aria-current="page"]';
      await see(activeRail);
      await outline(activeRail);
      await size(767);
      await outline(menu);
      await size(768);
      const themeControl = 'header [role=switch]';
      await focus(themeControl);
      await size(767);
      await focused(themeControl);
      await size(390, 844);
      await openMenu();
      await click(`${drawer} a[href="/contacts"]`);
      await path('/contacts');
      await hidden(drawer);
      await focused(menu);
      await openMenu();
      await checkLinks(navigationLinks, '/contacts');
      await click(`${drawer} a[href="/tickets"]`);
      await path('/tickets');
      await hidden(drawer);
      await navigate('/tickets/101');
      await see(`${composer}:enabled`);
      await openMenu();
      await checkLinks(navigationLinks, '/tickets');
      await press('Escape');
      await hidden(drawer);
      await outline(menu);
      return { compact: 767, rail: 768, deepLink: '/tickets/101' };
    });
    await check('native 200% browser zoom', async () => {
      const readZoom = evaluate => evaluate(() => ({ dpr: devicePixelRatio, width: innerWidth, documentWidth: document.documentElement.scrollWidth, visualScale: visualViewport.scale }));
      await size(1366, 768);
      const initial = await readZoom(page);
      const zoomFixture = createFixture();
      const zoomBrowser = await openBrowser(resolve(build), zoomFixture, { autoCloseHours: 0, browserZoom: 2 });
      try {
        await zoomBrowser.viewport(1366, 768);
        await zoomBrowser.navigate('/tickets');
        await until(() => zoomBrowser.evaluate(() => !!document.querySelector('input[name=email]')), 'zoomed fixture login');
        const zoomed = await readZoom(zoomBrowser.evaluate);
        assert.equal(zoomed.dpr, initial.dpr * 2);
        assert.equal(zoomed.width, initial.width / 2);
        assert.equal(zoomed.visualScale, 1);
        assert.equal(zoomed.documentWidth, zoomed.width);
        for (const [name, value] of [['email', 'operator@fixture.invalid'], ['password', 'fixture-only-password']]) {
          await zoomBrowser.evaluate(n => document.querySelector(`input[name=${n}]`).focus(), name);
          await zoomBrowser.cdp('Input.insertText', { text: value });
        }
        await zoomBrowser.evaluate(() => document.querySelector('button[type=submit]').click());
        await until(() => zoomBrowser.evaluate(s => document.querySelector(s)?.checkVisibility(), menu), 'zoomed workspace menu');
        await zoomBrowser.evaluate(s => document.querySelector(s).click(), menu);
        await until(() => zoomBrowser.evaluate(s => document.querySelector(s)?.checkVisibility(), drawer), 'zoomed navigation drawer');
        const workspace = await readZoom(zoomBrowser.evaluate);
        assert.deepEqual(workspace, zoomed);
        assert.deepEqual(zoomFixture.unexpected, []);
        assert.deepEqual(zoomBrowser.fault, []);
        checkRedaction(zoomFixture);
        return { initial, zoomed, workspace };
      } finally {
        await zoomBrowser.close();
      }
    });
    await check('admin navigation labels at 320px', async () => {
      await click('header [aria-label="Account"]');
      await click('[role=menuitem]', 'Logout');
      await path('/login');
      await size(320, 760);
      await login('admin');
      await openMenu();
      return checkLinks([...navigationLinks, '/users', '/queues', '/settings'], '/tickets');
    });
    await check('no horizontal overflow in captured controls', async () => {
      for (const [name, shot] of Object.entries(report.screenshots)) {
        assert.equal(shot.documentWidth, shot.width, name);
        assert.deepEqual(shot.visibleControlsOutsideViewport, [], name);
        assert(!shot.thread?.horizontalOverflow, name);
      }
      return Object.keys(report.screenshots).length;
    });
  }
} catch (error) {
  report.failures.push({ name: 'journey', reason: error.message });
} finally {
  checkRedaction(fixture);
  report.unexpected = fixture.unexpected;
  report.interceptionErrors = browser.fault;
  report.browserErrors = Object.fromEntries(browser.errors);
  await browser.close();
  await writeFile(join(output, 'measurements.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`${Object.keys(report.screenshots).length} captures; ${Object.keys(report.checks).length} checks passed; ${report.failures.length} failed`);
  for (const { name, reason } of report.failures) console.error(`${name}: ${reason}`);
  if (report.failures.length || fixture.unexpected.length || browser.fault.length || [...browser.errors.keys()].some(k => k.startsWith('uncaught:'))) process.exitCode = 1;
}
