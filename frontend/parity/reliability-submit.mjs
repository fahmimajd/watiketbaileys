import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture } from './fixture.mjs';

const [build, output] = process.argv.slice(2);
assert(build && output, 'Usage: reliability-submit.mjs <build> <output>');
await mkdir(output, { recursive: true });
const fixture = createFixture();
const rest = fixture.rest;
const sends = [], cases = {};
let heldDetails;
fixture.rest = async (req, res, url) => {
  if (heldDetails?.path === url.pathname && req.method === 'GET') {
    const gate = heldDetails;
    if (gate.snapshot) {
      const end = res.end.bind(res);
      res.end = (...args) => { gate.arrived = true; void gate.promise.then(() => end(...args)); return res; };
      return rest(req, res, url);
    }
    gate.arrived = true;
    await gate.promise;
  }
  const match = /^\/messages\/(101|102)$/.exec(url.pathname);
  if (!match || req.method !== 'POST') return rest(req, res, url);
  assert.equal(req.headers.authorization, 'Bearer synthetic-user');
  const body = Buffer.concat(await Array.fromAsync(req));
  const type = req.headers['content-type'];
  const payload = type.startsWith('multipart/') ? Array.from((await new Response(body, { headers: { 'Content-Type': type } }).formData()).entries(), ([key, value]) => [key, typeof value === 'string' ? value : { name: value.name, size: value.size, type: value.type }]) : JSON.parse(body);
  if (payload.quotedMsg) payload.quotedMsg = { id: payload.quotedMsg.id };
  let release;
  const decision = new Promise(resolve => { release = resolve; });
  const id = Number(match[1]);
  const entry = { id, payload };
  const trace = { method: 'POST', path: url.pathname, query: {}, authorization: 'synthetic-bearer', submission: sends.length };
  fixture.requests.push(trace);
  sends.push({ entry, release });
  const status = await decision;
  trace.status = entry.status = status;
  if (status) res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(status === 400 ? { error: 'ERR_SENDING_WAPP_MSG' } : status === 413 ? { error: 'Fixture request rejected before send' } : {}));
  else res.destroy();
};
const browser = await openBrowser(resolve(build), fixture, { autoCloseHours: 0 });
const { evaluate: page, cdp, navigate } = browser;
const editor = 'textarea[aria-label="Message"]:not([aria-hidden=true])';
const send = '[aria-label="Send message"]';
const sign = '[aria-label="Sign"][aria-pressed]';
const width = 1366, height = 768;
const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
const see = selector => until(() => page(s => document.querySelector(s)?.checkVisibility(), selector), selector);
const click = async selector => { await see(selector); await page(s => document.querySelector(s).click(), selector); };
const snap = async name => { await paint(); await browser.screenshot(join(output, `${name}.png`), width, height); };
const text = async (selector, value) => {
  await see(selector);
  await page(s => { const el = document.querySelector(s); el.focus({ preventScroll: true }); el.select(); }, selector);
  await cdp('Input.insertText', { text: value });
};
const route = (id, loaded = true) => (async () => {
  await page(path => { history.pushState(null, '', path); dispatchEvent(new PopStateEvent('popstate')); }, `/tickets${id ? `/${id}` : ''}`);
  if (!id) return until(() => page(s => !document.querySelector(s), editor), 'composer unmounted');
  await see(`[aria-controls="contact-inspector"][aria-label$="#${id}"]`);
  await until(() => fixture.rooms().some(rooms => rooms.includes(String(id))), `room ${id}`);
  if (loaded) await see(`${editor}:enabled`);
})();
const fresh = async () => {
  const start = sends.length;
  await route();
  for (const send of sends) send.release(200);
  await route(101);
  await until(() => page(() => Boolean(document.querySelector('#messagesList [data-message-bubble]'))), 'initial bubbles');
  await page(() => document.querySelectorAll('.Toastify__close-button').forEach(el => el.click()));
  await paint();
  assert.equal(sends.length, start);
};
const setStatus = status => page(async status => {
  const token = JSON.parse(localStorage.getItem('token'));
  return (await fetch('/tickets/101', {
    method: 'PUT', headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status, userId: 21 }),
  })).status;
}, status);
const quote = async index => {
  await page(index => document.querySelectorAll('#messagesList [aria-label="Message options"]')[index].click(), index);
  await until(() => page(() => {
    const item = [...document.querySelectorAll('[role=menuitem]')].find(el => el.textContent.trim() === 'Reply');
    if (!item?.checkVisibility()) return false;
    item.click();
    return true;
  }), `Reply to bubble ${index}`);
  await see('[aria-label="Cancel reply"]');
  await until(() => page(() => !document.querySelector('[role=menuitem]')?.checkVisibility()), 'reply menu closed');
};
const state = () => page(s => {
  const input = document.querySelector(s);
  const reply = document.querySelector('[aria-label="Cancel reply"]');
  return { draft: input?.value, disabled: input?.disabled, focused: input === document.activeElement,
    quote: reply?.parentElement.querySelector('[title]')?.title ?? null,
    attachment: Boolean(document.querySelector('[aria-label="Send attachment"]')), toasts: [...document.querySelectorAll('.Toastify__toast-body')].map(el => el.textContent.trim()) };
}, editor);
const waitSend = index => until(() => sends[index], `POST ${index}`);
const finish = async (send, status, event = 'loadend') => {
  const count = await page(() => window.sendEvents.length);
  send.release(status);
  await until(() => page((count, event) => window.sendEvents.slice(count).some(item => item.event === event), count, event), `HTTP ${status || 'disconnect'} ${event}`);
  await paint();
};
async function scenario(name, run) {
  const start = sends.length;
  const result = cases[name] = { status: 'pass' };
  try { await run(result, start); }
  catch (error) {
    result.status = error instanceof assert.AssertionError ? 'failed' : 'harness-error';
    result.reason = error.message;
    await snap(`${name}-failure`);
    process.exitCode = 1;
  } finally {
    result.posts = sends.slice(start).map(send => send.entry);
    console.log(`${result.status}: ${name}${result.reason ? `: ${result.reason}` : ''}`);
  }
}
const enter = async () => {
  const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...key });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
};
const stage = () => page(() => {
  const transfer = new DataTransfer();
  transfer.items.add(new File(['Synthetic attachment'], 'reliability.txt', { type: 'text/plain' }));
  const input = document.querySelector('input[type=file]');
  input.files = transfer.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
});

