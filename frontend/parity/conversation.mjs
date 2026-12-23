import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture } from './fixture.mjs';

const [build, output, mediaDir, mode, option] = process.argv.slice(2);
assert(build && output && mediaDir && ['before', 'after'].includes(mode) &&
  (option === undefined || (mode === 'after' && ['--phase-6c1', '--image-preview'].includes(option))),
  'Usage: node frontend/parity/conversation.mjs <build> <output> <local media> before|after [--phase-6c1|--image-preview]');
const after = mode === 'after';
const imagePreviewOnly = option === '--image-preview';
const media = new Map(await Promise.all(Object.entries({
  'bay.png': 'image/png', 'note.ogg': 'audio/ogg', 'gate.webm': 'video/webm', 'note.txt': 'text/plain',
}).map(async ([name, type]) => [`/conversation-media/${name}`, { type, bytes: await readFile(join(mediaDir, name)) }])));
await mkdir(output, { recursive: true });
const report = { motion: 'no-preference', screenshots: {}, checks: {} };
const thread = 'main section[aria-label="Conversation"]';
const header = `${thread} header`;
const inspector = 'button[aria-controls="contact-inspector"]';
const list = '#messagesList';
const options = '[aria-label="Message options"]';
const composer = `${thread} textarea:not([aria-hidden=true])`;
const latest = 'Confirmed. We will arrive at 14:30.';
const overflow = `button[aria-label="${after ? 'Actions' : 'Ticket options'}"]`;
const dialog = '[role=dialog]';
const menu = '[role=menuitem]';

