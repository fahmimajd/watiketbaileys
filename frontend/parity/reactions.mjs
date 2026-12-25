import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture } from './fixture.mjs';

const [build, output] = process.argv.slice(2);
assert(build && output, 'Usage: node frontend/parity/reactions.mjs <build> <output>');
await mkdir(output, { recursive: true });
const fixture = createFixture({ reactions: true });
const browser = await openBrowser(resolve(build), fixture, {
  fixedNow: '2025-01-15T13:00:00.000Z', autoCloseHours: 0, motion: 'no-preference',
});
const { cdp, evaluate: page, navigate, viewport } = browser;
const bubbles = '#messagesList [data-message-bubble]';
const opener = `${bubbles}:last-child button[aria-label="Message options"]`;
const reactions = `${bubbles}:last-child [data-message-reactions]`;
const report = { browser: (await cdp('Browser.getVersion')).product, checked: [], contrastPairs: [] };
const menuItem = (text, click = false) => page((text, click) => {
  const element = Array.from(document.querySelectorAll('[role=menuitem]')).find(el =>
    !el.closest('[aria-hidden=true]') && el.textContent.trim() === text);
  if (element && click) element.click();
  return !!element;
}, text, click);
const choose = label => until(() => menuItem(label, true), label);
const show = label => until(() => page((selector, text) => (document.querySelector(selector)?.textContent ?? '') === text, reactions, label), label || 'no reaction');
const press = async (key, windowsVirtualKeyCode) => {
  const event = { key, code: key, windowsVirtualKeyCode };
  await cdp('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...event, ...(key === 'Enter' && { text: '\r' }) });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
};
const open = async () => {
  await until(() => page(selector => {
    const el = document.querySelector(selector);
    if (!el) return false;
    el.scrollIntoView({ block: 'center' });
    el.focus({ preventScroll: true });
    return true;
  }, opener), 'focus message options');
  await press('Enter', 13);
  await until(() => menuItem('Reply'), 'open message options');
};
const restored = () => until(() => page(selector => document.activeElement.matches(selector), opener), 'restored message options focus');
const room = id => until(() => fixture.rooms().some(rooms => rooms.includes(String(id))), `ticket ${id} room`);

try {
  await viewport(1366, 768);
  await navigate('/login');
  for (const [name, text] of [['email', 'operator@fixture.invalid'], ['password', 'fixture-only-password']]) {
    await until(() => page(name => {
      const el = document.querySelector(`input[name=${name}]`);
      if (!el) return false;
      el.focus();
      return true;
    }, name), name);
    await cdp('Input.insertText', { text });
  }
  await page(() => document.querySelector('button[type=submit]').click());
  await until(() => page(() => location.pathname === '/tickets'), 'signed in');
  await navigate('/tickets/101');
  await room(101);
  await until(() => fixture.requests.some(r => r.method === 'POST' && r.path === '/messages/101/read'), 'initial read receipt');
  const requestStart = fixture.requests.length;
  const initialCount = await page(selector => document.querySelectorAll(selector).length, bubbles);
  await viewport(320, 720);
  await open();
  await press('ArrowDown', 40);
  assert.equal(await page(() => document.activeElement.textContent.trim()), 'Reply');
  await press('ArrowDown', 40);
  assert.equal(await page(() => document.activeElement.textContent.trim()), 'React with 👍');
  await press('Enter', 13);
  await restored();
  await show('👍 1 · You');
  report.checked.push('keyboard add and focus restoration');

  await open();
  await choose('Change reaction to ❤️');
  await show('❤️ 1 · You');
  await open();
  await choose('Remove your reaction');
  await show('');
  fixture.emit('appMessage', { action: 'update', reactionsOnly: true, message: {
    id: '101-19', ticketId: 101, reactionVersion: 2, reactions: [{ emoji: '❤️', count: 1, fromMe: true }],
  } }, ['101']);
  report.checked.push('replace and remove');

  const { promise, resolve: release } = Promise.withResolvers();
  fixture.holdReaction(promise);
  fixture.rejectReaction();
  await open();
  await choose('React with 👍');
  await restored();
  await open();
  await until(() => menuItem('Sending reaction…'), 'pending reaction');
  release();
  await until(() => page(() => document.body.textContent.includes('Could not send the reaction to WhatsApp.')), 'send error');
  await show('');
  await press('Escape', 27);
  await restored();
  report.checked.push('pending and failed send leave the message unchanged');

  const stale = fixture.reactTo(101, [{ emoji: '😂', count: 1, fromMe: false }]);
  await show('😂 1');
  const next = [{ emoji: '🙏', count: 2, fromMe: false }, { emoji: '😮', count: 1, fromMe: true }];
  fixture.reactTo(101, next);
  fixture.emit('appMessage', { action: 'update', reactionsOnly: true, message: stale }, ['101']);
  await show('🙏 2😮 1 · You');
  for (const dark of [false, true]) {
    await page(dark => {
      const toggle = document.querySelector('#root header [role=switch]');
      if (toggle.checked !== dark) toggle.click();
    }, dark);
    await until(() => page(dark => getComputedStyle(document.documentElement).colorScheme === (dark ? 'dark' : 'light'), dark), 'theme');
    await open();
    assert(await menuItem('Remove your reaction'));
    const dimensions = await page(selector => {
      const item = document.querySelector(`${selector} span`);
      const style = getComputedStyle(item);
      const menu = document.querySelector('[role=menu]').getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth - innerWidth, left: menu.left, right: menu.right,
        width: innerWidth, foreground: style.color, background: style.backgroundColor };
    }, reactions);
    assert(dimensions.overflow <= 0 && dimensions.left >= 0 && dimensions.right <= dimensions.width);
    report.contrastPairs.push({ dark, foreground: dimensions.foreground, background: dimensions.background });
    await press('Escape', 27);
    await restored();
  }
  assert.equal(await page(selector => document.querySelectorAll(selector).length, bubbles), initialCount);
  assert.deepEqual(fixture.requests.slice(requestStart).filter(r => r.method !== 'GET').map(r => [r.method, r.path, r.status]), [
    ['PUT', '/messages/101-19/reaction', 200], ['PUT', '/messages/101-19/reaction', 200],
    ['PUT', '/messages/101-19/reaction', 200], ['PUT', '/messages/101-19/reaction', 502],
  ]);
  assert(fixture.socket.filter(e => e.event === 'appMessage').every(e => e.action === 'update' && e.targets.join() === '101'));
  report.checked.push('real-time inbound, stale delivery, 320px light and dark, no additional rows or read calls');

  await navigate('/tickets/101');
  await show('🙏 2😮 1 · You');
  fixture.reactTo(104, [{ emoji: '❤️', count: 1, fromMe: false }], false);
  await navigate('/tickets/104');
  await room(104);
  await show('❤️ 1');
  await open();
  assert.equal(await menuItem('React with 👍'), false);
  fixture.reactTo(104, [{ emoji: '🙏', count: 1, fromMe: false }]);
  await press('Escape', 27);
  await show('🙏 1');
  report.checked.push('reload, readable resolved history and live updates without outbound controls');
  checkRedaction(fixture);
  assert.deepEqual(fixture.unexpected, []);
  assert.deepEqual([...browser.blockedPage], []);
  assert.deepEqual(browser.fault, []);
  console.log(`PASS: ${report.checked.length} reaction checkpoints`);
} finally {
  await writeFile(join(output, 'reactions.json'), JSON.stringify({ ...report, rest: fixture.requests, socket: fixture.socket, errors: [...browser.errors] }, null, 2));
  await browser.close();
}
