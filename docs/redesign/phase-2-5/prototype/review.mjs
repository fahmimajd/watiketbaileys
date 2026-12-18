// Run from any directory: node docs/redesign/phase-2-5/prototype/review.mjs
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { openBrowser, until } from '../../../../frontend/parity/browser.mjs';

const root = fileURLToPath(new URL('./', import.meta.url));
const output = join(root, '../../phase-2-5b');
const unexpected = [];
const browser = await openBrowser(root, {
  unexpected, drop() {},
  rest(req, res, url) { unexpected.push(`${req.method} ${url.pathname}`); res.writeHead(403).end(); },
  upgrade(req, socket) { unexpected.push(req.url); socket.destroy(); },
});
const { evaluate: page, cdp, viewport } = browser;
const assets = new Set(['/styles.css', '/app.js', '/icons.svg', '/sapuan.svg', '/fixture-photo.svg', '/marks.css', '/cabang.svg', '/iris.svg']);
const nonAsset = [];
async function checkRequests() {
  const entries = await page(() => performance.getEntries().filter(entry => ['navigation', 'resource'].includes(entry.entryType)).map(({ name, entryType, initiatorType }) => ({ name, entryType, initiatorType })));
  for (const { name, entryType, initiatorType } of entries) {
    if (name === 'about:blank' && entryType === 'navigation') continue;
    const { origin, pathname, search } = new URL(name);
    if (origin !== browser.origin || !(entryType === 'navigation' ? ['/', '/marks.html'].includes(pathname) : !search && assets.has(pathname) && ['link', 'css', 'script', 'img', 'other'].includes(initiatorType))) nonAsset.push({ pathname, entryType, initiatorType });
  }
}
const report = { browser: (await cdp('Browser.getVersion')).product, screenshots: {}, contrast: {}, exercised: [] };
const get = (selector, property = 'textContent') => page((s, p) => document.querySelector(s)?.[p], selector, property);
const action = name => `[data-action="${name}"]`;
const click = async selector => {
  const point = await page(s => {
    const el = [...document.querySelectorAll(s)].find(item => item.checkVisibility());
    if (!el) return null;
    el.scrollIntoView({ block: 'nearest' });
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  }, selector);
  assert(point, selector);
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
};
const key = async name => {
  const code = { Tab: 9, Enter: 13, Escape: 27, ArrowRight: 39, End: 35 }[name];
  const down = name === 'Enter' ? { type: 'keyDown', text: '\r' } : { type: 'rawKeyDown' };
  await cdp('Input.dispatchKeyEvent', { key: name, code: name, windowsVirtualKeyCode: code, ...down });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code });
};
const stageFiles = (...names) => page(names => {
  const el = document.querySelector('#attachment'), data = new DataTransfer();
  for (const name of names) data.items.add(new File(['synthetic'], name));
  el.files = data.files;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}, names);