const luminance = color => {
  const [r, g, b] = color.match(/\d+/g).slice(0, 3).map(channel => {
    const value = Number(channel) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

async function run(role) {
  const fixture = createFixture({ conversation: true, olderLocation: after && role === 'operator' });
  const mediaHits = [];
  fixture.media = (url, res) => {
    const entry = media.get(url.pathname);
    if (!entry) return false;
    mediaHits.push(basename(url.pathname));
    res.writeHead(200, { 'Content-Type': entry.type }).end(entry.bytes);
    return true;
  };
  const browser = await openBrowser(resolve(build), fixture, {
    fixedNow: '2025-01-15T13:00:00.000Z', autoCloseHours: 0, motion: report.motion,
  });
  const { cdp, evaluate: page, viewport, navigate } = browser;
  // Scope text lookup to actual controls or a message body, not portal wrappers.
  const get = (selector, text, action) => {
    const visible = el => el.checkVisibility({ visibilityProperty: true }) && !el.closest('[aria-hidden=true]');
    const el = [...document.querySelectorAll(selector)].find(el => visible(el) && (text === null || el.textContent.trim() === text));
    if (!el) return false;
    if (action === 'focus') el.focus({ preventScroll: true });
    if (action === 'click') el.click();
    if (action === 'center') el.scrollIntoView({ block: 'center', behavior: 'instant' });
    if (action === 'point') {
      const { x, y, width, height } = el.getBoundingClientRect();
      const point = { x: x + width / 2, y: y + height / 2 };
      return el.contains(document.elementFromPoint(point.x, point.y)) && point;
    }
    return true;
  };
  const find = (s, text = null, action = null) => page(get, s, text, action);
  const see = (s, text) => until(() => find(s, text), `${s} ${text ?? ''}`);
  const act = (s, text = null, action = 'click') => until(() => find(s, text, action), `${action} ${s} ${text ?? ''}`);
  const hidden = (s, text) => until(async () => !await find(s, text), `hidden ${s} ${text ?? ''}`);
  const press = async (key, modifiers = 0) => {
    const event = { key, code: key, modifiers, windowsVirtualKeyCode: { Escape: 27, Enter: 13, Tab: 9, ArrowDown: 40 }[key] };
    await cdp('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...event, ...(key === 'Enter' && { text: '\r' }) });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  };
  const focusIs = s => until(() => page(s => document.activeElement.matches(s), s), `focus ${s}`);
  const type = async (s, text) => { await act(s, null, 'focus'); await cdp('Input.insertText', { text }); };
  const matchBody = (part, action) => page((part, action) => {
    const root = document.getElementById('messagesList');
    const button = [...root.querySelectorAll('[aria-label="Message options"]')].find(el => {
      for (let cursor = el.parentElement; cursor !== root && cursor; cursor = cursor.parentElement) {
        if (cursor.querySelectorAll('[aria-label="Message options"]').length > 1) break;
        if (cursor.textContent.includes(part)) return true;
      }
      return false;
    });
    if (!button) return false;
    if (action === 'center' || action === 'focus' || action === 'point') button.scrollIntoView({ block: 'center', behavior: 'instant' });
    if (action === 'focus') button.focus({ preventScroll: true });
    if (action === 'click') button.click();
    if (action === 'disabled') return button.disabled;
    if (action === 'point') {
      const box = button.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width, height: box.height };
    }
    return true;
  }, part, action);
  const message = (part, action) => until(() => matchBody(part, action), `${action || 'find'} ${part}`);
  const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const bottom = () => page(s => { const el = document.querySelector(s); el.scrollTop = el.scrollHeight; }, list);
  const pathIs = id => until(() => page(id => location.pathname === `/tickets${id ? `/${id}` : ''}`, id), `ticket route ${id ?? 'inbox'}`);
  const startTicket = async (id, beforeHeader) => {
    await page(id => history.pushState(null, '', `/tickets/${id}`), id);
    await page(() => dispatchEvent(new PopStateEvent('popstate')));
    await beforeHeader?.();
    await see(`${inspector}[aria-label$="#${id}"]`);
    await until(() => fixture.rooms().some(rooms => rooms.includes(String(id))), `room ${id}`);
    await until(() => fixture.requests.some(r => r.method === 'POST' && r.path === `/messages/${id}/read`), `read ${id}`);
  };
  const theme = async dark => {
    const s = '#root header [role=switch]';
    if (await page(s => document.querySelector(s).checked, s) !== dark) await act(s);
    await until(() => page(d => getComputedStyle(document.documentElement).colorScheme === d, dark ? 'dark' : 'light'), 'theme');
  };
  const mouse = async (s, text = null) => {
    await act(s, text, 'center');
    const point = await act(s, text, 'point');
    for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
  };
  const request = (method, path, from) => until(() => fixture.requests.slice(from).find(r => r.method === method && r.path === path), `${method} ${path}`);
  const checkImagePreview = async () => {
    const opener = `${list} button[aria-label="Open image preview"]`;
    const preview = `${dialog}[aria-label="Image preview"]`;
    const image = `${preview} img`;
    const buttons = `${preview} button`;
    const inspectImage = () => page(selector => {
      const img = document.querySelector(selector);
      if (!img?.naturalWidth || getComputedStyle(img).visibility !== 'visible') return null;
      const { left, right, top, bottom } = img.getBoundingClientRect();
      const stage = img.parentElement.parentElement.getBoundingClientRect();
      const { a, b } = new DOMMatrix(getComputedStyle(img).transform);
      return { rotation: [Math.round(a), Math.round(b)], x: (left + right) / 2, y: (top + bottom) / 2,
        height: bottom - top, stageTop: stage.top,
        fits: left >= stage.left - 1 && right <= stage.right + 1 && top >= stage.top - 1 && bottom <= stage.bottom + 1 };
    }, image);
    await viewport(320, 720);
    await theme(true);
    await until(() => page(() => !document.querySelector('.Toastify__toast')), 'login toast clears before preview keyboard check');
    await mouse(`${list} img[alt=image]`);
    await see(preview);
    const phoneTargetsFit = () => page(selector => [...document.querySelectorAll(selector)].every(control => {
      const { width, height, left, right, top, bottom } = control.getBoundingClientRect();
      return width >= 44 && height >= 44 && left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight;
    }), `${preview} button, ${preview} a[download]`);
    assert(await phoneTargetsFit(), 'phone controls have room for 44px targets');
    const inspect = () => until(inspectImage, 'loaded preview image');
    const original = await inspect();
    assert.deepEqual(original.rotation, [1, 0]);
    assert.equal(await find(buttons, 'Download rotated image'), false, 'no rotated download before turning');
    await press('Tab');
    assert.deepEqual(await page(() => {
      const el = document.activeElement;
      return [el.textContent.trim().slice(0, 80), getComputedStyle(el).outlineStyle];
    }), ['Rotate left', 'solid'], 'first rotation control has visible keyboard focus');
    await press('Enter');
    const turned = await inspect();
    assert.deepEqual(turned.rotation, [0, -1]);
    assert.equal(turned.fits, true, 'rotated image fits a 320px phone');
    await browser.screenshot(join(output, 'image-preview-320-dark.png'), 320, 720);
    await viewport(320, 400);
    assert.equal((await inspect()).fits, true, 'rotated image stays inside a short preview stage');
    assert(await phoneTargetsFit(), 'rotated preview actions fit on a short phone');
    await viewport(320, 720);
    for (const rotation of [[-1, 0], [0, 1], [1, 0], [0, -1]]) {
      await mouse(buttons, 'Rotate left');
      assert.deepEqual((await inspect()).rotation, rotation);
    }
    await mouse(buttons, 'Rotate right');
    assert.deepEqual((await inspect()).rotation, [1, 0]);
    assert.equal(await find(buttons, 'Download rotated image'), false, 'returning to zero hides rotated download');
    await mouse(buttons, 'Rotate right');
    await viewport(320, 400);
    const fitted = await inspect();
    assert.deepEqual(fitted.rotation, [0, 1]);
    assert.equal(fitted.fits, true);
    await mouse(buttons, 'Zoom in');
    const zoomed = await inspect();
    assert(zoomed.height > fitted.height, 'zoom enlarges the rotated image');
    assert(Math.abs(zoomed.y - fitted.y) <= 2, 'zoom keeps the same center');
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: zoomed.x, y: zoomed.y, button: 'left', buttons: 1, clickCount: 1 });
    await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: zoomed.x, y: zoomed.y + 32, button: 'left', buttons: 1 });
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: zoomed.x, y: zoomed.y + 32, button: 'left', clickCount: 1 });
    const panned = await inspect();
    assert(panned.y > zoomed.y, 'drag pans the rotated, zoomed image');
    await act(buttons, 'Zoom out', 'focus');
    for (let i = 0; i < 3; i++) await press('Tab', 8);
    assert(await page(selector => document.activeElement.contains(document.querySelector(selector)) &&
      document.activeElement.tabIndex === 0, image), 'zoomed stage is in the tab order');
    await press('ArrowDown');
    await until(async () => (await inspect()).y < panned.y, 'keyboard pans the zoomed image');
    await mouse(buttons, 'Zoom out');
    assert.equal((await inspect()).fits, true);
    await mouse(buttons, 'Zoom in');
    const downloadImage = async (selector, label, capture) => {
      const folder = await mkdtemp(resolve(output, `${capture}-`));
      await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: folder });
      await mouse(selector, label);
      return until(async () => {
        const file = (await readdir(folder)).find(name => !name.endsWith('.crdownload') && !name.startsWith('.'));
        if (!file) return false;
        const bytes = await readFile(join(folder, file)).catch(error => {
          if (error.code === 'ENOENT') return null;
          throw error;
        });
        return bytes?.subarray(-12).toString('hex') === '0000000049454e44ae426082' && bytes;
      }, `${label}: ${capture}`);
    };
    const source = media.get('/conversation-media/bay.png').bytes;
    for (const angle of [90, 180, 270]) {
      if (angle !== 90) await mouse(buttons, 'Rotate right');
      const rotated = await downloadImage(buttons, 'Download rotated image', `rotation-${angle}`);
      const actual = await page(async (source, rotated, angle) => {
        const pixels = async data => {
          const img = new Image();
          img.src = `data:image/png;base64,${data}`;
          await img.decode();
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, canvas.width, canvas.height);
        };
        const a = await pixels(source);
        const b = await pixels(rotated);
        const match = b.data.every((value, i) => {
          const x = Math.floor(i / 4) % b.width;
          const y = Math.floor(i / 4 / b.width);
          const [sx, sy] = angle === 90 ? [y, a.height - 1 - x] :
            angle === 180 ? [a.width - 1 - x, a.height - 1 - y] : [a.width - 1 - y, x];
          return value === a.data[(sy * a.width + sx) * 4 + i % 4];
        });
        return [b.width, b.height, match];
      }, source.toString('base64'), rotated.toString('base64'), angle);
      assert.deepEqual(actual, angle === 180 ? [320, 180, true] : [180, 320, true], `${angle}° download retains the full rotated image`);
    }
    assert.deepEqual(await downloadImage(`${preview} a[download]`, 'Download original', 'original'), source);
    await press('Escape');
    await hidden(preview);
    await focusIs(opener);
    await viewport(1366, 768);
    await theme(false);
    await act(opener, null, 'focus');
    await press('Enter');
    await see(preview);
    const reopened = await inspect();
    assert.deepEqual(reopened.rotation, [1, 0], 'reopening resets orientation');
    await see(buttons, 'Zoom in');
    assert.equal(await find(buttons, 'Download rotated image'), false, 'reopening restores the original download state');
    await browser.screenshot(join(output, 'image-preview-1366-light.png'), 1366, 768);
    await mouse(buttons, 'Rotate right');
    assert.equal((await inspect()).fits, true, 'rotated image fits a desktop preview');
    await browser.screenshot(join(output, 'image-preview-1366-light-rotated.png'), 1366, 768);
    for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x: reopened.x, y: reopened.stageTop + 8, button: 'left', clickCount: 1 });
    await hidden(preview);
    await focusIs(opener);
    await press('Enter');
    await see(preview);
    for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x: 2, y: 2, button: 'left', clickCount: 1 });
    await hidden(preview);
    await focusIs(opener);
    await press('Enter');
    await mouse(buttons, 'Close');
    await hidden(preview);
    report.checks.imagePreview = true;
  };
  const capture = async (name, width, height, anchor) => {
    await until(() => page(() => !document.querySelector('.Toastify__toast')), 'transient toasts clear before capture');
    if (anchor) await message(anchor, 'center');
    await paint();
    const data = await page((thread, header, list, options) => {
      const rect = el => el?.getBoundingClientRect();
      const panel = document.querySelector(thread);
      const head = document.querySelector(header);
      const scroller = document.querySelector(list);
      const lane = scroller.querySelector('[data-transcript-lane]') || scroller;
      const bounds = rect(scroller);
      const visible = el => el.checkVisibility({ visibilityProperty: true });
      const textClip = el => el.scrollWidth > el.clientWidth + 1;
      const buttons = [...scroller.querySelectorAll(options)];
      const bubbles = buttons.map(button => button.closest('[data-message-bubble]') || button.parentElement.parentElement.parentElement);
      const fullyVisible = el => rect(el).top >= bounds.top - 1 && rect(el).bottom <= bounds.bottom + 1;
      const overflows = (el, parent) => rect(el).left < rect(parent).left - 1 || rect(el).right > rect(parent).right + 1;
      const headerControls = [...head.querySelectorAll('button')].filter(visible);
      const level = el => {
        const foreground = getComputedStyle(el).color;
        let background = getComputedStyle(el).backgroundColor;
        for (let parent = el.parentElement; background === 'rgba(0, 0, 0, 0)' && parent; parent = parent.parentElement) {
          background = getComputedStyle(parent).backgroundColor;
        }
        return { foreground, background };
      };
      const colors = [0, 1].map(i => {
        const element = bubbles[i];
        if (!element) return null;
        const ack = element.querySelector('[aria-label="Read"]');
        const timestamp = element.querySelector('time') || buttons[i].previousElementSibling;
        return { body: level(element), timestamp: level(timestamp).foreground, timestampSize: getComputedStyle(timestamp).fontSize,
          ack: ack && getComputedStyle(ack).color, size: getComputedStyle(element).fontSize };
      });
      const media = [...scroller.querySelectorAll('img, audio, video')].filter(visible);
      return { viewport: [innerWidth, innerHeight], documentOverflow: document.documentElement.scrollWidth - innerWidth,
        panel: rect(panel).width, shell: rect(head).height, transcript: bounds.height, lane: rect(lane).width,
        laneInsets: [rect(lane).left - bounds.left, bounds.right - rect(lane).right], scrollTop: scroller.scrollTop,
        scrollOwner: getComputedStyle(scroller).overflowY, transcriptOverflow: scroller.scrollWidth - scroller.clientWidth,
        wholeMessages: bubbles.filter(fullyVisible).length, bubbleOverflow: bubbles.filter(el => overflows(el, lane)).length,
        mediaOverflow: media.filter(el => overflows(el, lane)).length,
        headerOverflow: headerControls.filter(el => overflows(el, head)).map(el => el.getAttribute('aria-label') || el.textContent.trim()),
        titleEllipsis: textClip(document.querySelector('[aria-controls="contact-inspector"] span.MuiTypography-root')),
        messageGaps: bubbles.slice(1, 7).map((el, i) => rect(el).top - rect(bubbles[i]).bottom), colors,
        controls: headerControls.map(el => ({ label: el.getAttribute('aria-label') || el.textContent.trim(), ...level(el) })) };
    }, thread, header, list, options);
    assert.deepEqual(data.viewport, [width, height], name);
    assert.equal(data.documentOverflow, 0, name);
    if (after) {
      assert(data.lane <= 1000 && Math.abs(data.laneInsets[0] - data.laneInsets[1]) <= 16, `${name}: centered transcript lane`);
      assert.equal(data.transcriptOverflow, 0, name);
      assert.deepEqual(data.headerOverflow, [], name);
      assert.equal(data.bubbleOverflow + data.mediaOverflow, 0, name);
      assert.equal(data.scrollOwner, 'auto', name);
    }
    await browser.screenshot(join(output, `${name}.png`), width, height);
    report.screenshots[name] = { role, anchor: anchor || 'bottom', ...data };
  };

  try {
    report.browser = (await cdp('Browser.getVersion')).product;
    await viewport(1366, 768);
    await navigate('/login');
    await type('input[name=email]', `${role}@fixture.invalid`);
    await type('input[name=password]', 'fixture-only-password');
    await act('button[type=submit]');
    await pathIs();
    await until(() => fixture.rooms().some(rooms => rooms.includes('open') && rooms.includes('pending')), 'inbox rooms');
    await startTicket(101);
    await message(latest);
    if (imagePreviewOnly) {
      await checkImagePreview();
      checkRedaction(fixture);
      assert.deepEqual(fixture.unexpected, []);
      assert.deepEqual([...browser.blockedPage], []);
      assert.deepEqual(browser.fault, []);
      return;
    }
    await until(() => mediaHits.includes('gate.webm') && mediaHits.includes('note.ogg'), 'loopback playable media');
    await until(() => fixture.requests.some(r => r.path === '/contact'), 'vCard contact resolved');
    await until(() => page(() => [...document.querySelectorAll('#messagesList audio, #messagesList video')].every(el => el.readyState >= 1)), 'native media metadata');
    if (after) {
      assert.equal(await page(() => document.querySelectorAll('#messagesList [data-message-bubble] time[datetime]').length), 33);
      for (const state of ['Sending', 'Sent', 'Acknowledged', 'Read']) await see(`${list} [aria-label="${state}"]`);
      assert.deepEqual(await page(() => {
        const ack = part => [...document.querySelectorAll('[data-message-bubble]')]
          .find(el => el.textContent.includes(part)).querySelector('[role=img]')?.getAttribute('aria-label') ?? null;
        return [ack('Hello! Can you check the delivery window? [1]'), ack('Yes, it is SYN-101. Thanks for your help. [18]'), ack('Great, I will be available then. [20]')];
      }), [null, null, 'Read']);
      assert.deepEqual(await page(() => {
        const acknowledged = document.querySelector('[aria-label="Acknowledged"]');
        const read = document.querySelector('[aria-label="Read"]');
        const acknowledgedStyle = getComputedStyle(acknowledged);
        const readStyle = getComputedStyle(read);
        return {
          sameDoubleCheck: acknowledged.innerHTML === read.innerHTML,
          acknowledgedUnderlined: parseFloat(acknowledgedStyle.borderBottomWidth) > 0,
          readUnderlined: parseFloat(readStyle.borderBottomWidth) > 0,
          readThicker: parseFloat(readStyle.strokeWidth) > parseFloat(acknowledgedStyle.strokeWidth),
        };
      }), { sameDoubleCheck: true, acknowledgedUnderlined: false, readUnderlined: false, readThicker: true });
      const multiline = await page(() => {
        const reply = [...document.querySelectorAll('[data-message-bubble]')].find(el => el.textContent.includes('I’ll use the updated reference.'));
        return { content: reply.textContent.includes('I’ll use the updated reference.\nThe driver has the new arrival window.'),
          quote: reply.textContent.includes('Bring one copy for the gate and another for the receiving desk.') };
      });
      assert.deepEqual(multiline, { content: true, quote: true });
      await until(() => page(() => {
        const image = document.querySelector('#messagesList img[alt=image]');
        return image?.currentSrc.startsWith('blob:') && image.naturalWidth > 0;
      }), 'decoded blob thumbnail');
      await see(`${header} span`, 'Open');
      await see(`${header} span`, 'Assigned to: Fixture Operator');
    }
    await bottom();
    if (role === 'operator') {
      for (const [device, width, height] of [['laptop', 1366, 768], ['desktop', 1920, 1080]]) {
        await viewport(width, height);
        for (const dark of [false, true]) {
          await theme(dark);
          if (after && device === 'laptop') {
            const [foreground, background] = await page(() => {
              const read = document.querySelector('[aria-label="Read"]');
              return [getComputedStyle(read).color, getComputedStyle(read.closest('[data-message-bubble]')).backgroundColor];
            });
            assert.equal(foreground, dark ? 'rgb(196, 226, 255)' : 'rgb(18, 67, 108)', 'read marker uses the approved blue');
            const levels = [luminance(foreground), luminance(background)];
            const contrast = (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05);
            assert(contrast >= (dark ? 9.1 : 8.7), `read marker contrast in ${dark ? 'dark' : 'light'} theme: ${contrast}`);
            (report.checks.readMarkerContrast ??= {})[dark ? 'dark' : 'light'] = contrast;
          }
          for (const rail of [false, true]) {
            const s = '[data-sidebar-toggle]';
            if (await page(s => document.querySelector(s).getAttribute('aria-expanded') === 'false', s) !== rail) await act(s);
            await bottom();
            await capture(`${device}-${dark ? 'dark' : 'light'}-${rail ? 'rail' : 'expanded'}`, width, height);
          }
        }
      }
      const beforeLayout = [fixture.requests.length, fixture.socket.length];
      await page(() => { window.conversationOwner = document.querySelector('#messagesList'); });
      await act(inspector);
      await see('a[href="tel:0000000000"]');
      await capture('desktop-dark-inspector', 1920, 1080);
      await press('Escape');
      await hidden('a[href="tel:0000000000"]');
      await focusIs(inspector);
      await theme(false);
      await viewport(1366, 768);
      await capture('laptop-light-long-quote', 1366, 768, 'I’ll use the updated reference.');
      await capture('laptop-light-media', 1366, 768, 'Gate walkthrough');
      await bottom();
      await message(latest, 'focus');
      await press('Enter');
      await see(menu, 'Reply');
      assert.equal(await find(menu, 'Retry media download'), false);
      await capture('laptop-light-message-menu', 1366, 768);
      await act(menu, 'Reply');
      await type(composer, 'Paired capture draft');
      await page(s => { window.conversationComposer = document.querySelector(s); }, composer);
      if (after) {
        const sidebar = '[data-sidebar-toggle]';
        if (await find(`${sidebar}[aria-expanded="false"]`)) await act(sidebar);
        await act(`${header} button`, 'Transfer', 'focus');
        await viewport(768, 900);
        await see(overflow);
        await focusIs(overflow);
        await paint();
        const compact = await page(() => {
          const scroll = document.querySelector('#messagesList');
          const bounds = scroll.getBoundingClientRect();
          return { width: document.querySelector('main section[aria-label="Conversation"]').getBoundingClientRect().width,
            clientWidth: scroll.clientWidth, overflow: scroll.scrollWidth - scroll.clientWidth,
            mediaOutside: [...scroll.querySelectorAll('audio, video, img')].filter(el => {
              const box = el.getBoundingClientRect();
              return box.left < bounds.left - 1 || box.right > bounds.right + 1;
            }).length };
        });
        assert.deepEqual(compact, { width: 252, clientWidth: 246, overflow: 0, mediaOutside: 0 });
        await theme(true);
        await act(inspector);
        await see('a[href="tel:0000000000"]');
        await press('Escape');
        await hidden('a[href="tel:0000000000"]');
        await theme(false);
        await act(sidebar);
        await act(overflow, null, 'focus');
        await viewport(1366, 768);
        await until(() => page(s => document.activeElement.closest(s) && document.activeElement.textContent.trim() === 'Transfer', header), 'focus wide Transfer');
        report.checks.compact = compact;
      }
      for (const [width, height] of [[390, 844], [320, 720]]) {
        await viewport(width, height);
        await bottom();
        await capture(`phone-${width}-conversation`, width, height);
        await act(overflow, null, 'focus');
        await press('Enter');
        await see(menu, 'Transfer');
        assert.equal(await find(menu, 'Delete'), false);
        await capture(`phone-${width}-ticket-actions`, width, height);
        await press('Escape');
        await hidden(menu, 'Transfer');
        await paint();
        if (after) await focusIs(overflow);
        (report.checks.narrowMenuFocus ??= {})[width] = await page(s => document.activeElement.matches(s), overflow);
      }
      assert(await page(s => document.querySelector('#messagesList') === window.conversationOwner && document.querySelector(s) === window.conversationComposer && window.conversationComposer.value === 'Paired capture draft', composer));
      assert.deepEqual(fixture.requests.slice(beforeLayout[0]), [], 'layout and reply must not send REST');
      assert.deepEqual(fixture.socket.slice(beforeLayout[1]), [], 'layout and reply must not change rooms');
      assert(await page(s => document.querySelector(s)?.parentElement?.textContent.includes('Confirmed. We will arrive at 14:30.'), `${thread} [aria-label="showRecorder"], ${thread} [aria-label="Cancel reply"]`), 'layout retains quoted message');
      report.checks.layout = { rest: [], socket: [], retainedDraft: true, retainedQuote: true, retainedScrollOwner: true };
      await viewport(1366, 768);
      const transferLayout = [fixture.requests.length, fixture.socket.length];
      if (after) {
        await see(`${header} button`, 'Transfer');
        assert.equal(await find(overflow), false);
        await act(`${header} button`, 'Transfer', 'focus');
        await press('Enter');
      } else {
        await act(overflow);
        await act(menu, 'Transfer');
      }
      await see(dialog);
      await hidden(`${dialog} label`, 'Transfer to connection');
      await capture('laptop-light-transfer', 1366, 768);
      if (after) await viewport(320, 720);
      await press('Escape');
      await hidden(dialog);
      if (after) {
        await focusIs(overflow);
        assert.deepEqual(fixture.requests.slice(transferLayout[0]), [], 'dialog mount and resize must not duplicate requests');
        assert.deepEqual(fixture.socket.slice(transferLayout[1]), [], 'dialog mount and resize preserve rooms');
        await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
        const { x, y, width, height } = await message(latest, 'point');
        assert(width >= 44 && height >= 44, 'touch target must be at least 44×44');
        await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await see(menu, 'Reply');
        await press('Escape');
        await hidden(menu, 'Reply');
        await focusIs(`${list} ${options}`);
        await act(overflow, null, 'focus');
        await press('Enter');
        await see(menu, 'Return');
        await press('Escape');
        await hidden(menu, 'Return');
        await focusIs(overflow);
        report.checks.reducedMotion = true;
        await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: report.motion }] });
      }
      await viewport(1366, 768);
      await startTicket(103);
      if (after) await see(`${header} span`, 'Pending');
      await see(`${header} button`, 'Accept');
      await capture('laptop-light-pending', 1366, 768);
      await startTicket(104);
      if (after) await see(`${header} span`, 'Resolved');
      await see(`${header} button`, 'Reopen');
      await see(`${composer}:disabled`);
      await capture('laptop-light-resolved', 1366, 768);
      if (after) {
        await viewport(390, 844);
        await startTicket(101);
        await message(latest);
        let waiting = false;
        const { promise: pageGate, resolve: releasePage } = Promise.withResolvers();
        const { promise: imageGate, resolve: releaseImage } = Promise.withResolvers();
        const serveMedia = fixture.media;
        const thumbnail = '/conversation-media/older-location.png';
        fixture.media = async (url, res) => {
          if (url.pathname !== thumbnail) return serveMedia(url, res);
          await imageGate;
          return serveMedia(new URL('/conversation-media/bay.png', url), res);
        };
        const rest = fixture.rest;
        fixture.rest = async (req, res, url) => {
          if (req.method === 'GET' && url.pathname === '/messages/101' && url.searchParams.get('pageNumber') === '2') {
            waiting = true;
            await pageGate;
          }
          return rest(req, res, url);
        };
        const pagingPosition = () => page(() => {
          const owner = document.getElementById('messagesList');
          window.pagingOwner ??= owner;
          window.pagingFirst ??= owner.querySelector('[data-message-bubble]');
          const bubble = window.pagingFirst.getBoundingClientRect();
          const viewport = owner.getBoundingClientRect();
          return { sameOwner: owner === window.pagingOwner, retainedBubble: owner.contains(window.pagingFirst),
            offset: bubble.top - viewport.top, visible: bubble.top >= viewport.top && bubble.bottom <= viewport.bottom,
            height: owner.scrollHeight, top: owner.scrollTop, inert: document.getElementById('root').inert };
        });
        let beforePage;
        try {
          await page(() => { document.getElementById('messagesList').scrollTop = 1; });
          await until(() => waiting, 'older page held in flight');
          await act(inspector);
          await until(() => page(() => document.getElementById('root').inert), 'overlay inspector makes workspace inert');
          await paint();
          beforePage = await pagingPosition();
        } finally {
          fixture.rest = rest;
          releasePage();
        }
        let afterPage;
        try {
          await until(() => page(() => document.getElementById('messagesList').textContent.includes('Earlier conversation [1]')), 'older messages render behind inspector');
          await until(() => page(src => document.querySelector(`img[src="${src}"]`)?.naturalWidth === 0, thumbnail), 'older location thumbnail still loading');
          await paint();
          afterPage = await pagingPosition();
        } finally {
          releaseImage();
        }
        await until(() => page(src => document.querySelector(`img[src="${src}"]`)?.naturalWidth > 0, thumbnail), 'older location thumbnail loaded behind inspector');
        await paint();
        const afterThumbnail = await pagingPosition();
        fixture.media = serveMedia;
        report.checks.modalPaging = { before: beforePage, after: afterPage, afterThumbnail };
        assert(beforePage.inert && afterPage.inert && afterPage.sameOwner && afterPage.retainedBubble);
        assert(afterPage.height > beforePage.height);
        assert(beforePage.visible && afterPage.visible && Math.abs(afterPage.offset - beforePage.offset) <= 1,
          `paging moved the original first message from ${beforePage.offset}px to ${afterPage.offset}px under the inspector`);
        assert(afterThumbnail.inert && afterThumbnail.sameOwner && afterThumbnail.retainedBubble);
        assert(afterThumbnail.visible && Math.abs(afterThumbnail.offset - afterPage.offset) <= 1,
          `loading the older location thumbnail moved the original first message from ${afterPage.offset}px to ${afterThumbnail.offset}px under the inspector`);
        await press('Escape');
        await focusIs(inspector);
        await viewport(1366, 768);
        await startTicket(104);

        const update = async (id, label, status, userId, route) => {
          const index = fixture.requests.length;
          let release;
          fixture.holdConversationMutation(new Promise(done => { release = done; }));
          try {
            await act(`${header} button`, label);
            await see(`${header} button:disabled`, label);
            await page((head, label) => [...document.querySelectorAll(`${head} button`)].find(el => el.textContent.trim() === label).click(), header, label);
          } finally { release(); fixture.holdConversationMutation(undefined); }
          const result = await request('PUT', `/tickets/${id}`, index);
          await pathIs(route);
          assert.deepEqual(result.body, { status, userId });
          assert.equal(fixture.requests.slice(index).filter(r => r.method === 'PUT').length, 1);
        };
        await update(104, 'Reopen', 'open', 21, 104);
        await see(`${composer}:enabled`);
        await update(104, 'Resolve', 'closed', 21);
        await startTicket(103);
        await update(103, 'Accept', 'open', 21, 103);
        await see(`${header} button`, 'Resolve');
        await viewport(320, 720);
        const index = fixture.requests.length;
        await act(overflow);
        await act(menu, 'Return');
        await pathIs();
        assert.deepEqual((await request('PUT', '/tickets/103', index)).body, { status: 'pending', userId: null });
        report.checks.statusPayloads = true;
        await startTicket(101);
        await message('[Media gagal diunduh.', 'focus');
        await press('Enter');
        await see(menu, 'Reply');
        assert.equal(await find(menu, 'Retry media download'), false);
        assert.equal(await find(menu, 'Delete'), false);
        await press('Escape');
        await hidden(menu, 'Reply');
        const mediaIndex = fixture.requests.length;
        const hitIndex = mediaHits.length;
        await page(() => { window.fixtureActivation = []; window.open = url => window.fixtureActivation.push(url); });
        await act(`${list} button`, await find(`${list} button`, 'Open location') ? 'Open location' : 'Visualizar');
        assert.deepEqual(await page(() => window.fixtureActivation), ['/conversation-media/note.txt']);
        await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: resolve(output) });
        const download = (part, file) => page(part => {
          const bubble = [...document.querySelectorAll('[data-message-bubble]')].find(el => el.textContent.includes(part));
          const button = [...bubble.querySelectorAll('button')].find(el => el.textContent.trim() === 'Download');
          button.click();
        }, part).then(() => until(async () => {
          try { return await readFile(join(output, file)); }
          catch (error) { if (error.code !== 'ENOENT') throw error; }
        }, `download ${file}`));
        assert.deepEqual(await download('dispatch-note.txt', 'dispatch-note.txt'), media.get('/conversation-media/note.txt').bytes);
        assert.deepEqual(await download('sticker.png', 'sticker.png'), media.get('/conversation-media/bay.png').bytes);
        assert(mediaHits.slice(hitIndex).includes('note.txt'));
        await act(`${list} img[alt=image]`);
        const previewImage = '[role=dialog][aria-label="Image preview"] img, #react-modal-image-img';
        await see(previewImage);
        await press('Escape');
        await hidden(previewImage);
        await act(`${list} button:enabled`, await find(`${list} button`, 'Start chat') ? 'Start chat' : 'Conversar');
        assert.deepEqual((await request('POST', '/tickets', mediaIndex)).body, { contactId: 70, userId: 21, status: 'open' });
        await pathIs(102);
        await startTicket(101);
        await until(() => page(() => document.querySelector('#messagesList audio')?.readyState >= 2), 'audio buffered');
        await page(async () => { await document.querySelector('#messagesList audio').play(); return true; });
        await act(`${list} button`, '1x');
        assert.equal(await page(() => document.querySelector('#messagesList audio').playbackRate), 1.5);
        assert.equal(await page(() => localStorage.getItem('audioMessageRate')), '1.5');
        await page(async () => { await document.querySelector('#messagesList video').play(); return true; });
        await until(() => page(() => document.querySelector('#messagesList video').currentTime > 0), 'video plays');
        await startTicket(102);
        await startTicket(101);
        await until(() => page(() => document.querySelector('#messagesList audio')?.playbackRate === 1.5), 'audio speed survives reopening ticket');
        const queueTransfer = fixture.requests.length;
        await act(overflow);
        await act(menu, 'Transfer');
        await see(dialog);
        await type(`${dialog} input[type=text]`, 'No matching user');
        await request('GET', '/users', queueTransfer);
        await mouse(`${dialog} [aria-haspopup=listbox]:not(input)`);
        await act('[role=option]', 'Fixture Sales');
        await act(`${dialog} button`, 'Transfer');
        const expectedTransfer = { queueId: 11, status: 'pending', userId: null };
        if (option !== '--phase-6c1') expectedTransfer.whatsappId = 31;
        assert.deepEqual((await request('PUT', '/tickets/101', queueTransfer)).body, expectedTransfer);
        await pathIs();
        report.checks.queueTransferWithoutSelectedUser = true;
        report.checks.mediaActions = true;
      }
    } else {
      await act(overflow);
      await see(menu, 'Delete');
      await press('Escape');
      await hidden(menu, 'Delete');
      const index = fixture.requests.length;
      await message('[Media gagal diunduh.', 'focus');
      await press('Enter');
      await see(menu, 'Retry media download');
      assert.equal(await find(menu, 'Delete'), false);
      assert(await matchBody('Synthetic deleted message', 'disabled'));
      if (after) {
        await act(menu, 'Retry media download');
        await request('POST', '/messages/101-29/retry-media', index);
        await message('Recovered loading bay photo');
        await message(latest, 'focus');
        await press('Enter');
        await act(menu, 'Delete');
        await act(`${dialog} button`, 'Ok');
        await request('DELETE', '/messages/101-32', index);
        await until(() => matchBody(latest, 'disabled'), 'socket update disables deleted actions');
      } else {
        await press('Escape');
        await hidden(menu, 'Retry media download');
      }
      if (after) await act(`${header} button`, 'Transfer');
      else { await act(overflow); await act(menu, 'Transfer'); }
      await see(`${dialog} label`, 'Transfer to connection');
      await type(`${dialog} input[type=text]`, 'Fixture Oper');
      await request('GET', '/users', index);
      await see('[role=option]', 'Fixture Operator');
      await act('[role=option]', 'Fixture Operator');
      if (after) {
        await act(`${dialog} button`, 'Transfer');
        const transfer = await request('PUT', '/tickets/101', index);
        assert.deepEqual(transfer.body, { userId: 21, whatsappId: 31 });
        await pathIs();
        await startTicket(102);
        await act(overflow);
        await act(menu, 'Delete');
        await act(`${dialog} button`, 'Ok');
        await request('DELETE', '/tickets/102', index);
        await pathIs();
        const rest = fixture.rest;
        let releaseHeader;
        const headerGate = new Promise(resolve => { releaseHeader = resolve; });
        fixture.rest = async (req, res, url) => {
          if (req.method === 'GET' && url.pathname === '/tickets/105') await headerGate;
          return rest(req, res, url);
        };
        try {
          await startTicket(105, async () => {
            try {
              const read = `${list} svg[role=img][aria-label="Read"]`;
              await see(read);
              assert(await find(`${read} circle`), 'group read status uses the eye before ticket details arrive');
            } finally { releaseHeader(); }
          });
        } finally {
          releaseHeader();
          fixture.rest = rest;
        }
        await see(`${list} [data-message-bubble] > span`, 'Fixture Ellis');
        report.checks.groupSender = true;
        report.checks.groupReadBeforeHeader = true;
        if (option === '--phase-6c1') {
          const resolveIndex = fixture.requests.length;
          await act(`${header} button`, 'Resolve');
          assert.deepEqual((await request('PUT', '/tickets/105', resolveIndex)).body, { status: 'closed' });
          await pathIs();
          report.checks.adminResolvePreservesAssignee = true;
        }
      } else await press('Escape');
      report.checks.admin = { connectionField: true, ticketDeleteVisible: true, messageRetry: true,
        ...(after && { deletedTicket: true, deletedMessage: true, transferPayload: true }) };
    }
    if (after && role === 'admin') {
      const index = fixture.requests.length;
      await navigate('/tickets/999');
      assert.equal((await request('GET', '/tickets/999', index)).status, 404);
      await see(`${header} button[aria-label="Back to inbox"]`);
      assert.equal(await find(`${header} button`, 'Accept'), false);
      assert.equal(fixture.requests.slice(index).some(r => r.method === 'PUT'), false);
      report.checks.missingTicket = true;
    }
    checkRedaction(fixture);
    assert.deepEqual(fixture.unexpected, []);
    assert.deepEqual([...browser.blockedPage], []);
    assert.deepEqual(browser.fault, []);
  } finally {
    report[role] = { rest: fixture.requests, socket: fixture.socket, media: mediaHits,
      unexpected: fixture.unexpected, errors: [...browser.errors], blockedPage: [...browser.blockedPage], fault: browser.fault };
    await writeFile(join(output, 'measurements.json'), JSON.stringify(report, null, 2) + '\n');
    await browser.close();
  }
}

if (imagePreviewOnly) {
  await run('operator');
  console.log('Image preview: mobile fit, zoom, keyboard close, original bytes, and 90°/180°/270° PNG downloads passed');
} else {
  for (const role of ['operator', 'admin']) await run(role);
  console.log(`Conversation ${mode}: ${Object.keys(report.screenshots).length} native PNGs; operator and admin passed`);
}