try {
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.origin === ${JSON.stringify(browser.origin)}) {
    window.sendEvents = [];
    window.voiceTracks = [];
    window.holdVoice = false;
    navigator.mediaDevices.getUserMedia = async ({ audio }) => {
      if (!audio) throw new Error('Expected audio-only recording');
      const context = new AudioContext();
      const source = context.createOscillator();
      const destination = context.createMediaStreamDestination();
      source.connect(destination);
      source.start();
      await context.resume();
      const [track] = destination.stream.getAudioTracks();
      const stop = track.stop.bind(track);
      track.stop = () => { stop(); context.close(); };
      window.voiceTracks.push(track);
      if (window.holdVoice) await new Promise(resolve => { window.releaseVoice = resolve; });
      return destination.stream;
    };
    const open = XMLHttpRequest.prototype.open;
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function(method, url, ...args) {
      if (method === 'POST' && /\\/messages\\/10[12]$/.test(url)) this.fixturePath = new URL(url, location.href).pathname;
      return open.call(this, method, url, ...args);
    };
    XMLHttpRequest.prototype.send = function(...args) {
      if (this.fixturePath) {
        if (window.sendTimeout) { this.timeout = window.sendTimeout; window.sendTimeout = 0; }
        for (const event of ['loadend', 'timeout', 'error']) this.addEventListener(event, () => window.sendEvents.push({ event, status: this.status, path: this.fixturePath }));
      }
      return send.apply(this, args);
    };
  }` });
  await browser.viewport(width, height);
  await navigate('/login');
  await text('input[name=email]', 'operator@fixture.invalid');
  await text('input[name=password]', 'fixture-only-password');
  await click('button[type=submit]');
  await until(() => fixture.rooms().some(rooms => rooms.includes('open') && rooms.includes('pending')), 'inbox rooms');
  await route(101);
  await see('#messagesList [data-message-bubble]');

  await scenario('rejected-quoted-draft', async (result, start) => {
    await quote(0);
    await text(editor, '  Synthetic quoted draft  ');
    result.before = await state();
    await snap('quoted-before');
    await click(send);
    const request = await waitSend(start);
    await finish(request, 413);
    result.after = await state();
    await snap('quoted-rejected');
    assert.equal(result.after.draft, result.before.draft, 'confirmed rejection must keep the exact draft');
    assert.equal(result.after.quote, result.before.quote);
    assert(result.after.focused);
    assert(result.after.toasts.includes('Fixture request rejected before send'));
    assert.deepEqual(request.entry.payload, { read: 1, fromMe: true, mediaUrl: '', body: '*Fixture Operator:*\nSynthetic quoted draft', quotedMsg: { id: '101-0' } });
    assert.equal(sends.length - start, 1, 'no automatic retry');
  });
  await scenario('timeout-after-socket', async (result, start) => {
    await fresh();
    await quote(1);
    await text(editor, 'Synthetic uncertain draft');
    await click(sign);
    result.before = await state();
    await page(() => { window.sendTimeout = 1500; });
    const count = await page(() => window.sendEvents.length);
    await click(send);
    const request = await waitSend(start);
    fixture.deliver(101, request.entry.payload.body, true);
    await until(() => page(() => document.querySelector('#messagesList').textContent.includes('Synthetic uncertain draft')), 'socket echo before timeout');
    await until(() => page(count => window.sendEvents.slice(count).some(e => e.event === 'timeout'), count), 'native XHR timeout');
    await paint();
    request.release(200);
    result.after = await state();
    assert.equal(result.after.draft, result.before.draft, 'timeout does not prove non-delivery and must preserve draft');
    assert.equal(result.after.quote, result.before.quote);
    assert(result.after.toasts.some(toast => /check.+conversation.+resend/i.test(toast)), 'ambiguous outcome must advise checking the conversation before resending');
    assert.equal(request.entry.payload.body, 'Synthetic uncertain draft');
    assert.equal(sends.length - start, 1);
  });
  await scenario('success-one-in-flight', async (result, start) => {
    await fresh();
    await text(editor, 'Synthetic duplicate guard');
    await enter();
    const request = await waitSend(start);
    await page(s => { const button = document.querySelector(s); button.click(); button.click(); }, send);
    await enter();
    result.pending = await state();
    await finish(request, 200);
    fixture.deliver(101, request.entry.payload.body, true);
    await until(() => page(() => document.querySelector('#messagesList').textContent.includes('Synthetic duplicate guard')), 'socket echo after HTTP');
    result.after = await state();
    await snap('send-success');
    assert(result.pending.disabled);
    assert.equal(sends.length - start, 1);
    assert.equal(result.after.draft, '');
    assert.equal(result.after.quote, null);
  });
  await scenario('newer-quote-during-send', async (result, start) => {
    await fresh();
    await quote(0);
    await text(editor, 'Synthetic old quote submission');
    await click(send);
    const request = await waitSend(start);
    await quote(1);
    result.before = await state();
    await finish(request, 200);
    result.after = await state();
    assert(result.before.quote.endsWith('[2]'));
    assert.equal(result.after.draft, '');
    assert.equal(result.after.quote, result.before.quote, '2xx must not clear a quote selected during the send');
    assert.deepEqual(request.entry.payload.quotedMsg, { id: '101-0' });
  });
  for (const status of [200, 400]) {
    await scenario(`old-${status}-after-ticket-switch`, async (result, start) => {
      await fresh();
      await text(editor, 'Synthetic old ticket send');
      await click(send);
      const old = await waitSend(start);
      await route(102, false);
      result.before = await state();
      if (!result.before.disabled) {
        await text(editor, 'Synthetic new ticket draft');
        await click(send);
        const current = await waitSend(start + 1);
        result.destination = current.entry.id;
        await finish(old, status);
        result.afterOld = await state();
        await finish(current, 400);
        result.after = await state();
      } else {
        await finish(old, status);
        result.afterOld = await state();
      }
      assert(!result.before.disabled, 'previous ticket must not keep the next composer disabled');
      assert.equal(result.afterOld.draft, 'Synthetic new ticket draft');
      assert(result.afterOld.disabled, 'stale completion must not unlock a newer POST');
      assert.deepEqual(result.afterOld.toasts, result.before.toasts, 'stale failure must not add a toast');
      assert.equal(result.after.draft, 'Synthetic new ticket draft');
      assert.equal(result.destination, 102);
    });
  }
  await scenario('old-success-after-reopen-same-ticket', async (result, start) => {
    await fresh();
    await text(editor, 'Synthetic old mount');
    await click(send);
    const old = await waitSend(start);
    await route();
    await route(101);
    await text(editor, 'Synthetic reopened draft');
    result.before = await state();
    await finish(old, 200);
    result.after = await state();
    assert.equal(result.after.draft, result.before.draft);
  });
  await scenario('closed-ticket-metadata-pending', async (result, start) => {
    await fresh();
    const gate = heldDetails = { path: '/tickets/104', ...Promise.withResolvers() };
    try {
      await page(() => { history.pushState(null, '', '/tickets/104'); dispatchEvent(new PopStateEvent('popstate')); });
      await until(() => gate.arrived, 'closed metadata held');
      result.pending = await state();
      assert(result.pending.disabled, 'previous open metadata must not enable composer on the next route');
    } finally {
      heldDetails = null;
      gate.resolve();
    }
    await see('[aria-controls="contact-inspector"][aria-label$="#104"]');
    assert((await state()).disabled);
    assert.equal(sends.length, start);
  });
  await scenario('close-while-open-metadata-is-held', async (result, start) => {
    await route();
    const gate = heldDetails = { path: '/tickets/101', snapshot: true, ...Promise.withResolvers() };
    try {
      await page(() => { history.pushState(null, '', '/tickets/101'); dispatchEvent(new PopStateEvent('popstate')); });
      await until(() => gate.arrived && fixture.rooms().some(rooms => rooms.includes('101')), 'open metadata response and joined room');
      const close = await fetch(`${browser.origin}/tickets/101`, {
        method: 'PUT', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'Sec-Fetch-Dest': 'empty', Authorization: 'Bearer synthetic-user' },
        body: JSON.stringify({ status: 'closed', userId: 21 }),
      });
      assert.equal(close.status, 200);
      await close.json();
      await paint();
      gate.resolve();
      await see('[aria-controls="contact-inspector"][aria-label$="#101"]');
      result.after = await state();
      assert(result.after.disabled, 'held Open response must not supersede a Closed socket update');
      assert.equal(sends.length, start);
    } finally {
      heldDetails = null;
      gate.resolve();
      assert.equal(await setStatus('open'), 200);
    }
  });
  await scenario('staged-attachment-after-close', async (result, start) => {
    await fresh();
    await stage();
    assert.equal(await setStatus('closed'), 200);
    try {
      await until(async () => (await state()).disabled, 'closed ticket status reached the hidden editor');
      await click('[aria-label="Send attachment"]');
      assert(await page(() => document.querySelector('[aria-label="Send attachment"]').disabled));
      result.after = await state();
      assert.equal(sends.length, start);
      assert(result.after.attachment);
    } finally {
      assert.equal(await setStatus('open'), 200);
    }
  });
  await scenario('rejected-attachment', async (result, start) => {
    await fresh();
    await text(editor, 'Synthetic text below attachment');
    await stage();
    await click('[aria-label="Send attachment"]');
    const request = await waitSend(start);
    await finish(request, 400);
    result.after = await state();
    assert(result.after.attachment, 'failed upload must keep its staged file');
    assert(result.after.toasts.some(toast => /check.+conversation.+resend/i.test(toast)), 'backend send error may follow partial delivery');
    await click('[aria-label="Cancel attachment"]');
    assert.equal((await state()).draft, 'Synthetic text below attachment');
    assert.deepEqual(request.entry.payload, [['fromMe', 'true'], ['medias', { name: 'reliability.txt', size: 20, type: 'text/plain' }], ['body', 'reliability.txt']]);
  });
  await scenario('timeout-attachment', async (result, start) => {
    await fresh();
    await stage();
    await page(() => { window.sendTimeout = 1200; });
    await click('[aria-label="Send attachment"]');
    const request = await waitSend(start);
    await until(() => page(() => window.sendEvents.filter(e => e.event === 'timeout').length === 2), 'native upload timeout');
    await paint();
    request.release(200);
    result.after = await state();
    assert(result.after.attachment, 'transport failure must keep its staged file');
    assert(result.after.toasts.some(toast => /check.+conversation.+resend/i.test(toast)));
    assert.equal(sends.length - start, 1);
  });
  await scenario('voice-permission-after-switch', async (result, start) => {
    await fresh();
    await page(() => { window.holdVoice = true; });
    await click('[aria-label="Record audio"]');
    await until(() => page(() => Boolean(window.releaseVoice)), 'microphone permission pending');
    await route(102, false);
    await page(() => { window.holdVoice = false; window.releaseVoice(); });
    await paint();
    result.tracks = await page(() => window.voiceTracks.map(track => track.readyState));
    result.newRecorder = await page(() => Boolean(document.querySelector('[aria-label="Send recording"]')));
    assert(!result.newRecorder, 'an old microphone permission must not start recording on the new ticket');
    assert(result.tracks.every(track => track === 'ended'), 'abandoned permission must release the stream');
    assert.equal(sends.length - start, 0);
  });
  await scenario('voice-permission-after-close', async (result, start) => {
    await fresh();
    const previousTracks = await page(() => window.voiceTracks.length);
    await page(() => { window.holdVoice = true; delete window.releaseVoice; });
    await click('[aria-label="Record audio"]');
    await until(() => page(() => Boolean(window.releaseVoice)), 'microphone permission held');
    assert.equal(await setStatus('closed'), 200);
    try {
      await until(() => page(() => [...document.querySelectorAll('header button')].some(button => button.textContent.trim() === 'Reopen')), 'closed ticket header');
      await page(() => { window.holdVoice = false; window.releaseVoice(); });
      await paint();
      result.tracks = await page(previous => window.voiceTracks.slice(previous).map(track => track.readyState), previousTracks);
      result.newRecorder = await page(() => Boolean(document.querySelector('[aria-label="Send recording"]')));
      assert.deepEqual(result.tracks, ['ended'], 'a grant arriving after close must release the stream');
      assert(!result.newRecorder);
      assert.equal(sends.length, start);
    } finally {
      await page(() => { window.holdVoice = false; window.releaseVoice?.(); });
      assert.equal(await setStatus('open'), 200);
    }
  });
  await scenario('rejected-encoded-voice', async (result, start) => {
    await fresh();
    const previousTracks = await page(() => window.voiceTracks.length);
    await click('[aria-label="Record audio"]');
    await see('[aria-label="Send recording"]');
    await page(() => new Promise(resolve => setTimeout(resolve, 1600))); // Produce an MP3 over the existing 10 kB minimum.
    await click('[aria-label="Send recording"]');
    const first = await waitSend(start);
    await finish(first, 400);
    result.retryAvailable = await page(() => Boolean(document.querySelector('[aria-label="Send recording"]:enabled')));
    assert(result.retryAvailable, 'a rejected upload must keep its encoded voice draft');
    assert.equal(sends.length - start, 1);
    await click('[aria-label="Send recording"]');
    const second = await waitSend(start + 1);
    assert.deepEqual(second.entry.payload, first.entry.payload, 'operator retry must reuse the recorded MP3 and filename');
    assert(first.entry.payload[0][1].size >= 10000);
    await finish(second, 200);
    result.tracks = await page(previous => window.voiceTracks.slice(previous).map(track => track.readyState), previousTracks);
    assert.deepEqual(result.tracks, ['ended'], 'retry must not acquire another microphone stream');
    assert(await page(() => !document.querySelector('[aria-label="Send recording"]')));
  });
  checkRedaction(fixture);
  assert.deepEqual(fixture.unexpected, []);
  assert.deepEqual(browser.fault, []);
} catch (error) {
  cases.setup = { status: 'harness-error', reason: error.message };
  console.error(error);
  process.exitCode = 1;
} finally {
  for (const send of sends) send.release(200);
  heldDetails?.resolve();
  const events = await page(() => window.sendEvents).catch(() => null);
  const product = (await cdp('Browser.getVersion')).product;
  await browser.close();
  await writeFile(join(output, 'submissions.json'), `${JSON.stringify({ browser: product, cases, events, rest: fixture.requests, socket: fixture.socket, unexpected: fixture.unexpected, browserErrors: Object.fromEntries(browser.errors), blocked: Object.fromEntries(browser.blocked), interceptionErrors: browser.fault }, null, 2)}\n`);
}