const quote = async index => {
  await click(action(`message:${index}`));
  await click(action('quote'));
};
const idle = () => until(() => get('#compose', 'ariaBusy').then(value => value === 'false'), 'composer idle');
const visible = selector => page(s => [...document.querySelectorAll(s)].some(el => el.checkVisibility()), selector);
const tap = async selector => {
  const point = await page(s => {
    const r = document.querySelector(s).getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, selector);
  await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const set = (selector, value) => page((s, v) => {
  const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true }));
}, selector, value);
const focusIs = selector => until(() => page(s => document.activeElement.matches(s), selector), selector);
const openAccount = () => click(action('profile'));
const waitExit = () => until(() => get('#thread-title').then(value => value === undefined), 'thread closed');
const checkAction = async (id, title) => assert.equal(await get(action(id), 'ariaLabel'), title);
const closeByEscape = key.bind(null, 'Escape');
const buttonCount = async () => page(() => document.querySelectorAll('.message').length);
const noAction = async id => assert.equal(await visible(action(id)), false);
const modalIdle = () => until(() => get('#operation form', 'ariaBusy').then(value => value === 'false'), 'dialog idle');
const confirm = () => click('#operation form [type=submit]');
const pressWithShift = async () => {
  for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, modifiers: 8, ...(type === 'keyDown' ? { text: '\r' } : {}) });
};
const input = (selector, value) => page((s, v) => {
  const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true }));
}, selector, value);
const go = async (width, height, path = '') => {
  await checkRequests();
  const before = await page(() => performance.timeOrigin);
  await viewport(width, height);
  await browser.navigate('/' + path);
  await until(() => page(t => performance.timeOrigin !== t && !!document.querySelector('main'), before), 'prototype document');
  await page(() => Promise.all([document.fonts.ready, new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))]));
  if (path !== 'marks.html') assert.match(await page(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]').content), /(?:^|; )connect-src 'none';.*; form-action 'none'$/);
};
const geometry = () => page(() => {
  const rect = selector => {
    const el = document.querySelector(selector);
    if (!el?.checkVisibility()) return null;
    const { x, y, width, height, bottom } = el.getBoundingClientRect();
    return { x, y, width, height, bottom, overflow: el.scrollWidth - el.clientWidth };
  };
  const list = rect('.ticket-scroll');
  return { width: innerWidth, height: innerHeight, documentWidth: document.documentElement.scrollWidth,
    nav: rect('.sidebar'), header: rect('.inbox-head'), list, row: rect('.ticket'), avatar: rect('.ticket .avatar'),
    count: list && [...document.querySelectorAll('.ticket')].filter(el => { const r = el.getBoundingClientRect(); return r.top >= list.y && r.bottom <= list.bottom; }).length,
    conversation: rect('.conversation'), transcript: rect('.transcript'), composer: rect('.composer'),
    threadInner: rect('.thread-inner'),
    inspector: rect('.inspector') || rect('#contact-drawer[open]'), login: rect('.login-panel'),
    outside: [...document.querySelectorAll('button, input:not([type=file]), textarea, select')].filter(el => el.checkVisibility() && el.getBoundingClientRect().right > innerWidth + 1).map(el => el.outerHTML.slice(0, 120)),
  };
});
const layout = async () => {
  const data = await geometry();
  assert.equal(data.documentWidth, data.width);
  assert.deepEqual(data.outside, []);
  for (const box of [data.list, data.transcript, data.composer]) if (box) assert(box.overflow <= 1);
  return data;
};
const capture = async name => {
  const data = await layout();
  await browser.screenshot(join(output, `${name}.png`), data.width, data.height);
  report.screenshots[name] = data;
};
const record = (...items) => report.exercised.push(...items);
const checkContrast = async theme => {
  report.contrast[theme] = await page(() => {
    const style = getComputedStyle(document.documentElement);
    const luminance = token => {
      const hex = style.getPropertyValue(`--${token}`).trim();
      const rgb = hex.length === 4 ? [...hex.slice(1)].map(x => x + x) : hex.slice(1).match(/../g);
      const [r,g,b] = rgb.map(x => { const c = parseInt(x,16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
      return .2126*r + .7152*g + .0722*b;
    };
    const pairs = [...['surface','canvas','sidebar','hover','selected'].flatMap(bg => [['fg',bg,4.5],['muted',bg,4.5],['accent',bg,3]]),
      ['fg','out',4.5],['fg','avatar',4.5],['on-accent','accent',4.5],['control','surface',3],['control','canvas',3],['danger','surface',3]];
    return pairs.map(([fg,bg,min]) => {
      const [hi,lo] = [luminance(fg),luminance(bg)].sort((a,b) => b-a);
      return { fg,bg,min,ratio:(hi+.05)/(lo+.05) };
    });
  });
  for (const p of report.contrast[theme]) assert(p.ratio >= p.min, `${theme}: ${p.fg}/${p.bg} ${p.ratio}`);
};

try {
  await mkdir(output, { recursive: true });
  for (const [width,height,screen] of [[1366,768,'laptop'],[1920,1080,'desktop']]) {
    for (const theme of ['light','dark']) {
      await go(width,height,`?theme=${theme}`);
      if (screen === 'laptop') await checkContrast(theme);
      await capture(`${screen}-${theme}`);
      if (screen === 'laptop') assert(report.screenshots[`${screen}-${theme}`].count >= 10);
      assert((await geometry()).conversation.width > 600);
      if (screen === 'desktop') assert.equal((await geometry()).threadInner.width, 1000);
      await click(action('nav'));
      await capture(`${screen}-${theme}-collapsed`);
      await click(action('nav'));
      await click(action('inspector'));
      await capture(`${screen}-${theme}-inspector`);
      await key('Escape');
      await focusIs(action('inspector'));
      assert.equal(await get(screen === 'desktop' ? '.inspector' : '#contact-drawer[open]'), undefined);
    }
  }
  record('expanded/collapsed navigation','compact heading','neutral and outgoing bubbles','tight transcript','integrated composer','contact inspector');
  await go(1366,768);
  await click(action('theme'));
  assert.equal(await page(() => document.documentElement.dataset.theme), 'dark');
  await click(action('theme'));
  assert.equal(await page(() => document.documentElement.dataset.theme), 'light');
  record('both switchable themes');
  assert.match(await get('#tab-active'), /15/);
  assert.match(await get('#tab-queue'), /2/);
  assert.equal(await get('[data-ticket="101"] .avatar'), 'RW');
  assert.match(await get('[data-ticket="102"] .unread-count'), /3/);
  const hovered = await page(() => {
    const el = document.querySelector('[data-ticket="102"]'), r = el.getBoundingClientRect();
    return { x: r.x + 5, y: r.y + 5, before: getComputedStyle(el).backgroundColor };
  });
  await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hovered.x, y: hovered.y });
  assert.notEqual(await page(() => getComputedStyle(document.querySelector('[data-ticket="102"]')).backgroundColor), hovered.before);
  await click('[data-ticket="102"]');
  assert.equal(await page(() => document.querySelector('[aria-current="true"]').dataset.ticket), '102');
  assert.equal(await get('[data-ticket="102"] .unread-count'), undefined);
  await key('Tab');
  assert(await page(() => document.activeElement.matches('.ticket:focus-visible') && getComputedStyle(document.activeElement).outlineWidth === '2px'));
  record('selection/unread/hover/keyboard focus','consistent initials');
  await click('#tab-active');
  await key('ArrowRight');
  assert.equal(await page(() => document.activeElement.id), 'tab-queue');
  assert.equal(await get('#shown-count'), '2 percakapan');
  await key('ArrowRight');
  assert.match(await get('.ticket'), /Rina Astuti/);
  await click('.ticket');
  assert.match(await get('.composer'), /sudah selesai/);
  assert(await get('#message', 'disabled'));
  await click('[data-area="dashboard"]');
  await click('[data-area="tickets"]');
  assert.equal(await page(() => document.activeElement.id), 'tab-resolved');
  await click('#tab-queue');
  assert.equal(await get('[data-ticket="116"]'), undefined);
  await click(action('accept:116'));
  await until(() => get('#thread-title').then(value => /Indah/.test(value)), 'row accepted');
  assert.match(await get('#thread-title'), /Indah/);
  await click(action('resolve'));
  await waitExit();
  await click('#tab-resolved');
  await click('[data-ticket="116"]');
  assert.match(await get('.composer'), /sudah selesai/);
  await click(action('reopen'));
  await until(() => get('#message', 'disabled').then(value => value === false), 'thread reopened');
  assert.match(await get('#thread-title'), /Indah/);
  record('pending row Accept, Resolve exits and Reopen stays');
  await click('#tab-search');
  assert.match(await get('.list-state'), /Cari percakapan/);
  await input('#search-tickets', 'urat pindah');
  assert.match(await get('.ticket'), /Ratri/);
  await noAction('new');
  assert.equal(await get('#show-all'), undefined);
  await input('#search-tickets', 'domisili');
  assert.match(await get('.ticket'), /Ratri Wulandari/);
  await input('#search-tickets', 'no match');
  assert.match(await get('.list-state'), /Tidak ada hasil/);
  await input('#search-tickets', '');
  await focusIs('#tab-active');
  assert.equal(await get('#search-tickets'), undefined);
  await click('#show-all');
  assert.equal(await get('#shown-count'), '9 percakapan');
  await click('#queue-filter');
  await click('#operation input[value="Administrasi"]');
  await click('#operation input[value="Informasi"]');
  await closeByEscape();
  await focusIs('#queue-filter');
  assert.equal(await get('#shown-count'), '4 percakapan');
  await click('#show-all');
  assert.equal(await get('#shown-count'), '4 percakapan');
  record('search body and scoped multi-queue filtering');

  await go(1366,768,'?send=error&sign=on');
  assert.match(await get('#thread-title'), /Ratri/);
  await quote(6);
  assert.match(await get('#staged'), /Kutipan.*saya siapkan/s);
  await input('#message','Berkas contoh sudah diterima.');
  await stageFiles('Contoh-uji.pdf', 'Peta.txt');
  await capture('laptop-light-composer');
  await click('#staged [data-file]');
  await capture('quote-attachment-preview');
  assert.match(await get('#preview'), /Contoh-uji\.pdf/);
  await closeByEscape();
  await focusIs('#staged [data-file]');
  await click('#compose .send');
  assert.equal(await get('#compose', 'ariaBusy'), 'true');
  await idle();
  assert.match(await get('#toast'), /tidak terkirim/);
  await click('#compose .send');
  await idle();
  assert.match(await get('.message:last-child'), /Peta\.txt/);
  assert.equal(await get('.message:last-child blockquote'), undefined);
  assert.equal(await get('.message:last-child .signature'), undefined);
  assert.match(await get('#message','value'), /Berkas contoh/);
  assert.match(await get('#staged'), /Kutipan/);
  await key('Enter');
  await idle();
  assert.match(await get('.message:last-child .signature'), /Dina Lestari/);
  assert.match(await get('.message:last-child blockquote'), /siapkan dokumennya/);
  assert.equal(await get('[data-ticket="101"] time'), '10:43');
  assert.equal(await get('#message','value'), '');
  await click(action('toast-close'));
  await quote(6);
  await click(action('remove-quote'));
  assert.equal(await get('#staged'), '');
  record('separate quoted text and multi-file send, preview, busy and retry');

  await input('#message', 'Berkas contoh sudah diterima lagi.');
  await page(() => {
    document.querySelector('#compose').requestSubmit();
    document.querySelector('#transcript [data-file]').click();
  });
  await idle();
  assert(await get('#preview', 'open'));
  await closeByEscape();
  await focusIs('#transcript [data-file]');
  assert.match(await get('.message:last-child'), /Berkas contoh/);
  record('reply completion preserves attachment preview and return focus');

  await click('[data-ticket="115"]');
  const address = 'Jalan Pahlawan 12\nKebumen, Jawa Tengah';
  await input('#message', address);
  await click('#compose .send');
  await idle();
  assert.equal(await get('.message:last-child .bubble p', 'innerText'), address);
  assert.equal(await page(() => document.querySelector('.ticket').dataset.ticket), '115');
  await quote(1);
  assert.equal(await get('#staged small', 'innerText'), address);
  await input('#message', 'Alamat tercatat.');
  await click('#compose .send');
  await idle();
  assert.equal(await get('.message:last-child blockquote', 'innerText'), address);
  record('multiline replies and Inbox order');

  for (const kind of ['empty','loading','error']) {
    await go(1366,768,`?state=${kind}`);
    assert.match(await get('#ticket-results'), {empty:/Belum ada/,loading:/Memuat/,error:/gagal dimuat/}[kind]);
    await capture(`state-${kind}`);
    if (kind === 'error') {
      await click(action('toast-close'));
      await click(action('retry'));
      await key('Tab');
      await focusIs('#queue-filter');
      await until(() => page(() => !!document.querySelector('.ticket')), 'list retry');
      await focusIs('#queue-filter');
      assert.equal(await get('#tab-active .count'), '15');
    }
  }
  record('empty/loading/error list states');
  await go(320,640,'?state=error');
  await layout();
  assert(await page(() => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    return rect('.inbox').bottom <= rect('#toast').top && rect('#toast').bottom <= innerHeight;
  }));
  await click('#tab-queue');
  assert.equal(await get('#tab-queue','ariaSelected'), 'true');
  record('phone notice leaves Inbox controls available');
  for (const [width,height] of [[320,640],[390,844],[768,900],[860,900],[1024,768],[1479,900],[1480,900]]) {
    for (const theme of (width <= 390 ? ['light','dark'] : ['light'])) {
      await go(width,height,`?theme=${theme}`);
      await layout();
      if (width <= 390) {
        await capture(`phone-${width}-${theme}-inbox`);
        await click(action('drawer')); assert(await get('#drawer','open'));
        await key('Escape');
        await until(() => page(() => document.activeElement.dataset.action === 'drawer'), 'menu focus restored');
      }
      await click('[data-ticket="101"]');
      await layout();
      if (width <= 390) {
        assert.equal(await get('.inbox','offsetWidth'), 0);
        await capture(`phone-${width}-${theme}-conversation`);
        await click(action('inspector'));
        if (width === 390) await capture(`phone-${width}-${theme}-inspector`);
        await key('Escape');
        await until(() => page(() => document.activeElement.dataset.action === 'inspector'), 'contact drawer focus restored');
        await click(action('back'));
        assert.equal(await page(() => document.activeElement.dataset.ticket), '101');
      }
    }
  }
  record('one-pane phone inbox/conversation and return focus');
  await go(1920,1080);
  await click(action('inspector'));
  await viewport(390,844);
  await until(() => get('#contact-drawer','open'), 'inline inspector becomes modal');
  await layout();
  await key('Escape');
  await until(() => page(() => document.activeElement.dataset.action === 'inspector'), 'inspector focus after live resize');
  record('inspector reflow with focus');
  await go(1366,768);
  await click('#transcript [data-file]');
  await until(() => get('#preview','open'), 'attachment preview opens');
  await viewport(390,844);
  await until(() => page(() => document.querySelector('.conversation').checkVisibility()), 'conversation stays visible under preview');
  await layout();
  await key('Escape');
  await until(() => page(() => document.activeElement.matches('#transcript [data-file]')), 'preview opener restored after live resize');
  record('attachment preview reflow with focus');
  for (const theme of ['light','dark']) {
    await go(1366,768,`?view=login&theme=${theme}`);
    await capture(`login-${theme}`);
    await click('#login-form .send');
    assert(await get('.inbox h1'));
    await go(390,844,`?view=login&theme=${theme}`);
    await capture(`phone-390-login-${theme}`);
  }
  await go(320,640,'?view=conversation');
  await input('#message', 'dokumen '.repeat(300));
  await click('#compose .send');
  await idle();
  await quote(7);
  await layout();
  assert((await geometry()).transcript.height > 200);
  record('long quote keeps a usable transcript');
  record('login concept');
  await go(390,844,'?role=operator');
  await click(action('drawer'));
  assert.deepEqual(await page(() => [...document.querySelectorAll('#drawer [data-area]')].map(el => el.dataset.area)), ['dashboard','connections','tickets','contacts','quickAnswers']);
  await click(`#drawer ${action('theme')}`);
  assert.equal(await page(() => document.documentElement.dataset.theme), 'dark');
  await key('Escape');
  await until(() => page(() => document.activeElement.dataset.action === 'drawer'), 'menu opener after theme change');
  assert.equal(await page(async () => {
    const favicon = new Image();
    favicon.src = document.querySelector('link[rel="icon"]').href;
    await favicon.decode();
    return new URL(favicon.src).pathname;
  }), '/sapuan.svg');
  record('operator navigation and drawer theme focus');
  await go(1366,768,'?ticket=116&ticketAction=error');
  await capture('pending-accept');
  await checkAction('accept', 'Ambil percakapan');
  assert(await get('#message','disabled'));
  await noAction('resolve');
  await noAction('transfer');
  await page(() => {
    document.querySelector('[data-action="accept"]').click();
    document.querySelector('[data-action="nav"]').click();
  });
  await until(() => get('#toast').then(text => /gagal/.test(text)), 'ticket failure');
  assert(await get('#message','disabled'));
  assert.equal(await get(action('accept'), 'disabled'), false);
  await click(action('accept'));
  await until(() => get('#message', 'disabled').then(value => value === false), 'header accepted');
  assert.equal(await get('#message','disabled'), false);
  await click(action('return'));
  await waitExit();
  await click('#tab-queue');
  assert.match(await get('.tickets'), /Indah Pertiwi/);
  await go(1366,768,'?ticket=118');
  await capture('resolved-actions');
  await checkAction('reopen', 'Buka kembali');
  await noAction('resolve');
  await noAction('transfer');
  record('header Accept error/retry and Return to queue');

  await go(1366,768);
  await click('[data-area="dashboard"]');
  await click(action('notifications'));
  await click('#operation ' + action('accept:116'));
  await until(() => get('#thread-title').then(text => /Indah/.test(text)), 'dashboard notification opens workspace');
  await focusIs('#thread-title');
  await page(() => {
    document.querySelector('[data-action="resolve"]').click();
    document.querySelector('[data-ticket="101"]').click();
    document.querySelector('.sidebar [data-action="profile"]').click();
  });
  await until(() => get('#toast').then(text => /diselesaikan/.test(text)), 'previous thread resolved');
  assert.match(await get('#thread-title'), /Ratri/);
  assert.match(await get('#operation[open]'), /Edit profil/);
  await closeByEscape();
  await focusIs('.sidebar ' + action('profile'));
  await click('#tab-resolved');
  assert.match(await get('#ticket-results'), /Indah/);
  record('dashboard notification acceptance and non-disruptive delayed ticket completion');

  await go(1366,768,'?ticketAction=error');
  const messageGeometry = () => page(() => {
    const button = document.querySelector('[data-action="message:6"]');
    return [button, button.closest('.message')].map(el => el.getBoundingClientRect().toJSON());
  });
  const baseline = await messageGeometry();
  const { x, y, width, height } = baseline[0];
  await cdp('Input.dispatchMouseEvent', {type:'mouseMoved', x:x + width / 2, y:y + height / 2});
  assert(await page(() => document.querySelector('[data-action="message:6"]').matches(':hover')));
  assert.deepEqual(await messageGeometry(), baseline);
  await page(() => document.querySelector('[data-action="message:6"]').focus({preventScroll:true}));
  assert.deepEqual(await messageGeometry(), baseline);
  record('message-action geometry across hover and focus');
  await checkAction('resolve','Selesaikan');
  await checkAction('return','Kembalikan');
  await checkAction('transfer','Alihkan');
  await click(action('transfer'));
  await set('#assignee', 'Sari');
  assert.deepEqual(await page(() => [...document.querySelector('#transfer-queue').options].map(o => o.value)), ['', 'Informasi', 'Administrasi']);
  await set('#transfer-queue', 'Informasi');
  await capture('transfer');
  await closeByEscape();
  await focusIs(action('transfer'));
  await click(action('transfer'));
  await set('#assignee', 'Sari');
  await set('#transfer-queue', 'Informasi');
  await set('#transfer-connection', 'WhatsApp Cadangan');
  await confirm();
  await modalIdle();
  assert.match(await get('#operation [role=alert]'), /gagal/);
  assert.equal(await get('#assignee','value'),'Sari');
  await confirm();
  await waitExit();
  await click('[data-ticket="101"]');
  assert.match(await get('.thread-title'), /Informasi.*Sari.*WhatsApp Cadangan/s);
  await click(action('ticket-more'));
  await click(action('delete-ticket'));
  await closeByEscape();
  await focusIs(action('ticket-more'));
  assert(await get('[data-ticket="101"]'));
  await click(action('ticket-more'));
  await click(action('delete-ticket'));
  await confirm();
  await waitExit();
  assert.equal(await get('[data-ticket="101"]'), undefined);
  await go(1366,768,'?role=operator');
  assert.equal(await get('#show-all'), undefined);
  assert.equal(await get('[data-ticket="103"]'), undefined);
  await noAction('ticket-more');
  await click(action('transfer'));
  assert.equal(await get('#transfer-connection'), undefined);
  await set('#transfer-queue','Pengaduan');
  await confirm();
  await waitExit();
  await click('#tab-queue');
  assert.match(await get('.tickets'), /Ratri Wulandari.*Belum ditangani/s);
  record('transfer assignment, queue-only return, admin connection and delete gate');

  await go(1366,768,'?sign=on');
  await input('#message', 'Terima kasih, Bu Ratri.');
  await capture('sign-on');
  await click(action('sign'));
  await capture('sign-off');
  assert.equal(await get(action('sign'),'ariaPressed'), 'false');
  await click(action('emoji'));
  await capture('emoji-open');
  await click('[data-emoji="🙂"]');
  assert.match(await get('#message','value'), /🙂$/u);
  await focusIs('#message');
  await pressWithShift();
  assert.match(await get('#message','value'), /\n/);
  await key('Enter');
  await idle();
  assert.match(await get('.message:last-child'), /🙂/u);
  assert.equal(await get('.message:last-child .signature'), undefined);
  await go(1366,768);
  assert.equal(await get(action('sign'),'ariaPressed'), 'false');
  await input('#message','/jam');
  await capture('quick-reply-open');
  await page(() => document.querySelector('#message').focus());
  await key('Tab');
  await focusIs('[data-answer="0"]');
  await key('Enter');
  assert.match(await get('#message','value'), /Ratri Wulandari.*08.00/);
  await key('Enter');
  await idle();
  assert.match(await get('.message:last-child'), /Ratri Wulandari.*08.00/);
  const count = await buttonCount();
  await input('#message','   ');
  await page(() => document.querySelector('#message').focus());
  await key('Enter');
  assert.equal(await buttonCount(), count);
  await input('#message','');
  await click(action('record'));
  const tooShort = await get(action('send-audio'),'disabled');
  assert(tooShort);
  assert(await get('#message','disabled'));
  await click(action('cancel-audio'));
  assert.equal(await buttonCount(),count);
  await click(action('record'));
  await until(() => get(action('send-audio'),'disabled').then(value => value === false), 'audio ready');
  await click(action('send-audio'));
  await idle();
  assert.match(await get('.message:last-child'), /Pesan suara/);
  assert.equal(await get('.message:last-child .signature'),undefined);
  await page(() => {
    const data = new DataTransfer();
    data.items.add(new File(['demo'], 'Salin.txt'));
    data.items.add(new File(['demo'], 'Tidak-disalin.txt'));
    document.querySelector('#message').dispatchEvent(new ClipboardEvent('paste', {clipboardData:data,bubbles:true}));
  });
  assert.match(await get('#staged'), /Salin\.txt/);
  assert.doesNotMatch(await get('#staged'), /Tidak-disalin/);
  await click(action('remove-file'));
  await focusIs(action('attach'));
  record('Sign persistence, emoji, slash keyboard, Shift+Enter and Enter, recorder and first pasted file');

  for (const role of ['admin','operator']) {
    await go(1366,768,`?role=${role}&scenario=media`);
    await click(action('message:0'));
    assert.equal(await visible(action('retry-media')),role === 'admin');
    await noAction('delete-message');
    if (role === 'admin') {
      await click(action('retry-media'));
      await focusIs(action('message:0'));
      assert.match(await get('.message:first-child'), /Foto-contoh.png/);
    } else await closeByEscape();
    await click(action('message:1'));
    await click(action('delete-message'));
    await confirm();
    await until(() => get(action('message:1'),'disabled'), 'deleted message action disabled');
    assert.match(await get('.message:nth-child(2)'), /Pesan dihapus/);
    for (const label of ['Menunggu pengiriman','Terkirim','Diterima','Dibaca']) assert(await visible(`[title="${label}"]`));
  }
  record('message ownership and admin retry, deleted-state gate and acknowledgements');

  await go(1366,768,'?connection=offline');
  assert.match(await get('[data-area="connections"]','ariaLabel'), /gangguan/);
  await click('#queue-filter');
  await click('#operation input[value="Administrasi"]');
  await click('#operation input[value="Pengaduan"]');
  await closeByEscape();
  await focusIs('#queue-filter');
  assert.equal(await get('#ticket-results [data-ticket="102"]'), undefined);
  await click(action('notifications'));
  assert.match(await get('#operation'), /Bayu Pratama/);
  assert.doesNotMatch(await get('#operation'), /Nia Kusumastuti/);
  await click('#operation [data-ticket="102"]');
  assert.match(await get('#thread-title'), /Bayu/);
  await click('#queue-filter');
  await click('#operation input[value="Pengaduan"]');
  await closeByEscape();
  await focusIs('#queue-filter');
  assert(await get('#ticket-results [data-ticket="102"]'));
  assert.equal(await get('#ticket-results [data-ticket="102"] .unread-count'), undefined);
  await click(action('notifications'));
  assert.doesNotMatch(await get('#operation[open]'), /Bayu Pratama/);
  await closeByEscape();
  await openAccount();
  await click(action('edit-profile'));
  await input('#profile-name','Dina Contoh');
  await confirm();
  await focusIs(action('profile'));
  assert.match(await get('.operator'), /Dina Contoh/);
  await click(action('inspector'));
  await click(action('edit-contact'));
  await input('#contact-name', 'Bayu Contoh');
  await confirm();
  await focusIs(action('edit-contact'));
  assert.match(await get('#contact-drawer'), /Bayu Contoh/);
  await closeByEscape();
  await focusIs(action('inspector'));
  await click(action('inspector'));
  await click('#contact-drawer[open] ' + action('edit-contact'));
  await viewport(1920,1080);
  await input('#contact-name', 'Bayu Desktop');
  await confirm();
  await focusIs('.inspector ' + action('edit-contact'));
  assert.match(await get('.inspector'), /Bayu Desktop/);
  await click('.inspector ' + action('edit-contact'));
  await viewport(1366,768);
  await input('#contact-name', 'Bayu Laptop');
  await confirm();
  await focusIs('#contact-drawer[open] ' + action('edit-contact'));
  assert.match(await get('#contact-drawer[open]'), /Bayu Laptop/);
  await closeByEscape();
  await focusIs(action('inspector'));
  await click(action('inspector'));
  await click('#contact-drawer[open] ' + action('edit-contact'));
  await viewport(1920,1080);
  await input('#contact-name', 'Tidak disimpan');
  await closeByEscape();
  await focusIs('.inspector ' + action('edit-contact'));
  assert.equal(await get('#contact-drawer','open'), false);
  assert.match(await get('.inspector'), /Bayu Laptop/);
  await click('.inspector ' + action('edit-contact'));
  await viewport(1366,768);
  await click('#operation ' + action('close:operation'));
  await focusIs('#contact-drawer[open] ' + action('edit-contact'));
  await closeByEscape();
  await focusIs(action('inspector'));
  await click(action('new'));
  await input('#contact-search','Ratri');
  await click('#contact-matches [data-contact="101"]');
  await click('#new-ticket .send');
  await until(() => get('#toast').then(text => /sudah memiliki/.test(text)), 'duplicate contact conflict');
  await click(action('toast-close'));
  await click(action('new'));
  await input('#contact-search','Warga Contoh');
  await click(action('add-contact'));
  await input('#contact-number','000000000001');
  await confirm();
  await until(() => get('#thread-title').then(text => /Warga Contoh/.test(text)), 'new ticket created');
  record('unread scope, offline warning, profile, inspector edit and new ticket contact flow');

  await go(320,640,'?view=conversation');
  await cdp('Emulation.setTouchEmulationEnabled', {enabled:true});
  await tap(action('ticket-actions'));
  await until(() => get('#operation','open'), 'touch actions');
  await capture('phone-320-action-menu');
  assert(await visible('#operation ' + action('return')));
  assert(await visible('#operation ' + action('transfer')));
  await tap('#operation ' + action('transfer'));
  await until(() => get('#assignee','value').then(value => value === ''), 'touch transfer');
  await closeByEscape();
  await focusIs(action('ticket-actions'));
  await tap(action('emoji'));
  await until(() => get('#operation','open'), 'touch emoji');
  await closeByEscape();
  await focusIs(action('emoji'));
  await tap(action('record'));
  await until(() => get('#record-clock').then(Boolean), 'touch recording');
  await capture('phone-320-recording');
  await until(() => get(action('send-audio'),'disabled').then(value => value === false), 'touch audio ready');
  await tap(action('send-audio'));
  await idle();
  assert.match(await get('.message:last-child'), /Pesan suara/);
  await cdp('Emulation.setTouchEmulationEnabled', {enabled:false});
  record('320px touch actions and focus restoration');
  await go(1024,500,'marks.html');
  await page(() => Promise.all([...document.images].map(image => image.decode())).then(() => true));
  assert.deepEqual(await page(() => [...document.querySelectorAll('img[width="16"]')].map(image => [image.width, image.height])), [[16,16],[16,16],[16,16]]);
  assert.deepEqual(await page(() => [...document.querySelectorAll('.app-icon img')].map(image => getComputedStyle(image).width)), ['86px','86px','86px']);
  await capture('brand-marks');
  record('three original marks at favicon scale');
  await checkRequests();
  assert.deepEqual(nonAsset, []);
  assert.deepEqual(unexpected, []);
  assert.deepEqual([...browser.blockedPage], []);
  assert.deepEqual([...browser.errors], []);
  assert.deepEqual(browser.fault, []);
  report.network = { nonAsset, unexpected, blockedPage: [...browser.blockedPage], browserErrors: [...browser.errors] };
  await writeFile(join(output, 'measurements.json'), JSON.stringify(report,null,2) + '\n');
  console.log(`${report.browser}: ${report.exercised.length} behavior groups, ${Object.keys(report.screenshots).length} original PNGs, contrast and no application network calls passed`);
} finally { await browser.close(); }
