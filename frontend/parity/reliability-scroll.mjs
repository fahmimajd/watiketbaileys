import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture } from './fixture.mjs';

const [build, output] = process.argv.slice(2);
assert(build && output, 'Usage: node frontend/parity/reliability-scroll.mjs <build> <output>');
await mkdir(output, { recursive: true });

const fixture = createFixture();
const report = { cases: {}, gets: [], media: [] };
const editor = 'textarea[aria-label="Message"]:not([aria-hidden=true])';
const inspector = 'button[aria-controls="contact-inspector"]';
const mediaPath = '/scroll-fixture/location.svg';
const latest = 'Great, I will be available then. [20]';
const held = new Map();
const image = Promise.withResolvers();
const rest = fixture.rest;
let browser;
let active;
let size = [1366, 768];

function history(ticketId, pageNumber, count, withImage = false) {
  const createdAt = new Date(Date.UTC(2025, 0, pageNumber === 1 ? 15 : 15 - pageNumber, 12)).toISOString();
  return Array.from({ length: count }, (_, i) => ({
    id: `scroll-${ticketId}-${pageNumber}-${i + 1}`, ticketId, createdAt, updatedAt: createdAt,
    body: withImage && i === 1 ? `${mediaPath}|${mediaPath}|Older location` : `Scroll ${ticketId}/${pageNumber} row ${i + 1}.`,
    mediaType: withImage && i === 1 ? 'location' : 'chat', fromMe: false, read: true, ack: 0, isDeleted: false,
  }));
}

fixture.rest = async (req, res, url) => {
  const match = /^\/messages\/(101|102)$/.exec(url.pathname);
  if (!match || req.method !== 'GET') return rest(req, res, url);
  assert.equal(req.headers.authorization, 'Bearer synthetic-user');
  const ticketId = Number(match[1]);
  const pageNumber = Number(url.searchParams.get('pageNumber'));
  const key = `${ticketId}/${pageNumber}`;
  const gate = held.get(key);
  const trace = { ticketId, pageNumber, testCase: active?.name, held: Boolean(gate) };
  report.gets.push(trace);
  res.once('finish', () => { trace.status = res.statusCode; });
  res.once('close', () => { if (!res.writableFinished) trace.cancelled = true; });
  if (gate) gate.arrivals.push(trace);
  const status = gate ? await gate.promise : 200;
  if (res.destroyed) return;
  if (status === 200 && key === '101/1' && !gate?.messages) return rest(req, res, url);
  fixture.requests.push({ method: 'GET', path: url.pathname, query: { pageNumber: String(pageNumber) }, authorization: 'synthetic-bearer', status });
  const messages = gate?.messages ?? history(ticketId, pageNumber, pageNumber === 1 ? 24 : 8, gate?.withImage);
  const payload = status === 200 ? { messages, count: messages.length, hasMore: ticketId === 101 && pageNumber < 4 }
    : { error: gate?.error ?? 'Scroll fixture stale response' };
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(payload));
};
fixture.media = async (url, res) => {
  if (url.pathname !== mediaPath) return false;
  report.media.push('requested');
  await image.promise;
  if (!res.destroyed) {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' })
      .end('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="teal"/></svg>');
    report.media.push('released');
  }
  return true;
};

function check(name, pass, details) {
  active.assertions.push({ name, pass: Boolean(pass), details });
}

function page(fn, ...args) { return browser.evaluate(fn, ...args); }
const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
const see = (selector, text) => until(() => page((selector, text) => [...document.querySelectorAll(selector)]
  .some(node => node.checkVisibility() && (!text || node.textContent.includes(text))), selector, text), `${selector} ${text ?? ''}`);
