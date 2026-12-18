import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser, until } from './browser.mjs';
import { createFixture, checkRedaction } from './fixture.mjs';

const [build, output, mode] = process.argv.slice(2);
assert(build && output && ['before', 'after', 'red'].includes(mode), 'Usage: node frontend/parity/dashboard.mjs BUILD OUTPUT before|after|red');
await mkdir(output, { recursive: true });
const fixedNow = '2025-01-15T13:00:00.000Z';
const hours = Array.from({ length: 12 }, (_, i) => `${String(8 + i).padStart(2, '0')}:00`);
const amounts = [2, 1, 0, 3, 1, 4, 2, 0, 1, 2, 3, 1];
const counts = { open: 12345, pending: 63, closed: 274 };
const utc = t => `2025-01-15T${t}Z`;
const chartTickets = [utc('07:59:59.999'), ...hours.flatMap((h, i) =>
  Array.from({ length: amounts[i] }, (_, j) => utc(`${h.slice(0, 2)}:${j === 0 ? '00:00.000' : '59:59.999'}`))), utc('20:00:00.000')]
  .map((createdAt, i) => ({ id: i + 501, createdAt }));
const operators = [
  { name: 'Fixture Dispatch', email: 'dispatch@example.invalid', openTickets: 25, pendingTickets: 14, closedTickets: 83, totalTickets: 122, lastActive: utc('12:45:00.000'), lastMessageAt: utc('12:00:00.000') },
  { name: 'Fixture Intake', email: 'intake@example.invalid', openTickets: 8, pendingTickets: 0, closedTickets: 17, totalTickets: 25, lastMessageAt: '2025-01-14T13:00:00.000Z' },
  { name: 'Fixture International Dispatch and After-Hours Coordination', email: 'internationaldispatchandafterhourscoordination@example.invalid', openTickets: 0, pendingTickets: 6, closedTickets: 0, totalTickets: 6, lastActive: 'invalid', lastMessageAt: utc('12:30:00.000') },
  { name: 'Fixture Night Shift', email: '', openTickets: 0, pendingTickets: 0, closedTickets: 0, totalTickets: 0 },
].map((op, i) => ({ id: i + 301, ...op }));
const report = { fixedNow, browserTimezone: 'UTC', contracts: {}, geometry: {}, states: {}, diagnostics: {} };
const chartAmountByZone = {
  UTC: amounts,
  'Africa/Lagos': [1, 2, 1, 0, 3, 1, 4, 2, 0, 1, 2, 3],
};
const statusHeadings = ['In Service', 'Waiting', 'Closed'];
const chartSelector = 'main .recharts-wrapper';
const main = '#workspace-content';
const expectedLoading = ['Loading count…', 'Loading tickets for today…', 'Loading operator activity…'];
const expectedError = ['Could not load count.', 'Could not load tickets for today.', 'Could not load operator activity.'];
const metricRead = () => [...document.querySelectorAll('main h3, main dt')].slice(0, 3).map(el => Number(el.nextElementSibling.textContent.trim()));
const png = (browser, name, width, height) => browser.screenshot(join(output, `${name}.png`), width, height);

