import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser, until } from './browser.mjs';
import { createFixture } from './fixture.mjs';

const [build, output, mode, phase] = process.argv.slice(2);
assert(build && output && ['before', 'after'].includes(mode) && (!phase || (phase === '--reliability' && mode === 'after')));
const reliability = phase === '--reliability';
const after = mode === 'after';
await mkdir(output, { recursive: true });
const editor = 'main section[aria-label="Conversation"] textarea:not([aria-hidden=true])';
const list = '#messagesList';
const latest = 'Confirmed. We will arrive at 14:30.';
const mediaDir = resolve('docs/redesign/phase-3a/fixtures');
const media = Object.fromEntries(await Promise.all(Object.entries({ 'bay.png': 'image/png', 'note.ogg': 'audio/ogg', 'gate.webm': 'video/webm', 'note.txt': 'text/plain' }).map(async ([file, mime]) => [file, [mime, await readFile(join(mediaDir, file))]])));
const quote = `[aria-label="${after ? 'Cancel reply' : 'showRecorder'}"]`;
const control = (old, next) => `[aria-label="${after ? next : old}"]`;
const send = control('sendMessage', 'Send message');
const emoji = control('emojiPicker', 'Emoji');
const sign = after ? '[aria-pressed][aria-label="Sign"]' : 'section[aria-label="Conversation"] input[name=showAllTickets]';
const timer = control('cancelRecording', 'Cancel recording');
const report = { mode, screenshots: {}, roles: {} };