const click = (selector, text) => until(() => page((selector, text) => {
  const node = [...document.querySelectorAll(selector)].find(el => el.checkVisibility() && !el.disabled && (!text || el.textContent.trim() === text));
  if (!node) return false;
  node.click();
  return true;
}, selector, text), `click ${selector} ${text ?? ''}`);
const type = async (selector, text) => {
  await see(selector);
  await page(selector => document.querySelector(selector).focus({ preventScroll: true }), selector);
  await browser.cdp('Input.insertText', { text });
};
const setTop = top => page(top => {
  const list = document.querySelector('#messagesList');
  list.scrollTop = top === 'bottom' ? list.scrollHeight : top;
}, top);
const show = text => see('#messagesList [data-message-bubble]', text);

async function ticket(id) {
  const start = report.gets.length;
  await page(id => {
    history.pushState(null, '', `/tickets/${id}`);
    dispatchEvent(new PopStateEvent('popstate'));
  }, id);
  await see(`${inspector}[aria-label$="#${id}"]`);
  await show(id === 101 ? latest : 'Scroll 102/1 row 24.');
  await until(() => fixture.rooms().some(rooms => rooms.includes(String(id))), `socket room ${id}`);
  await paint();
  check(`ticket ${id} fetched its initial page`, report.gets.slice(start).some(g => g.ticketId === id && g.pageNumber === 1));
}

async function capture(label, anchor) {
  await paint();
  const data = await page(anchor => {
    const owner = document.querySelector('#messagesList');
    const bounds = owner.getBoundingClientRect();
    const rows = [...owner.querySelectorAll('[data-message-bubble]')];
    const label = row => row?.textContent.trim() ?? null;
    const visible = box => box.bottom > bounds.top + 1 && box.top < bounds.bottom - 1;
    const first = rows.find(row => visible(row.getBoundingClientRect()));
    const row = anchor === null ? first : rows.find(row => label(row) === anchor);
    const box = row?.getBoundingClientRect();
    const image = owner.querySelector('img[src="/scroll-fixture/location.svg"]');
    return {
      anchor: label(row), firstVisible: label(first), offset: box ? box.top - bounds.top : null,
      visible: Boolean(box && visible(box)), lastVisible: Boolean(rows.length && visible(rows.at(-1).getBoundingClientRect())),
      top: owner.scrollTop, height: owner.scrollHeight,
      viewport: [bounds.width, owner.clientHeight], bottomGap: owner.scrollHeight - owner.clientHeight - owner.scrollTop,
      sameOwner: owner === window.parityScrollOwner, rows: rows.length,
      firstRow: label(rows[0]),
      mutations: { ...window.parityScrollMutations }, route: location.pathname,
      toast: Boolean(document.querySelector('.Toastify__toast')), inert: document.getElementById('root').inert,
      image: image ? { loaded: image.complete && image.naturalWidth > 0, height: image.getBoundingClientRect().height } : null,
    };
  }, anchor ?? null);
  const png = `${active.name}-${label}.png`;
  active.observations[label] = { ...data, png };
  await browser.screenshot(join(output, png), ...size);
  check(`${label}: same #messagesList`, data.sameOwner);
  return data;
}

function anchored(before, after) {
  check('same visible message and relative offset (±2 CSS px)', before.visible && after.visible && before.anchor === after.anchor
    && Math.abs(after.offset - before.offset) <= 2, { before: before.offset, after: after.offset });
}

function atTail(data, label) { check(label, data.lastVisible && Math.abs(data.bottomGap) <= 2, data.bottomGap); }

async function run(name, action) {
  const start = report.gets.length;
  active = report.cases[name] = { name, observations: {}, assertions: [] };
  try { await action(); }
  catch (error) { active.harnessFailure = error.stack; }
  finally {
    for (const gate of held.values()) gate.resolve(500);
    held.clear();
    active.getRange = [start, report.gets.length];
  }
}

async function hold(pageNumber, withImage = false) {
  const key = `101/${pageNumber}`;
  const gate = { ...Promise.withResolvers(), arrivals: [], withImage };
  held.set(key, gate);
  await setTop(1);
  await until(() => gate.arrivals.length > 0, `GET ${key} held`);
  return { gate, async release(status = 200) {
    gate.resolve(status);
    await until(() => gate.arrivals[0].status || gate.arrivals[0].cancelled, `GET ${key} completed or cancelled`);
    return gate.arrivals[0];
  } };
}