async function visit(label, role, scenario, run, { timezone = 'UTC', ...options } = {}) {
  const fixture = createFixture();
  let release;
  const held = new Promise(done => { release = done; });
  const original = fixture.rest;
  const arrivals = [], requests = [];
  const bearer = role === 'operator' ? 'synthetic-user' : 'synthetic-admin';
  const exactQueues = role === 'operator' ? '[11]' : '[11,12]';
  const statusQueries = Object.keys(counts).map(status => ({ status, showAll: 'true', queueIds: exactQueues, withUnreadMessages: 'false' }));
  fixture.rest = async (req, res, url) => {
    const path = url.pathname;
    const query = Object.fromEntries(url.searchParams);
    if (path !== '/dashboard/metrics' && !(path === '/tickets' && (query.date || query.status && !query.pageNumber))) return original(req, res, url);
    const valid = req.method === 'GET' && req.headers.authorization === `Bearer ${bearer}` && (path === '/dashboard/metrics'
      ? !url.search : query.date ? Object.keys(query).length === 1 && query.date === fixedNow
        : statusQueries.some(expected => Object.keys(expected).length === Object.keys(query).length && Object.entries(expected).every(([k, v]) => query[k] === v)));
    if (!valid) {
      fixture.unexpected.push({ path, error: 'dashboard request contract', keys: Object.keys(query), authenticated: req.headers.authorization === `Bearer ${bearer}` });
      return res.writeHead(400).end();
    }
    const key = path === '/dashboard/metrics' ? 'operators' : query.date ? 'chart' : query.status;
    arrivals.push(key);
    if (scenario === 'held-error') await held;
    const fails = scenario === 'held-error' && ['pending', 'chart', 'operators'].includes(key);
    const empty = scenario === 'empty';
    const body = fails ? { error: 'Fixture dashboard request failed' } : key === 'operators' ? { operators: empty ? [] : operators } : {
      tickets: !empty && key === 'chart' ? chartTickets : [], count: empty ? 0 : key === 'chart' ? 84 : counts[key], hasMore: !empty,
    };
    const status = fails ? 500 : 200;
    requests.push({ method: req.method, path, query, status, authorization: 'synthetic-bearer' });
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
  };
  const browser = await openBrowser(resolve(build), fixture, { fixedNow, autoCloseHours: 0, ...options });
  const { cdp, evaluate: page } = browser;
  const see = s => until(() => page(s => document.querySelector(s)?.checkVisibility(), s), s);
  const text = value => until(() => page((s, t) => document.querySelector(s)?.innerText.includes(t), main, value), value);
  const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const press = async (key, windowsVirtualKeyCode, modifiers = 0) => {
    const fields = { key, code: key, windowsVirtualKeyCode, modifiers };
    for (const type of ['rawKeyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, ...fields });
  };
  const theme = async dark => {
    await page(d => { const control = document.querySelector('header [role=switch]'); if (control.checked !== d) control.click(); }, dark);
    await until(() => page(d => getComputedStyle(document.documentElement).colorScheme === (d ? 'dark' : 'light') && (localStorage.getItem('darkMode') === 'true') === d, dark), 'persisted theme');
    await paint();
  };
  try {
    report.browser ??= (await cdp('Browser.getVersion')).product;
    await browser.viewport(options.browserZoom ? 1600 : 1366, options.browserZoom ? 1400 : 768);
    if (timezone !== 'UTC') await cdp('Emulation.setTimezoneOverride', { timezoneId: timezone });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.origin === ${JSON.stringify(browser.origin)}) window.Date.now = () => ${Date.parse(fixedNow)};` });
    await browser.navigate('/');
    await see('form button[type=submit]');
    const anonymous = await page(() => location.pathname);
    assert.equal(anonymous, '/login');
    assert.deepEqual(arrivals, []);
    for (const [name, value] of [['email', `${role}@fixture.invalid`], ['password', 'fixture-only-password']]) {
      await page(name => document.querySelector(`input[name=${name}]`).focus(), name);
      await cdp('Input.insertText', { text: value });
    }
    await page(() => document.querySelector('form button[type=submit]').click());
    await until(() => page(() => location.pathname === '/tickets'), 'post-login Inbox');
    await see('#workspace-navigation a[href="/"]');
    await until(() => fixture.requests.some(row => row.query.withUnreadMessages === 'true') && fixture.rooms().some(rooms => rooms.includes('open')), 'Inbox list and notification ready');
    await page(() => document.querySelector('#workspace-navigation a[href="/"]').click());
    await until(() => page(() => location.pathname === '/'), 'dashboard landing');
    await see('main h2');
    await until(() => {
      assert.deepEqual(fixture.unexpected, []);
      return arrivals.length >= 5;
    }, `one metrics request and four ticket queries (${label})`);
    assert.deepEqual(arrivals, ['operators', 'chart', 'open', 'pending', 'closed']);
    const waitCompleted = () => until(() => requests.length >= 5, 'all dashboard responses');
    await run({ browser, page, cdp, see, text, paint, press, theme, release, waitCompleted, timezone, traceLength: () => [fixture.requests.length, requests.length, fixture.socket.length] });
    assert.deepEqual(arrivals, ['operators', 'chart', 'open', 'pending', 'closed']);
    assert.deepEqual(fixture.unexpected, []);
    assert.deepEqual([...browser.blockedPage], []);
    assert(browser.fault.every(f => f === 'Fetch.continueRequest: Invalid InterceptionId.'));
    assert(![...browser.errors.keys()].some(key => key.startsWith('uncaught:')));
    checkRedaction(fixture);
    report.contracts[label] = { anonymous, timezone, arrivals, dashboard: requests, rest: fixture.requests, socket: fixture.socket };
    report.diagnostics[label] = { console: [...browser.errors].map(([message, count]) => [message.replaceAll(browser.origin, '[fixture]'), count]), cancelledInterceptions: browser.fault.length };
  } catch (error) {
    report.diagnostics[label] = { arrivals: [...arrivals], requests: [...requests], rest: [...fixture.requests], socket: [...fixture.socket], unexpected: fixture.unexpected, faults: browser.fault, console: [...browser.errors] };
    throw error;
  } finally {
    release();
    await browser.close();
  }
}

async function settled({ page, see, waitCompleted, timezone }) {
  await waitCompleted();
  await see('main table tbody tr:last-child');
  await until(() => page(metricRead).then(values => values[0] === counts.open), 'rendered ticket count');
  await until(() => page(() => document.querySelector('main table tbody tr')?.textContent.includes('Fixture Dispatch')), 'ordered operators');
  await until(() => page(s => {
    const paths = [...document.querySelectorAll(`${s} .recharts-bar-rectangle path`)];
    return paths.length === 10 && paths.every(path => path.getBBox().height > 0);
  }, chartSelector), 'hourly bars');
  if (mode === 'before') await delay(1600);
  const result = await page((s, headings) => {
    const chart = document.querySelector(s);
    const y = [...chart.querySelectorAll('.recharts-yAxis .recharts-cartesian-axis-tick-value')].slice(0, 2);
    const tickStep = (Number(y[0].getAttribute('y')) - Number(y[1].getAttribute('y'))) / (+y[1].textContent - +y[0].textContent);
    const groups = [...chart.querySelectorAll('.recharts-bar-rectangle')];
    return {
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      chartTitle: document.querySelector('main h2').textContent.trim(),
      metricLabels: [...document.querySelectorAll('main h3, main dt')].slice(0, 3).map(el => el.textContent.trim()),
      filterControls: [...document.querySelectorAll('main input, main select, main button')].length,
      amounts: groups.map(el => Math.round((el.querySelector('path')?.getBBox().height ?? 0) / tickStep)),
      rows: [...document.querySelectorAll('main table tbody tr')].map((tr, i) => {
        const cells = [...tr.cells];
        return { name: cells[0].textContent.includes(headings[i][0]), email: cells[0].textContent.includes(headings[i][1]), values: cells.slice(1).map(el => el.textContent.trim()) };
      }),
    };
  }, chartSelector, operators.map(op => [op.name, op.email]));
  result.counts = await page(metricRead);
  assert.deepEqual(result.metricLabels, statusHeadings);
  assert.deepEqual(result.counts, Object.values(counts));
  assert.equal(result.filterControls, 0);
  assert.equal(result.chartTitle, `Tickets today: ${chartTickets.length}`);
  assert.equal(result.timezone, timezone);
  assert.deepEqual(result.amounts, chartAmountByZone[timezone]);
  assert.deepEqual(result.rows.map(row => row.values), [
    ['25', '14', '83', '122', '15 menit yang lalu'],
    ['8', '0', '17', '25', timezone === 'UTC' ? '14 Jan 13:00' : '14 Jan 14:00'],
    ['0', '6', '0', '6', '—'], ['0', '0', '0', '0', '—'],
  ]);
  assert(result.rows.every(row => row.name && row.email));
  if (mode === 'after') assert.equal(await page(() => document.querySelector('main table tbody tr:last-child small').textContent), '—');
  return result;
}

const luminance = color => color.match(/[\d.]+/g).slice(0, 3).map(n => Number(n) / 255)
  .reduce((sum, v, i) => sum + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const values = [luminance(a), luminance(b)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
};
async function geometry(page) {
  const result = await page(s => {
    const main = document.querySelector('#workspace-content');
    const table = main.querySelector('table');
    const wrapper = table.parentElement;
    const rect = el => { const { x, y, width, height } = el.getBoundingClientRect(); return { x, y, width, height }; };
    const sample = (el, property = 'color') => {
      const style = getComputedStyle(el);
      let bg = el;
      while (getComputedStyle(bg).backgroundColor === 'rgba(0, 0, 0, 0)') bg = bg.parentElement;
      return { fg: style[property], bg: getComputedStyle(bg).backgroundColor, font: style.fontSize, ...rect(el) };
    };
    const axis = [...document.querySelectorAll(`${s} .recharts-xAxis .recharts-cartesian-axis-tick-value`)];
    const boxes = axis.map(rect);
    return { viewport: [innerWidth, innerHeight], dpr: devicePixelRatio, theme: getComputedStyle(document.documentElement).colorScheme,
      documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, mainOverflow: main.scrollWidth - main.clientWidth,
      tableOverflow: wrapper.scrollWidth - wrapper.clientWidth, chart: rect(document.querySelector(s)),
      hours: axis.map(el => el.textContent), tickCollision: boxes.some((box, i) => i > 0 && boxes[i - 1].x + boxes[i - 1].width > box.x),
      longText: [...table.tBodies[0].rows[2].cells[0].querySelectorAll('p, span, strong, small')].filter(el => !el.children.length).map(el => ({ ...rect(el), overflow: el.scrollWidth - el.clientWidth })),
      samples: Object.fromEntries(Object.entries({ heading: main.querySelector('h2'), status: main.querySelector('dt, h3'), numeric: main.querySelector('dd, h1'), operator: table.tBodies[0].rows[0].cells[0].querySelector('strong, p'), email: table.tBodies[0].rows[0].cells[0].querySelector('small, .MuiTypography-caption'), column: table.tHead.rows[0].cells[0], lastActive: table.tBodies[0].rows[0].cells[5].firstElementChild ?? table.tBodies[0].rows[0].cells[5] })
        .map(([key, el]) => [key, sample(el)]).concat([['axis', sample(axis[0], 'fill')], ['bar', sample(main.querySelector(`${s} .recharts-bar-rectangle path`), 'fill')]])),
    };
  }, chartSelector);
  for (const value of Object.values(result.samples)) value.contrast = contrast(value.fg, value.bg);
  if (mode === 'after') {
    assert.equal(result.documentOverflow, 0);
    assert.equal(result.mainOverflow, 0);
    assert(!result.tickCollision, `hour labels overlap at ${result.viewport.join('x')}`);
    assert(result.longText.length >= 2 && result.longText.every(value => value.overflow <= 0));
    for (const [name, value] of Object.entries(result.samples)) assert(value.contrast >= (name === 'bar' ? 3 : 4.5), `${name} contrast ${value.contrast}`);
  }
  return result;
}

try {
  if (mode !== 'red') {
    await visit('operator', 'operator', 'populated', async session => {
      const { browser, page, paint, press, theme, traceLength, cdp } = session;
      report.states.operator = await settled(session);
      const initial = traceLength();
      for (const dark of [false, true]) {
        await theme(dark);
        for (const [size, w, h] of [['desktop', 1600, 1000], ['laptop', 1366, 768], ['tablet', 820, 1000], ['phone', 390, 844], ['narrow', 320, 740], ['compact-edge', 767, 900], ['wide-edge', 768, 900]]) {
          const name = `${size}-${dark ? 'dark' : 'light'}`;
          await browser.viewport(w, h);
          await paint();
          report.geometry[name] = await geometry(page);
          if (['desktop', 'laptop', 'phone', 'narrow'].includes(size)) {
            await png(browser, name, w, h);
            if (w <= 390) {
              await page(() => document.querySelector('main table').scrollIntoView({ block: 'start', inline: 'nearest' }));
              await paint();
              await png(browser, `${name}-table`, w, h);
              await page(() => { document.querySelector('#workspace-content').scrollTop = 0; });
            }
          }
        }
      }
      await browser.viewport(320, 740);
      await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await theme(false);
      await page(s => document.querySelector(s).focus(), main);
      const tableFocused = () => page(() => document.activeElement.matches('main [role=region][tabindex="0"]'));
      for (let i = 0; i < 12; i++) {
        await press('Tab', 9);
        await paint();
        if (await tableFocused()) break;
      }
      const focus = await page(() => {
        const el = document.activeElement, style = getComputedStyle(el);
        return { table: el.contains(document.querySelector('main table')), tag: el.tagName, name: el.getAttribute('aria-labelledby'), visible: el.matches(':focus-visible'), color: style.outlineColor, width: style.outlineWidth, background: getComputedStyle(document.querySelector('main table').parentElement.parentElement).backgroundColor, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
      });
      report.states.keyboard = focus;
      if (mode === 'after') {
        assert(focus.table && focus.visible && focus.width === '2px' && focus.reduced, JSON.stringify(focus));
        focus.contrast = contrast(focus.color, focus.background);
        assert(focus.contrast >= 3);
        await png(browser, 'narrow-keyboard-reduced', 320, 740);
        await press('ArrowRight', 39);
        await until(() => page(() => document.activeElement.scrollLeft > 0), 'table scrolls with keyboard');
        focus.keyboardScroll = await page(() => document.activeElement.scrollLeft);
        const endState = () => page(() => {
          const el = document.activeElement;
          const end = el.querySelector('thead th:last-child').getBoundingClientRect();
          return { scrollLeft: el.scrollLeft, max: el.scrollWidth - el.clientWidth,
            lastColumnVisible: end.left >= el.getBoundingClientRect().left && end.right <= el.getBoundingClientRect().right + 1 };
        });
        for (let i = 0; i < 16; i++) {
          const state = await endState();
          if (state.scrollLeft >= state.max - 1) break;
          await press('ArrowRight', 39);
          await paint();
        }
        focus.end = await until(async () => {
          const state = await endState();
          if (state.lastColumnVisible && state.scrollLeft >= state.max - 1) return state;
        }, 'last operator column fully visible after keyboard scroll');
        await png(browser, 'narrow-keyboard-last-column', 320, 740);
        await press('Tab', 9, 8);
        assert(await page(() => !document.activeElement.contains(document.querySelector('main table')) || !document.activeElement.matches('[role=region]')), 'Shift+Tab exits the table');
      }
      await delay(600);
      assert.deepEqual(traceLength(), initial, 'theme, reflow, focus and motion generate no traffic');
      report.states.layoutOnly = { rest: [], dashboard: [], socket: [] };
    });
    await visit('admin-zoom', 'admin', 'populated', async session => {
      const { browser, page, paint } = session;
      report.states.admin = await settled(session);
      await browser.viewport(640, 1220);
      await paint();
      const result = await geometry(page);
      assert.equal(result.dpr, 2);
      assert.equal(result.viewport[0], 320);
      report.geometry.zoom200 = result;
      await png(browser, 'zoom200-light', 640, 1220);
    }, { browserZoom: 2, timezone: 'Africa/Lagos' });
    await visit('empty', 'operator', 'empty', async ({ browser, page, paint, text, waitCompleted }) => {
      await waitCompleted();
      if (mode === 'after') for (const copy of ['No tickets created today.', 'No operator activity to display.']) await text(copy);
      else await until(() => page(() => document.querySelector('main table tbody')?.rows.length === 0), 'empty baseline table');
      assert.deepEqual(await page(metricRead), [0, 0, 0]);
      report.states.empty = { counts: [0, 0, 0], chart: await page(s => !!document.querySelector(s), chartSelector), tableRows: await page(() => document.querySelectorAll('main table tbody tr').length) };
      await paint();
      await png(browser, 'empty-light', 1366, 768);
    });
  }
  await visit('held-error', 'operator', 'held-error', async ({ browser, page, paint, see, text, release, waitCompleted }) => {
    const readState = () => page((s, loading, error) => {
      const value = document.querySelector(s).innerText;
      return { loading: loading.map(t => value.includes(t)), errors: error.map(t => value.includes(t)), chartShowsZero: value.includes('Tickets today: 0') };
    }, main, expectedLoading, expectedError);
    if (mode === 'after') for (const copy of expectedLoading) await text(copy);
    await paint();
    const loading = await readState();
    if (mode === 'red') assert.deepEqual(loading.loading, [true, true, true], 'Held requests must say what is loading instead of showing zero.');
    await png(browser, 'loading-light', 1366, 768);
    release();
    await waitCompleted();
    await see('.Toastify__toast');
    if (mode === 'after') for (const copy of expectedError) await text(copy);
    await paint();
    report.states.heldError = { loading, error: await readState(), toast: true };
    if (mode === 'after') {
      assert.deepEqual(report.states.heldError.error.loading, [false, false, false]);
      assert.equal(report.states.heldError.error.chartShowsZero, false);
      assert.deepEqual(await page(() => [...document.querySelectorAll('main dd')].map(el => el.textContent.trim())), ['12345', expectedError[0], '274'], 'unaffected counts still render');
    }
    await png(browser, 'error-light', 1366, 768);
  });
  console.log(`pass: dashboard ${mode}; ${Object.keys(report.contracts).length} sessions, ${Object.keys(report.geometry).length} geometry samples`);
} catch (error) {
  report.failure = error.message;
  throw error;
} finally {
  await writeFile(join(output, 'dashboard.json'), JSON.stringify(report, null, 2) + '\n');
}