async function run(role) {
  const fixture = createFixture({ conversation: true });
  const result = report.roles[role] = { text: [], uploads: [], quickQueries: [] };
  fixture.media = (url, res) => {
    const entry = url.pathname.startsWith('/conversation-media/') && media[url.pathname.split('/').at(-1)];
    if (!entry) return false;
    res.writeHead(200, { 'Content-Type': entry[0] }).end(entry[1]);
    return true;
  };
  const rest = fixture.rest;
  let releaseSend;
  let holdSend;
  let holdTicket;
  let holdQuick;
  let holdInitialTicket;
  let waitingForInitialTicket = false;
  fixture.rest = async (req, res, url) => {
    const match = url.pathname.match(/^\/messages\/(10[1-5])$/);
    if (holdInitialTicket && req.method === 'GET' && url.pathname === '/tickets/101') {
      waitingForInitialTicket = true;
      await holdInitialTicket;
    }
    if (holdTicket && req.method === 'PUT' && url.pathname === '/tickets/101') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      result.ticketWhileLoading = JSON.parse(Buffer.concat(chunks));
      await holdTicket;
      res.writeHead(400, { 'Content-Type': 'application/json' }).end('{"error":"Fixture only"}');
      return;
    }
    if (url.pathname === '/quickAnswers/') {
      assert.equal(req.headers.authorization, `Bearer synthetic-${role === 'admin' ? 'admin' : 'user'}`);
      result.quickQueries.push(url.searchParams.get('searchParam') ?? '');
      if (holdQuick) await holdQuick;
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ quickAnswers: [{ shortcut: 'hours', message: 'Hello {name}, pickup is at 14:30.' }] }));
      return;
    }
    if (!match || req.method !== 'POST') return rest(req, res, url);
    assert.equal(req.headers.authorization, `Bearer synthetic-${role === 'admin' ? 'admin' : 'user'}`);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const contentType = req.headers['content-type'];
    if (contentType.startsWith('multipart/form-data')) {
      const form = await new Response(body, { headers: { 'Content-Type': contentType } }).formData();
      const parts = [];
      for (const [key, value] of form.entries()) {
        if (typeof value === 'string') parts.push([key, value]);
        else {
          const bytes = Buffer.from(await value.arrayBuffer());
          parts.push([key, { name: value.name, type: value.type, size: bytes.length,
            ...(value.name.endsWith('.mp3') ? { frameSync: bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 } : { text: bytes.toString() }) }]);
        }
      }
      result.uploads.push(parts);
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
      return;
    }
    const parsed = JSON.parse(body);
    result.text.push({ ...parsed, quotedMsg: parsed.quotedMsg && { id: parsed.quotedMsg.id } });
    if (holdSend) await holdSend;
    return rest({ method: req.method, headers: req.headers, async *[Symbol.asyncIterator]() { yield body; } }, res, url);
  };
  const browser = await openBrowser(resolve(build), fixture, { fixedNow: '2025-01-15T13:00:00.000Z', autoCloseHours: 0, motion: 'no-preference' });
  const { evaluate: page, cdp, viewport, navigate } = browser;
  const element = (s, action, text = null, last = false) => page((s, action, text, last) => {
    const nodes = [...document.querySelectorAll(s)].filter(el => el.checkVisibility({ visibilityProperty: true }) && !el.closest('[inert], [aria-hidden=true]') && (text === null || text === el.textContent.trim()));
    const el = last ? nodes.at(-1) : nodes[0];
    if (!el) return false;
    if (action === 'click') el.click();
    if (action === 'focus') el.focus({ preventScroll: true });
    return true;
  }, s, action, text, last);
  const see = (s, text) => until(() => element(s, '', text), s + (text || ''));
  const click = (s, text, last) => until(() => element(s, 'click', text, last), s + (text || ''));
  const tap = async (selector, text = null) => {
    let point;
    await until(async () => point = await page((selector, text) => {
      for (const el of document.querySelectorAll(selector)) {
        if (!el.checkVisibility() || (text !== null && el.textContent.trim() !== text)) continue;
        const { x, y, width, height } = el.getBoundingClientRect();
        const point = { x: x + width / 2, y: y + height / 2 };
        if (el.contains(document.elementFromPoint(point.x, point.y))) return point;
      }
      return false;
    }, selector, text), selector);
    await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const hide = s => until(async () => !await element(s), `hide ${s}`);
  const type = async (s, text) => { await see(s); await element(s, 'focus'); await cdp('Input.insertText', { text }); };
  const insert = text => type(editor, text);
  const clear = async () => {
    await page(s => { const el = document.querySelector(s); el.focus(); el.select(); }, editor);
    await key('Backspace');
  };
  const value = () => page(s => document.querySelector(s).value, editor);
  const focus = () => page(s => document.activeElement.matches(s), editor);
  const key = async (key, modifiers = 0) => {
    const event = { key, code: key, windowsVirtualKeyCode: { Enter: 13, Escape: 27, Backspace: 8, Tab: 9 }[key], modifiers };
    await cdp('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...event, ...(key === 'Enter' && { text: '\r' }) });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  };
  const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const bottom = () => page(() => { const node = document.getElementById('messagesList'); node.scrollTop = node.scrollHeight; });
  const theme = async dark => {
    const s = '#root header [role=switch]';
    if (await page(s => document.querySelector(s).checked, s) !== dark) await click(s);
    await until(() => page(d => getComputedStyle(document.documentElement).colorScheme === d, dark ? 'dark' : 'light'), 'theme');
  };
  const ticket = async (id, beforeLoad) => {
    await page(id => { history.pushState(null, '', `/tickets/${id}`); dispatchEvent(new PopStateEvent('popstate')); }, id);
    await beforeLoad?.();
    await see(`[aria-controls="contact-inspector"][aria-label$="#${id}"]`);
    await until(() => fixture.requests.some(r => r.method === 'GET' && r.path === `/messages/${id}`), `messages ${id}`);
    await until(() => fixture.rooms().some(rooms => rooms.includes(String(id))), `room ${id}`);
    await paint();
  };
  const capture = async (name, w, h, anchor = 'bottom') => {
    await paint();
    const measurement = await page((editor, anchor, latest) => {
      const scroller = document.getElementById('messagesList');
      const bubbles = [...scroller.querySelectorAll('[data-message-bubble]')];
      if (anchor === 'bottom') scroller.scrollTop = scroller.scrollHeight;
      else if (anchor === 'media') bubbles.find(el => el.textContent.includes('North entrance')).scrollIntoView({ block: 'center', behavior: 'instant' });
      const strip = scroller.parentElement.nextElementSibling;
      const frame = strip.querySelector('[data-composer-frame]') || strip;
      const el = document.querySelector(editor);
      const box = node => node?.getBoundingClientRect();
      const b = box(scroller), f = box(frame), lane = box(scroller.querySelector('[data-transcript-lane]'));
      const full = bubbles.filter(node => box(node).top >= b.top - 0.5 && box(node).bottom <= b.bottom + 0.5);
      const color = el => el && getComputedStyle(el).color;
      const controls = [...strip.querySelectorAll('button, [role=button]')].filter(el => el.checkVisibility()).map(el => ({ label: el.getAttribute('aria-label') || el.textContent.trim(), width: box(el).width, height: box(el).height, color: color(el), background: getComputedStyle(el).backgroundColor, clipped: box(el).left < f.left - 1 || box(el).right > f.right + 1 }));
      return { viewport: [innerWidth, innerHeight], visualViewport: [visualViewport.width, visualViewport.height, visualViewport.scale], theme: getComputedStyle(document.documentElement).colorScheme,
        draft: el?.value ?? null, ticket: location.pathname, anchor, latestVisible: full.some(node => node.textContent.includes(latest)),
        composer: box(strip).height, frame: f.height, editor: box(el)?.height ?? null, transcript: b.height, messages: full.length, loaded: bubbles.length,
        laneOffset: [f.left - lane.left, f.right - lane.right], overflow: [document.documentElement.scrollWidth - innerWidth, strip.scrollWidth - strip.clientWidth, scroller.scrollWidth - scroller.clientWidth],
        frameBackground: getComputedStyle(frame).backgroundColor, textColor: color(el), controls };
    }, editor, anchor, latest);
    assert.deepEqual(measurement.viewport, [w, h], name);
    if (after) {
      assert.deepEqual(measurement.overflow, [0, 0, 0], name);
      assert(!measurement.controls.some(c => c.clipped), name);
      assert(measurement.laneOffset.every(x => Math.abs(x) <= 6), `${name}: lane aligned`);
    }
    await browser.screenshot(join(output, `${name}.png`), w, h);
    report.screenshots[name] = { role, ...measurement };
  };
  const size = async (width, height) => { await viewport(width, height); await paint(); };
  const signState = () => page(s => { const el = document.querySelector(s); return el.type === 'checkbox' ? el.checked : el.getAttribute('aria-pressed') === 'true'; }, sign);
  const stage = () => page(s => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['Synthetic dispatch note.'], 'composer-fixture.txt', { type: 'text/plain' }));
    const input = document.querySelector('input[type=file]');
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, editor);
  const noTraffic = () => [fixture.requests.length, fixture.socket.length, result.text.length, result.uploads.length, result.quickQueries.length];
  try {
    const review = {};
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.origin === ${JSON.stringify(browser.origin)}) {
      window.composerMicrophone = { denied: false, calls: 0 };
      navigator.mediaDevices.getUserMedia = async constraints => {
        if (!constraints.audio || constraints.video) throw new Error('Expected an audio-only fixture');
        window.composerMicrophone.calls++;
        if (window.composerMicrophone.denied) throw new DOMException('Synthetic microphone denied', 'NotAllowedError');
        const context = new AudioContext();
        const tone = context.createOscillator();
        const destination = context.createMediaStreamDestination();
        tone.connect(destination);
        tone.start();
        await context.resume();
        return destination.stream;
      };
    }` });
    report.browser = (await cdp('Browser.getVersion')).product;
    await size(1366, 768);
    await navigate('/login');
    await type('input[name=email]', `${role}@fixture.invalid`);
    await type('input[name=password]', 'fixture-only-password');
    await click('button[type=submit]');
    await until(() => fixture.rooms().some(rooms => rooms.includes('open') && rooms.includes('pending')), 'inbox rooms');
    if (after) holdInitialTicket = new Promise(resolve => { releaseSend = resolve; });
    await ticket(101, after ? async () => {
      await see(`${editor}:disabled`);
      await until(() => waitingForInitialTicket, 'held initial ticket GET');
      releaseSend();
      holdInitialTicket = null;
    } : undefined);
    await see(`${editor}:enabled`);
    await until(() => fixture.requests.some(r => r.path === '/contact'), 'vCard fixture settled');
    if (after) review.initialEditorFocus = await focus();
    await hide('.Toastify__toast');
    assert.equal(await page(() => localStorage.getItem('signOption')), null);
    assert.equal(await signState(), true);
    result.defaultSign = true;
    const op = role === 'operator';
    if (op) {
      await capture('laptop-light-empty', 1366, 768);
      await capture('laptop-light-media', 1366, 768, 'media');
      await size(1920, 1080);
      await capture('desktop-light-empty', 1920, 1080);
      await theme(true);
      await capture('desktop-dark-empty', 1920, 1080);
      await size(1366, 768);
      await capture('laptop-dark-empty', 1366, 768);
      await theme(false);
      const baseline = noTraffic();
      await element(editor, 'focus');
      await key('Enter');
      assert.deepEqual(noTraffic(), baseline, 'empty Enter must not send');
      result.emptyEnterDraft = await value();
      assert.equal(result.emptyEnterDraft, '\n', 'empty Enter must keep the approved newline behavior');
      await clear();
      await insert('Line one');
      await key('Enter', 8);
      await insert('Line two\nLine three\nLine four\nLine five\nLine six\nLine seven');
      assert.equal(await value(), 'Line one\nLine two\nLine three\nLine four\nLine five\nLine six\nLine seven');
      await capture('laptop-light-multiline', 1366, 768);
      await clear();
      await insert('Paired capture draft');
      await capture('laptop-light-sign-on', 1366, 768);
      await click(sign);
      assert.equal(await signState(), false);
      assert.equal(await page(() => localStorage.getItem('signOption')), 'false');
      await capture('laptop-light-sign-off', 1366, 768);
      await page(s => document.querySelector(s).setSelectionRange(2, 7), editor);
      await click(emoji);
      await see('.emoji-mart');
      await capture('laptop-light-emoji', 1366, 768);
      await click('.emoji-mart button.emoji-mart-emoji');
      result.emoji = await page(s => { const el = document.querySelector(s); return { value: el.value, selection: [el.selectionStart, el.selectionEnd], focused: el === document.activeElement }; }, editor);
      assert(result.emoji.value.startsWith('Paired capture draft') && result.emoji.value.length > 'Paired capture draft'.length);
      await click(emoji);
      await hide('.emoji-mart');
      assert.deepEqual(noTraffic(), baseline, 'presentation-only controls');
      await clear();
      await insert('/');
      const answer = after ? '[data-composer-frame] li button' : 'li a:not([href])';
      await see(answer, 'hours - Hello Fixture Avery, pickup is at 14:30.');
      await capture('laptop-light-quick-replies', 1366, 768);
      await insert('ho');
      await insert('u');
      await until(() => result.quickQueries.length === 3, 'slash requests');
      assert.deepEqual(result.quickQueries, ['', '', 'ho']);
      if (after) {
        await element(answer, 'focus', 'hours - Hello Fixture Avery, pickup is at 14:30.');
        await key('Enter');
      } else await click(answer, 'hours - Hello Fixture Avery, pickup is at 14:30.');
      assert.equal(await value(), 'Hello Fixture Avery, pickup is at 14:30.');
      result.quickFocused = await focus();
      await clear();
      await insert('Paired capture draft');
      await bottom();
      const reply = async () => {
        await click(`${list} [aria-label="Message options"]`, null, true);
        await click('[role=menuitem]', 'Reply');
        await until(() => page((quote, latest) => [...document.querySelectorAll(quote)].some(el => el.parentElement.textContent.includes(latest)), quote, latest), 'reply preview');
      };
      await reply();
      await capture('laptop-light-quote', 1366, 768);
      await click(quote);
      await hide(quote);
      await reply();
      await page(s => { const el = document.querySelector(s); el.setSelectionRange(2, 7); window.composerOwners = [el, document.getElementById('messagesList')]; }, editor);
      const layout = noTraffic();
      await click('[data-sidebar-toggle]');
      await click('[data-sidebar-toggle]');
      await click('[aria-controls="contact-inspector"]');
      await see('a[href="tel:0000000000"]');
      await key('Escape');
      await hide('a[href="tel:0000000000"]');
      for (const [w, h] of [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 900], [390, 844], [320, 720]]) {
        await size(w, h);
        await capture(`width-${w}-quote-draft`, w, h);
      }
      assert.deepEqual(await page(s => { const el = document.querySelector(s); return [el === window.composerOwners[0], document.getElementById('messagesList') === window.composerOwners[1], el.value, el.selectionStart, el.selectionEnd]; }, editor), [true, true, 'Paired capture draft', 2, 7]);
      await click('[aria-label="Message actions"]');
      await see('[role=menuitem]');
      await capture('phone-320-composer-actions', 320, 720);
      await key('Escape');
      await hide('[role=menuitem]');
      await click('button[aria-label="Actions"]');
      await see('[role=menuitem]', 'Transfer');
      const ticketItems = () => page(() => [...document.querySelectorAll('[role=menu][aria-labelledby^="ticket-actions-"] [role=menuitem]')].filter(el => el.checkVisibility()).map(el => [el.textContent.trim(), el.getAttribute('aria-disabled') === 'true']));
      result.ticketActions320 = await ticketItems();
      assert.deepEqual(result.ticketActions320, [['Return', false], ['Transfer', false]]);
      await capture('phone-320-ticket-actions', 320, 720);
      await key('Escape');
      await hide('[role=menuitem]');
      assert.deepEqual(noTraffic(), layout, 'layout keeps REST and Socket.IO unchanged');
      result.layoutOnly = { rest: [], socket: [], sameOwners: true, selection: [2, 7] };
      holdTicket = new Promise(resolve => { releaseSend = resolve; });
      await click('button', 'Resolve');
      await until(() => result.ticketWhileLoading, 'held ticket update');
      assert.deepEqual(result.ticketWhileLoading, { status: 'closed', userId: 21 });
      await click('button[aria-label="Actions"]');
      await see('[role=menuitem]', 'Transfer');
      result.ticketActionsLoading320 = await ticketItems();
      assert.deepEqual(result.ticketActionsLoading320, [['Return', true], ['Transfer', true]]);
      await capture('phone-320-ticket-actions-loading', 320, 720);
      await key('Escape');
      await hide('[role=menuitem]');
      releaseSend();
      holdTicket = null;
      await see('.Toastify__toast');
      await page(() => document.querySelector('.Toastify__close-button')?.click());
      await hide('.Toastify__toast');
      if (after) {
        const popup = async (selector) => {
          await see(selector);
          assert(await page(s => {
            const el = document.querySelector(s);
            const p = el.getBoundingClientRect();
            const panel = el.closest('section[aria-label="Conversation"]').getBoundingClientRect();
            return p.left >= panel.left && p.right <= panel.right && p.top >= panel.top && p.bottom <= panel.bottom && el.scrollWidth <= el.clientWidth + 2;
          }, selector), `${selector} remains within conversation panel`);
        };
        for (const [w, h, name] of [[320, 720, 'phone-320'], [768, 900, 'tablet-768']]) {
          await size(w, h);
          await tap('[aria-label="Message actions"]');
          await tap('#composer-actions [role=menuitem]', 'Emoji');
          await popup('.emoji-mart');
          await until(() => page(() => document.activeElement.matches('.emoji-mart-search input')), 'emoji search focused');
          await capture(`${name}-emoji`, w, h);
          await key('Escape');
          await hide('.emoji-mart');
        }
        await tap('[aria-label="Message actions"]');
        await tap('#composer-actions [role=menuitem]', 'Quick replies');
        await popup('#composer-answers');
        assert.equal(await value(), 'Paired capture draft');
        await capture('tablet-768-quick-replies', 768, 900);
        await key('Escape');
        await hide('#composer-answers');

        await tap('[aria-label="Message actions"]');
        await see('#composer-actions [role=menuitem]', 'Emoji');
        await size(1366, 768);
        await until(() => page(s => document.querySelector(s).checkVisibility(), emoji), 'wide toolbar visible');
        review.menuClosesOnWiden = await until(async () => !await element('#composer-actions') &&
          await page(s => document.activeElement.matches(s) && document.activeElement.checkVisibility(), emoji), 'wide toolbar focus', 1000).catch(() => false);
        if (await element('#composer-actions')) await key('Escape');
        await hide('#composer-actions');

        await page(() => {
          const send = XMLHttpRequest.prototype.send;
          window.reviewQuickDone = false;
          XMLHttpRequest.prototype.send = function (...args) {
            this.addEventListener('loadend', () => {
              if (!this.responseURL.includes('/quickAnswers/')) return;
              XMLHttpRequest.prototype.send = send;
              window.reviewQuickDone = true;
            }, { once: true });
            return send.apply(this, args);
          };
        });
        const queryCount = result.quickQueries.length;
        holdQuick = new Promise(resolve => { releaseSend = resolve; });
        await click('[aria-label="Quick replies"]');
        await until(() => result.quickQueries.length === queryCount + 1, 'held quick replies');
        await click(emoji);
        await see('.emoji-mart');
        releaseSend();
        holdQuick = null;
        await until(() => page(() => window.reviewQuickDone), 'quick replies received');
        await paint();
        review.lateQuickRepliesStayClosed = !await element('#composer-answers');
        await key('Escape');
        await hide('.emoji-mart');
        if (await element('#composer-answers')) await key('Escape');
      }
      await size(1366, 768);
      await stage();
      await see(control('cancel-upload', 'Cancel attachment'));
      await capture('laptop-light-attachment', 1366, 768);
      await click(control('cancel-upload', 'Cancel attachment'));
      await see(editor);
      assert.equal(await value(), 'Paired capture draft');
      await stage();
      await click(control('send-upload', 'Send attachment'));
      await until(() => result.uploads.length === 1, 'attachment submitted');
      await see(`${editor}:enabled`);
      assert.deepEqual(result.uploads[0], [['fromMe', 'true'], ['medias', { name: 'composer-fixture.txt', type: 'text/plain', size: 24, text: 'Synthetic dispatch note.' }], ['body', 'composer-fixture.txt']]);
    }
    await clear();
    await insert('  unsigned fixture  ');
    if (await signState()) await click(sign);
    await until(async () => !await signState() && await page(() => localStorage.getItem('signOption')) === 'false', 'Sign OFF before send');
    await element(editor, 'focus');
    if (op) holdSend = new Promise(resolve => { releaseSend = resolve; });
    await key('Enter');
    await until(() => result.text.length === 1, 'unsigned send');
    if (op) {
      await see(`${editor}:disabled`);
      await capture('laptop-light-sending', 1366, 768, 'current');
      releaseSend();
      holdSend = null;
    }
    await until(async () => (await value()) === '', 'sent draft cleared');
    assert.deepEqual(result.text[0], { read: 1, fromMe: true, mediaUrl: '', body: 'unsigned fixture', quotedMsg: op ? { id: '101-32' } : null });
    await navigate('/tickets/101');
    await see(`${editor}:enabled`);
    assert.equal(await signState(), false, 'OFF across reload');
    await click(sign);
    assert.equal(await page(() => localStorage.getItem('signOption')), 'true');
    await insert('signed fixture');
    await click(send);
    await until(() => result.text.length === 2, 'signed send');
    assert.deepEqual(result.text[1], { read: 1, fromMe: true, mediaUrl: '', body: `*Fixture ${op ? 'Operator' : 'Admin'}:*\nsigned fixture`, quotedMsg: null });
    await until(async () => (await value()) === '', 'sent draft cleared');
    await insert('fixture failure');
    await key('Enter');
    await until(() => fixture.requests.some(r => r.path === '/messages/101' && r.status === 400), 'fixture failure');
    await until(async () => await element(`${editor}:enabled`) && (await value()) === (reliability ? 'fixture failure' : ''), 'failed-send draft outcome');
    result.failedSendClearedDraft = !reliability;
    if (reliability) await clear();
    if (op) {
      await hide('.Toastify__toast');
      await page(() => { window.composerMicrophone.denied = true; });
      await click(control('showRecorder', 'Record audio'));
      await see('.Toastify__toast');
      assert.equal(await element(timer), false);
      await page(() => { window.composerMicrophone.denied = false; });
      await click(control('showRecorder', 'Record audio'));
      await see(timer);
      await hide('.Toastify__toast');
      await capture('laptop-light-recording', 1366, 768);
      await size(320, 720);
      await capture('phone-320-recording', 320, 720);
      await click(timer);
      await hide(timer);
      assert.equal(result.uploads.length, 1);
      await click(control('showRecorder', 'Record audio'));
      await see(timer);
      await delay(1700);
      await click(control('sendRecordedAudio', 'Send recording'));
      await until(() => result.uploads.length === 2, 'MP3 submitted');
      const name = `${Date.parse('2025-01-15T13:00:00.000Z')}.mp3`;
      const audio = result.uploads[1][0][1];
      assert(audio.size >= 10000 && audio.frameSync);
      assert.deepEqual(result.uploads[1], [['medias', { name, type: 'audio/mp3', size: audio.size, frameSync: true }], ['body', name], ['fromMe', 'true']]);
      result.microphoneCalls = await page(() => window.composerMicrophone.calls);
      assert.equal(result.microphoneCalls, reliability ? 3 : 5);
      await hide(timer);
      await size(1366, 768);
      await insert('Composition fixture');
      await cdp('Input.imeSetComposition', { text: '中', selectionStart: 1, selectionEnd: 1 });
      await key('Enter');
      await until(() => result.text.length === 4, 'composition commit Enter submits');
      result.imeSent = true;
      assert.equal(result.text[3].body, '*Fixture Operator:*\nComposition fixture中');
      await cdp('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 });
      await clear();
    }
    await insert('Ticket switch must clear this draft');
    await ticket(104);
    await see(`${editor}:disabled`);
    assert.equal(await value(), '');
    assert.equal(await signState(), true);
    if (op) await capture('laptop-light-disabled', 1366, 768);
    result.closed = { draft: await value(), signOperable: await element(sign), micDisabled: await page(s => {
      const el = document.querySelector(s);
      return el.disabled || el.getAttribute('aria-disabled') === 'true';
    }, control('showRecorder', 'Record audio')) };
    assert(result.closed.signOperable && result.closed.micDisabled);
    assert.deepEqual(fixture.unexpected, []);
    result.rest = fixture.requests;
    result.socket = fixture.socket;
    result.browserErrors = [...browser.errors];
    if (after) {
      result.review = review;
      assert.deepEqual(review, role === 'operator' ? {
        initialEditorFocus: true, menuClosesOnWiden: true, lateQuickRepliesStayClosed: true,
      } : { initialEditorFocus: true });
    }
    console.log(`pass: composer ${mode} ${role}`);
  } finally {
    releaseSend?.();
    await browser.close();
    await writeFile(join(output, 'composer.json'), JSON.stringify(report, null, 2) + '\n');
  }
}

await run('operator');
await run('admin');