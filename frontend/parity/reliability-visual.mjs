import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture } from './fixture.mjs';

const [build, output] = process.argv.slice(2);
assert(build && output, 'Usage: node frontend/parity/reliability-visual.mjs <build> <output>');
await mkdir(output, { recursive: true });

const fixture = createFixture();
const report = { cases: [], harnessErrors: [] };
const sign = 'button[aria-label="Sign"][aria-pressed]';
const theme = '#root header [role=switch]';
const editor = 'section[aria-label="Conversation"] textarea:not([aria-hidden=true])';
const trigger = '#composer-actions-trigger';
const menu = '#composer-actions';
const check = (result, name, passed) => result.assertions.push({ name, passed: Boolean(passed) });
const test = async (name, run) => {
  const result = { name, observations: {}, assertions: [], screenshots: [] };
  report.cases.push(result);
  try { await run(result, result.observations); }
  catch (error) { report.harnessErrors.push({ case: name, message: error.message }); }
};

function installProbe(sign, menu, trigger) {
  const rgba = css => {
    const [r, g, b, a = 1] = css.match(/[\d.]+/g).map(Number);
    return [r / 255, g / 255, b / 255, a];
  };
  const over = (front, back) => {
    const alpha = front[3] + back[3] * (1 - front[3]);
    return alpha ? [...front.slice(0, 3).map((v, i) => (v * front[3] + back[i] * back[3] * (1 - front[3])) / alpha), alpha] : [0, 0, 0, 0];
  };
  const lum = rgb => rgb.slice(0, 3).reduce((sum, c, i) => sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), 0);
  const box = el => el.getBoundingClientRect().toJSON();
  const scheme = () => getComputedStyle(document.documentElement).colorScheme;
  const active = el => el.getAnimations().filter(a => a.pending || a.playState === 'running').map(a => a.transitionProperty ?? a.animationName ?? 'animation');
  const focus = () => {
    const el = document.activeElement;
    const style = getComputedStyle(el);
    return { id: el.id, inMenu: !!el.closest(menu), label: el.closest(menu) ? el.textContent.trim() : null,
      visible: el.matches(':focus-visible, .Mui-focusVisible'), outline: style.outlineStyle, outlineWidth: parseFloat(style.outlineWidth) };
  };
  const color = (el, boundary, base) => {
    const foreground = getComputedStyle(el).color;
    let fg = rgba(foreground), bg = [0, 0, 0, 0];
    const layers = [];
    for (let node = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      const fill = rgba(style.backgroundColor);
      const opacity = Number(style.opacity);
      fg = over(fg, fill);
      bg = over(bg, fill);
      fg[3] *= opacity;
      bg[3] *= opacity;
      if (fill[3] || opacity !== 1) layers.push({ background: style.backgroundColor, opacity });
      if (node === boundary || (fg[3] === 1 && bg[3] === 1)) break;
    }
    fg = over(fg, base);
    bg = over(bg, base);
    const values = [lum(fg), lum(bg)];
    return { foreground, background: getComputedStyle(el).backgroundColor, layers, effectiveForeground: fg, effectiveBackground: bg,
      ratio: (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05) };
  };
  const canvas = () => scheme() === 'dark' ? [0, 0, 0, 1] : [1, 1, 1, 1];
  const signFrame = () => {
    const el = document.querySelector(sign);
    return { theme: scheme(), pressed: el.getAttribute('aria-pressed'), time: performance.now(), animations: active(el), ...color(el, null, canvas()) };
  };
  const menuFrame = () => {
    const list = document.querySelector(menu);
    if (!list || document.querySelector(trigger)?.getAttribute('aria-expanded') !== 'true') return null;
    const paper = list.closest('.MuiPopover-paper');
    const modal = paper.closest('[role=presentation].MuiPopover-root') ?? paper.closest('.MuiPopover-root');
    const style = getComputedStyle(paper);
    const paperRect = box(paper);
    const rows = [...list.querySelectorAll('[role=menuitem], [role=menuitemcheckbox]')].map(row => {
      const labelRects = [...row.childNodes].filter(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim()).flatMap(node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return [...range.getClientRects()].map(rect => rect.toJSON());
      });
      const bounds = box(row);
      const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
      const below = document.elementsFromPoint(x, y).find(el => !modal?.contains(el));
      const base = below ? color(below, null, canvas()).effectiveBackground : canvas();
      return { label: row.textContent.trim(), role: row.getAttribute('role'), checked: row.getAttribute('aria-checked'),
        disabled: row.matches(':disabled, [aria-disabled=true]'), bounds, labelRects, hit: row.contains(document.elementFromPoint(x, y)), ...color(row, paper, base) };
    });
    return { theme: scheme(), time: performance.now(), opacity: Number(style.opacity), background: style.backgroundColor,
      backgroundAlpha: rgba(style.backgroundColor)[3], backdropFilter: style.backdropFilter, paper: paperRect,
      width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth,
      animations: active(paper), focus: focus(), rows };
  };
  let trace;
  const record = (sample, ready) => {
    const run = trace = { frames: [], settled: false };
    let stable = 0;
    const frame = () => {
      if (trace !== run) return;
      const value = sample();
      if (value && ready(value)) {
        run.frames.push(value);
        stable = value.animations.length ? 0 : stable + 1;
      }
      run.settled = stable >= 3;
      if (!run.settled) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  window.visualParity = { signFrame, menuFrame, focus, scheme, get trace() { return trace; },
    watchTheme: next => record(signFrame, f => f.theme === next), watchMenu: () => record(menuFrame, () => true) };
}

const inside = (inner, outer) => inner.left >= outer.left - 1 && inner.top >= outer.top - 1 && inner.right <= outer.right + 1 && inner.bottom <= outer.bottom + 1;
function checkMenu(result, stage, frames, { theme, width, height, disabled, checked }) {
  check(result, `${stage}: visible within viewport without horizontal overflow`, frames.length && frames.every(f =>
    f.width === width && f.height === height && f.scrollWidth <= width && f.paper.width > 0 && f.paper.height > 0 &&
    inside(f.paper, { left: 0, top: 0, right: width, bottom: height })));
  check(result, `${stage}: opaque surface in ${theme}`, frames.length && frames.every(f =>
    f.theme === theme && f.opacity === 1 && f.backgroundAlpha === 1 && f.backdropFilter === 'none'));
  check(result, `${stage}: all four labels fit their rows and remain readable`, frames.length && frames.every(f =>
    f.rows.length === 4 && f.rows.every(r => r.labelRects.length && r.labelRects.every(b => inside(b, r.bounds) && inside(b, f.paper)))));
  check(result, `${stage}: enabled actions have at least 4.5:1 effective contrast and can be hit`, frames.length && frames.every(f =>
    f.rows.filter(r => !r.disabled).every(r => r.ratio >= 4.5 && r.hit)));
  check(result, `${stage}: only Sign remains enabled on a closed ticket`, frames.length && frames.every(f => {
    const expected = [['Emoji', 'menuitem', disabled, null], ['Attach files', 'menuitem', disabled, null],
      ['Quick replies', 'menuitem', disabled, null], [`Sign ${checked ? 'ON' : 'OFF'}`, 'menuitemcheckbox', false, String(checked)]];
    return JSON.stringify(f.rows.map(r => [r.label, r.role, r.disabled, r.checked])) === JSON.stringify(expected);
  }));
}

let browser;
try {
  browser = await openBrowser(resolve(build), fixture, { autoCloseHours: 0, fixedNow: '2025-01-15T13:00:00.000Z', motion: 'no-preference' });
  const { cdp, evaluate: page, navigate, viewport } = browser;
  report.browser = (await cdp('Browser.getVersion')).product;
  const visible = s => page(s => document.querySelector(s)?.checkVisibility({ visibilityProperty: true }), s);
  const see = s => until(() => visible(s), s);
  const click = s => page(s => document.querySelector(s).click(), s);
  const focus = s => page(s => document.querySelector(s).focus({ preventScroll: true }), s);
  const key = async (key, windowsVirtualKeyCode) => {
    const event = { key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode };
    await cdp('Input.dispatchKeyEvent', key === ' ' ? { type: 'keyDown', text: ' ', ...event } : { type: 'rawKeyDown', ...event });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  };
  const size = async (w, h) => {
    await viewport(w, h);
    await until(() => page((w, h) => innerWidth === w && innerHeight === h, w, h), `${w}×${h} viewport`);
  };
  const capture = async (result, name, w, h) => {
    const file = `${name}.png`;
    await browser.screenshot(join(output, file), w, h);
    result.screenshots.push(file);
  };
  const chooseTicket = async (id, disabled) => {
    await page(id => { history.pushState(null, '', `/tickets/${id}`); dispatchEvent(new PopStateEvent('popstate')); }, id);
    await see(`[aria-controls="contact-inspector"][aria-label$="#${id}"]`);
    await until(() => fixture.rooms().some(rooms => rooms.includes(String(id))) && fixture.requests.some(r => r.path === `/messages/${id}`), `ticket ${id} loaded`);
    await see(`${editor}:${disabled ? 'disabled' : 'enabled'}`);
  };
  const setTheme = async next => {
    if (await page(() => visualParity.scheme()) !== next) await click(theme);
    await until(() => page(next => visualParity.scheme() === next, next), `${next} theme`);
  };
  const trace = settled => page(settled => {
    const run = visualParity.trace;
    return (settled ? run.settled : run.frames.length) ? run.frames : false;
  }, settled);

  await size(1366, 768);
  await navigate('/login');
  for (const [field, text] of [['email', 'operator@fixture.invalid'], ['password', 'fixture-only-password']]) {
    const selector = `input[name=${field}]`;
    await see(selector);
    await focus(selector);
    await cdp('Input.insertText', { text });
  }
  await click('button[type=submit]');
  await until(() => fixture.rooms().some(rooms => rooms.includes('open') && rooms.includes('pending')), 'inbox rooms');
  await chooseTicket(101, false);
  await see(sign);
  await page(installProbe, sign, menu, trigger);

  for (const pressed of [true, false]) {
    for (const [from, to] of [['light', 'dark'], ['dark', 'light']]) {
      await test(`sign-${pressed ? 'on' : 'off'}-${from}-to-${to}`, async (result, observed) => {
        await setTheme(from);
        if ((await page(() => visualParity.signFrame())).pressed !== String(pressed)) await click(sign);
        await until(() => page(pressed => {
          const f = visualParity.signFrame();
          return f.pressed === String(pressed) && !f.animations.length;
        }, pressed), 'Sign state settled');
        observed.before = await page(selector => {
          const frame = visualParity.signFrame();
          visualParity.watchTheme(frame.theme === 'light' ? 'dark' : 'light');
          document.querySelector(selector).click();
          return frame;
        }, theme);
        observed.opening = (await until(() => trace(false), 'first switched Sign frame'))[0];
        await capture(result, `${result.name}-opening`, 1366, 768);
        observed.frames = await until(() => trace(true), 'Sign theme frames settled');
        observed.settled = observed.frames.at(-1);
        check(result, 'Sign state is preserved through the theme change', observed.before.theme === from &&
          [observed.before, ...observed.frames].every(f => f.pressed === String(pressed)) && observed.settled.theme === to);
        check(result, 'Sign contrast is at least 4.5:1 before, during, and after the switch',
          [observed.before, ...observed.frames].every(f => f.ratio >= 4.5));
        check(result, 'Sign does not animate foreground or background across themes', !observed.frames.some(f =>
          f.animations.some(property => property === 'color' || property.startsWith('background'))));
        await capture(result, `${result.name}-settled`, 1366, 768);
      });
    }
  }

  for (const disabled of [false, true]) {
    if (disabled) await chooseTicket(104, true);
    for (const [width, height] of [[320, 720], [390, 844]]) {
      for (const scheme of ['light', 'dark']) {
        await test(`menu-${width}-${scheme}-${disabled ? 'closed' : 'open'}-ticket`, async (result, observed) => {
          await size(width, height);
          await setTheme(scheme);
          await see(trigger);
          await focus(trigger);
          await page(() => visualParity.watchMenu());
          await key(' ', 32);
          if (!await page(s => document.querySelector(s)?.getAttribute('aria-expanded') === 'true', trigger)) {
            check(result, 'Space opens the actions menu from its trigger', false);
            return;
          }
          check(result, 'Space opens the actions menu from its trigger', true);
          observed.opening = (await until(() => trace(false), 'first open menu frame'))[0];
          await capture(result, `${result.name}-opening`, width, height);
          observed.frames = await until(() => trace(true), 'composer menu settled');
          observed.settled = observed.frames.at(-1);
          const expected = { theme: scheme, width, height, disabled, checked: false };
          checkMenu(result, 'opening', observed.frames.slice(0, -1), expected);
          checkMenu(result, 'settled', [observed.settled], expected);
          check(result, 'Opening never fades or scales the action surface', observed.frames.every(f =>
            !f.animations.some(p => p === 'opacity' || p === 'transform' || p === 'scale')));
          observed.initialFocus = observed.settled.focus;
          check(result, 'Keyboard opening focuses the first enabled action', observed.initialFocus.inMenu &&
            observed.initialFocus.label === (disabled ? 'Sign OFF' : 'Emoji'));
          await key('ArrowDown', 40);
          observed.keyboard = await page(() => visualParity.menuFrame());
          const focused = disabled ? 'Sign OFF' : 'Attach files';
          check(result, 'ArrowDown moves focus without landing on disabled actions', observed.keyboard.focus.inMenu && observed.keyboard.focus.label === focused);
          check(result, 'Focused action has a visible focus indicator and at least 4.5:1 text contrast', observed.keyboard.focus.visible &&
            observed.keyboard.focus.outline !== 'none' && observed.keyboard.focus.outlineWidth > 0 &&
            observed.keyboard.rows.some(r => r.label === focused && r.ratio >= 4.5));
          await capture(result, `${result.name}-settled`, width, height);
          await key('Escape', 27);
          observed.closed = await until(async () => !await visible(menu), 'menu exits after Escape').catch(() => false);
          observed.restoredFocus = await page(() => visualParity.focus());
          check(result, 'Escape closes the menu and restores visible keyboard focus to the trigger', observed.closed &&
            observed.restoredFocus.id === trigger.slice(1) && observed.restoredFocus.visible);
          if (!observed.closed) await click(trigger);
        });
      }
    }
  }
  checkRedaction(fixture);
  report.network = { unexpected: fixture.unexpected, blockedPage: [...browser.blockedPage], faults: browser.fault };
  assert.deepEqual(report.network, { unexpected: [], blockedPage: [], faults: [] }, 'Loopback fixture and browser transport');
} catch (error) {
  report.harnessErrors.push({ case: 'setup/network', message: error.message });
} finally {
  try { await browser?.close(); }
  catch (error) { report.harnessErrors.push({ case: 'cleanup', message: error.message }); }
}
report.rest = fixture.requests;
report.socket = fixture.socket;

const failed = report.cases.flatMap(c => c.assertions.filter(a => !a.passed).map(a => `${c.name}: ${a.name}`));
report.status = report.harnessErrors.length ? 'harness-failure' : failed.length ? 'assertion-failure' : 'pass';
await writeFile(join(output, 'visual.json'), `${JSON.stringify(report, null, 2)}\n`);
if (report.status === 'pass') console.log('pass: Sign theme contrast and phone composer actions');
else console.error(JSON.stringify({ status: report.status, failed, harnessErrors: report.harnessErrors }, null, 2));
process.exitCode = report.harnessErrors.length ? 2 : failed.length ? 1 : 0;