async function incoming(body) {
  fixture.deliver(101, body);
  await show(body);
}

async function preserve(action, phase) {
  const start = report.gets.length;
  const before = await capture(phase ? `${phase}-before` : 'before');
  await action(before);
  const after = await capture(phase ? `${phase}-after` : 'after', before.anchor);
  anchored(before, after);
  check('layout change did not fetch or replace transcript rows', report.gets.length === start && after.rows === before.rows
    && after.mutations.addedRows === before.mutations.addedRows && after.mutations.removedRows === before.mutations.removedRows);
  return [before, after];
}

try {
  browser = await openBrowser(resolve(build), fixture, { fixedNow: '2025-01-15T13:00:00.000Z', autoCloseHours: 0, motion: 'reduce' });
  await browser.viewport(...size);
  await browser.navigate('/login');
  await type('input[name=email]', 'operator@fixture.invalid');
  await type('input[name=password]', 'fixture-only-password');
  await click('button[type=submit]');
  await until(() => page(() => location.pathname === '/tickets'), 'signed-in inbox');
  await run('initial-tail', async () => {
    await ticket(101);
    await page(() => {
      const owner = document.getElementById('messagesList');
      window.parityScrollOwner = owner;
      window.parityScrollMutations = { batches: 0, addedRows: 0, removedRows: 0 };
      const count = node => node.nodeType === 1 ? Number(node.matches('[data-message-bubble]')) + node.querySelectorAll('[data-message-bubble]').length : 0;
      new MutationObserver(records => {
        window.parityScrollMutations.batches++;
        for (const record of records) {
          for (const node of record.addedNodes) window.parityScrollMutations.addedRows += count(node);
          for (const node of record.removedNodes) window.parityScrollMutations.removedRows += count(node);
        }
      }).observe(owner, { childList: true, subtree: true });
    });
    atTail(await capture('loaded'), 'initial history follows tail');
  });

  for (const pageNumber of [2, 3, 4]) await run(`prepend-${pageNumber}`, async () => {
    const { gate, release } = await hold(pageNumber, pageNumber === 2);
    const waiting = await capture('waiting');
    const moved = pageNumber === 3;
    if (moved) await setTop(waiting.top + 230);
    const before = moved ? await capture('reader-moved') : waiting;
    if (moved) check('reader changed anchors before response', before.visible && before.anchor !== waiting.anchor && before.top > waiting.top + 100);
    if (moved) {
      await incoming('Scroll incoming before page response.');
      const during = await capture('incoming-before-response', before.anchor);
      anchored(before, during);
      check('incoming rendered once before prepend', during.rows === before.rows + 1);
    }
    if (pageNumber === 4) {
      await click(inspector);
      await until(() => page(() => document.getElementById('root').inert), 'held page behind modal inspector');
    }
    const beforeResponse = pageNumber === 4 ? await capture('inspector-open', before.anchor) : before;
    if (pageNumber === 4) anchored(before, beforeResponse);
    if (pageNumber === 4) {
      const older = history(101, 4, 8)[1];
      fixture.emit('appMessage', { action: 'update', message: { ...older, body: 'Updated older row while page is held.' } }, ['101']);
      fixture.deliver(101, 'Socket barrier after older row update.');
      await show('Socket barrier after older row update.');
    }
    await release();
    await show(`Scroll 101/${pageNumber} row 1.`);
    const after = await capture('after', before.anchor);
    anchored(beforeResponse, after);
    if (pageNumber === 4) {
      check('modal inspector stayed open during prepend', after.inert);
      await click('[aria-label="Close contact details"]');
      check('late page does not overwrite a newer socket update to an unloaded row', await page(() => document.querySelector('#messagesList').textContent.includes('Updated older row while page is held.')));
      await until(() => page(() => !document.getElementById('root').inert), 'modal inspector removed');
      anchored(after, await capture('inspector-closed', before.anchor));
    }
    check('one page prepended without replacing rows', after.rows === before.rows + 8 + Number(moved || pageNumber === 4)
      && after.mutations.removedRows === before.mutations.removedRows && gate.arrivals.length === 1);
    check('older page is at the head of the transcript', after.firstRow?.includes(`Scroll 101/${pageNumber} row 1.`));
    if (pageNumber === 2) {
      await until(() => report.media.includes('requested'), 'held older location image');
      check('older location was still waiting for bytes', after.image?.loaded === false);
      image.resolve();
      await until(() => page(path => document.querySelector(`img[src="${path}"]`)?.naturalWidth > 0, mediaPath), 'released image decoded');
      const decoded = await capture('media-released', before.anchor);
      anchored(after, decoded);
      check('image release did not replace message rows', decoded.image?.loaded && decoded.rows === after.rows);
    }
    if (moved) {
      await incoming('Scroll incoming after page response.');
      const appended = await capture('incoming-after-response', before.anchor);
      anchored(after, appended);
      check('incoming rendered once after prepend', appended.rows === after.rows + 1);
    }
    await setTop('bottom');
    await paint();
  });

  await run('incoming-following', async () => {
    await setTop('bottom');
    await page(() => { document.querySelector('#messagesList').scrollTop -= 24; });
    const before = await capture('before');
    await incoming('Scroll incoming while following.');
    const after = await capture('after');
    check('reader started near, but not exactly at, tail', before.lastVisible && before.bottomGap > 2 && before.bottomGap <= 50, before.bottomGap);
    atTail(after, 'incoming keeps tail in view');
    check('one incoming message rendered', after.rows === before.rows + 1 && after.firstVisible !== null);
  });

  await run('outgoing-while-reading', async () => {
    await setTop(240);
    const before = await capture('before');
    check('reader started away from tail', before.bottomGap > 120);
    const body = 'Scroll outgoing from the composer.';
    const start = fixture.requests.length;
    await type(editor, body);
    await click('[aria-label="Send message"]');
    await show(body);
    const after = await capture('after');
    atTail(after, 'own send returns to tail');
    check('one send and one rendered row', after.rows === before.rows + 1 && fixture.requests.slice(start)
      .filter(r => r.method === 'POST' && r.path === '/messages/101' && r.status === 200).length === 1);
  });

  await setTop(240);
  await run('compose-growth', async () => {
    const [before, after] = await preserve(() => type(editor, 'First line\nSecond line\nThird line\nFourth line\nFifth line'));
    check('multiline composer shrank transcript viewport', after.viewport[1] < before.viewport[1]);
  });
  await run('compose-shrink', async () => {
    const [before, after] = await preserve(async () => {
      await page(selector => document.querySelector(selector).select(), editor);
      await browser.cdp('Input.insertText', { text: 'Single line' });
    });
    check('single-line draft restores transcript height', after.viewport[1] > before.viewport[1]);
  });
  await run('compose-quote', async () => {
    const [before, after] = await preserve(async ({ anchor }) => {
      await page(anchor => {
        const row = [...document.querySelectorAll('#messagesList [data-message-bubble]')].find(node => node.textContent.trim() === anchor);
        row.querySelector('[aria-label="Message options"]').click();
      }, anchor);
      await click('[role=menuitem]', 'Reply');
      await see('[aria-label="Cancel reply"]');
    });
    check('quote shrank transcript viewport', after.viewport[1] < before.viewport[1]);
  });
  await run('compose-media', async () => {
    const [before, after] = await preserve(async () => {
      await page(() => {
        const transfer = new DataTransfer();
        transfer.items.add(new File(['Scroll fixture'], 'scroll-fixture.txt', { type: 'text/plain' }));
        const input = document.querySelector('[data-composer-frame] input[type=file]');
        input.files = transfer.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await see('[aria-label="Cancel attachment"]');
    });
    check('attachment staging changed transcript height', after.viewport[1] !== before.viewport[1]);
    await preserve(() => click('[aria-label="Cancel attachment"]'), 'cancel');
  });
  await run('sidebar', async () => {
    const [before, after] = await preserve(() => click('[data-sidebar-toggle]'));
    check('sidebar toggle changed transcript width', before.viewport[0] !== after.viewport[0]);
  });
  await run('inspector', async () => {
    await preserve(async () => { size = [1536, 768]; await browser.viewport(...size); }, 'widen');
    const [before, after] = await preserve(async () => { await click(inspector); await see('#contact-inspector'); });
    check('inline inspector narrowed the transcript', after.viewport[0] < before.viewport[0]);
    await preserve(async () => {
      await click('[aria-label="Close contact details"]');
      await until(() => page(() => !document.querySelector('#contact-inspector')?.checkVisibility()), 'inspector closed');
    }, 'close');
  });
  await run('resize', async () => {
    const [before, after] = await preserve(async () => { size = [1024, 700]; await browser.viewport(...size); });
    check('resize changed transcript viewport', before.viewport[0] !== after.viewport[0] && before.viewport[1] !== after.viewport[1]);
  });

  for (const status of [200, 500]) await run(`stale-${status}`, async () => {
    if (await page(() => location.pathname) === '/tickets/101') await ticket(102);
    await ticket(101);
    await setTop('bottom');
    await paint();
    const { release } = await hold(2);
    await ticket(102);
    await setTop(240);
    const before = await capture('before');
    const completed = () => page(() => performance.getEntriesByType('resource').filter(entry => {
      const url = new URL(entry.name);
      return url.pathname === '/messages/101' && url.searchParams.get('pageNumber') === '2';
    }).length);
    const completionCount = await completed();
    const trace = await release(status);
    if (!trace.cancelled) await until(async () => await completed() > completionCount, 'browser observed stale GET completion');
    active.staleResponse = trace.cancelled ? 'cancelled on switch' : trace.status;
    const after = await capture('after', before.anchor);
    anchored(before, after);
    check('obsolete page did not touch the current transcript or show an error', after.route === '/tickets/102' && after.rows === before.rows
      && after.mutations.addedRows === before.mutations.addedRows && after.mutations.removedRows === before.mutations.removedRows && !after.toast);
    check('switch did not reuse the obsolete page number', !report.gets
      .some(g => g.testCase === active.name && g.ticketId === 102 && g.pageNumber !== 1));
  });

  await run('obsolete-page-after-return-to-same-ticket', async () => {
    await ticket(101);
    const { release } = await hold(2);
    await ticket(102);
    await ticket(101);
    const before = await capture('before');
    const completed = () => page(() => performance.getEntriesByType('resource').filter(entry => new URL(entry.name).pathname === '/messages/101' && new URL(entry.name).searchParams.get('pageNumber') === '2').length);
    const count = await completed();
    await release();
    await until(async () => await completed() > count, 'old page completed after return');
    const after = await capture('after', before.anchor);
    anchored(before, after);
    check('same ticket ID does not accept an old visit’s page', after.rows === before.rows && after.mutations.addedRows === before.mutations.addedRows);
  });

  await run('read-after-socket-first-page', async () => {
    await ticket(102);
    const completed = () => page(() => performance.getEntriesByType('resource').filter(e => new URL(e.name).pathname === '/messages/101' && new URL(e.name).searchParams.get('pageNumber') === '1').length);
    const completionCount = await completed();
    const messages = history(101, 1, 1);
    const gate = { ...Promise.withResolvers(), arrivals: [], messages };
    held.set('101/1', gate);
    const start = fixture.requests.length;
    await page(() => { history.pushState(null, '', '/tickets/101'); dispatchEvent(new PopStateEvent('popstate')); });
    await until(() => gate.arrivals.length && fixture.rooms().some(rooms => rooms.includes('101')), 'initial page held and socket subscribed');
    fixture.emit('appMessage', { action: 'create', message: messages[0] }, ['101']);
    await show(messages[0].body);
    await paint();
    gate.resolve(200);
    await until(() => gate.arrivals[0].status, 'initial page delivered');
    await until(async () => await completed() > completionCount, 'initial page processed');
    await paint();
    const reads = fixture.requests.slice(start).filter(e => e.path === '/messages/101/read');
    check('initial page issues a receipt even when the socket row is deduped', reads.length === 1 && fixture.requests.indexOf(reads[0]) > fixture.requests.findIndex((e, i) => i >= start && e.path === '/messages/101'), reads);
    check('incoming row is not duplicated', await page(() => document.querySelectorAll('#messagesList [data-message-bubble]').length) === 1);
  });
  await run('read-after-failed-first-page', async () => {
    await ticket(102);
    const error = 'Scroll fixture initial history unavailable';
    const gate = { ...Promise.withResolvers(), arrivals: [], error };
    held.set('101/1', gate);
    const start = fixture.requests.length;
    await page(() => { history.pushState(null, '', '/tickets/101'); dispatchEvent(new PopStateEvent('popstate')); });
    await until(() => gate.arrivals.length && fixture.rooms().some(rooms => rooms.includes('101')), 'first page held and socket subscribed');
    gate.resolve(500);
    await see('.Toastify__toast-body', error);
    await paint();
    const reads = () => fixture.requests.slice(start).filter(e => e.method === 'POST' && /\/messages\/\d+\/read$/.test(e.path));
    check('previous ticket rows did not trigger a read', reads().length === 0, reads());
    await incoming('Socket row after the first page failed.');
    await paint();
    const receipts = reads();
    check('live row after page failure triggers one read for this ticket', receipts.length === 1 && receipts[0].path === '/messages/101/read' && receipts[0].status === 200, receipts);
  });

  await run('failed-page-retries-same-number', async () => {
    await page(() => document.querySelectorAll('.Toastify__close-button').forEach(node => node.click()));
    await ticket(102);
    await ticket(101);
    const first = await hold(2);
    await first.release(500);
    await see('.Toastify__toast-body', 'Scroll fixture stale response');
    await setTop('bottom');
    await paint();
    held.delete('101/2');
    const start = report.gets.length;
    await setTop(1);
    await until(() => report.gets[start]?.status, 'next older-page attempt settled');
    const attempts = report.gets.filter(trace => trace.testCase === active.name && trace.ticketId === 101 && trace.pageNumber > 1);
    check('failed page did not advance the next page number', attempts.map(trace => trace.pageNumber).join(',') === '2,2', attempts);
  });

  checkRedaction(fixture);
  assert.deepEqual(fixture.unexpected, []);
  assert.deepEqual([...browser.blockedPage], []);
  assert.deepEqual(browser.fault, []);
} catch (error) {
  report.harnessFailure = error.stack;
} finally {
  image.resolve();
  report.rest = fixture.requests;
  report.socket = fixture.socket;
  report.errors = browser ? [...browser.errors] : [];
  try { await browser?.close(); }
  catch (error) { report.cleanupFailure = error.stack; report.harnessFailure ??= error.stack; }
  const cases = Object.values(report.cases);
  report.result = report.harnessFailure || cases.some(test => test.harnessFailure) ? 'harness-failure'
    : cases.some(test => test.assertions.some(assertion => !assertion.pass)) ? 'assertion-failure' : 'pass';
  await writeFile(join(output, 'measurements.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`Scroll reliability: ${report.result} (${cases.length} cases; measurements.json and native PNG pairs)`);
  process.exitCode = report.result === 'pass' ? 0 : report.result === 'assertion-failure' ? 1 : 2;
}
