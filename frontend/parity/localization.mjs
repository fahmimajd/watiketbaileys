import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { createFixture, checkRedaction } from './fixture.mjs';
const [build, output] = process.argv.slice(2);
assert(build && output, 'Usage: localization.mjs BUILD OUTPUT');
await mkdir(output, { recursive: true });
const fixture = createFixture({ conversation: true });
const rest = fixture.rest;
fixture.rest = (req, res, url) => {
  if (req.method === 'GET' && url.pathname === '/dashboard/metrics' && req.headers.authorization === 'Bearer synthetic-admin') {
    return res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"operators":[]}');
  }
  return rest(req, res, url);
};
const browser = await openBrowser(resolve(build), fixture, { language: null, autoCloseHours: 0 });
const { evaluate: page, cdp } = browser;
const report = { preferences: [], screenshots: [] };
const contrast = (fg, bg) => {
  const luminance = color => color.match(/\d+/g).slice(0, 3).map(Number)
    .map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [a, b] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return (a + 0.05) / (b + 0.05);
};
const login = async (path, lang, heading) => {
  await browser.navigate(path);
  await until(() => browser.evaluate(path => location.pathname + location.search === path && !!document.querySelector('#auth-heading'), path), path);
  const rendered = await browser.evaluate(() => ({ lang: document.documentElement.lang, heading: document.querySelector('#auth-heading').textContent.trim() }));
  assert.deepEqual(rendered, { lang, heading });
  report.preferences.push({ path, ...rendered });
};
try {
  await login('/login', 'id', 'Masuk');
  assert.match(await page(() => navigator.language), /^en\b/i);
  assert.equal(await page(() => localStorage.getItem('i18nextLng')), 'id');
  await login('/login?probe=reload', 'id', 'Masuk');
  await page(() => {
    document.cookie = 'i18next=es-MX; path=/';
    localStorage.setItem('i18nextLng', 'en-US');
    sessionStorage.setItem('i18nextLng', 'pt-BR');
  });
  await login('/login?lng=pt-BR', 'pt', 'Login');
  assert.equal(await page(() => localStorage.getItem('i18nextLng')), 'pt-BR');
  assert.equal(await page(() => document.querySelector('form button[type=submit]').textContent.trim()), 'Entrar');
  await login('/login?probe=cookie', 'es', 'Inicio de Sesión');
  await page(() => {
    document.cookie = 'i18next=; path=/; max-age=0';
    localStorage.setItem('i18nextLng', 'en-GB');
  });
  await login('/login?lng=fr-FR', 'en', 'Login');
  await page(() => localStorage.setItem('i18nextLng', 'fr-FR'));
  await login('/login?probe=session', 'pt', 'Login');
  await page(() => {
    sessionStorage.removeItem('i18nextLng');
    localStorage.setItem('i18nextLng', 'fr-FR');
  });
  await login('/login?probe=stale', 'id', 'Masuk');

  const capture = async (name, width, height) => {
    await page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await browser.screenshot(join(output, name), width, height);
    report.screenshots.push(name);
  };
  const see = selector => until(() => page(s => document.querySelector(s)?.checkVisibility(), selector), selector);
  const click = async selector => {
    await see(selector);
    await page(s => document.querySelector(s).click(), selector);
  };
  const fill = async (selector, text) => {
    await see(selector);
    await page(s => { const field = document.querySelector(s); field.focus(); field.select(); }, selector);
    await cdp('Input.insertText', { text });
  };
  await browser.viewport(390, 760);
  await capture('login-390-id.png', 390, 760);
  const toast = '.Toastify__toast--error';
  report.toasts = {};
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page(() => localStorage.setItem('darkMode', 'true'));
      await browser.navigate('/login?probe=dark');
      await until(() => page(() => location.search === '?probe=dark' && getComputedStyle(document.documentElement).colorScheme === 'dark'), 'dark login');
    }
    await click('form button[type=submit]');
    await until(() => page(s => {
      const notice = document.querySelector(s);
      return notice?.checkVisibility() && !notice.getAnimations().length;
    }, toast), 'settled Indonesian error toast');
    const notice = await page(s => {
      const el = document.querySelector(s);
      const close = el.querySelector('button');
      const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
      const hit = button => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      };
      const style = getComputedStyle(el);
      return { text: el.textContent.trim(), close: close.getAttribute('aria-label'), width, height,
        inView: left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight,
        alert: Boolean(el.querySelector('[role=alert]')),
        submitAvailable: hit(document.querySelector('form [type=submit]')), closeAvailable: hit(close),
        closeWidth: close.offsetWidth, closeHeight: close.offsetHeight,
        color: style.color, background: style.backgroundColor };
    }, toast);
    notice.contrast = contrast(notice.color, notice.background);
    assert.equal(notice.text, 'Gagal masuk. Coba lagi.');
    assert.equal(notice.close, 'Tutup pemberitahuan');
    assert(notice.alert && notice.inView && notice.submitAvailable && notice.closeAvailable, JSON.stringify(notice));
    assert(notice.width < 390 && notice.height < 100 && notice.contrast >= 4.5, JSON.stringify(notice));
    assert(notice.closeWidth >= 44 && notice.closeHeight >= 44, JSON.stringify(notice));
    await capture(`login-error-390-id-${theme}.png`, 390, 760);
    await click(`${toast} button`);
    await until(() => page(s => !document.querySelector(s), toast), 'dismissed toast');
    report.toasts[theme] = notice;
  }
  await browser.viewport(1366, 768);
  await fill('#email', 'admin@fixture.invalid');
  await fill('#password', 'fixture-only-password');
  await click('form button[type=submit]');
  await see('#workspace-navigation a[href="/"]');
  const nav = await page(() => [...document.querySelectorAll('#workspace-navigation a')].map(el => el.getAttribute('aria-label')));
  for (const name of ['Dasbor', 'Koneksi', 'Percakapan', 'Kontak', 'Balasan Cepat', 'Pengguna', 'Antrean', 'Pengaturan']) assert(nav.includes(name), name);
  assert(await page(() => [...document.querySelectorAll('header button[aria-label]')].some(el => /notifikasi/i.test(el.getAttribute('aria-label')))));
  await until(() => page(() => !document.querySelector('.Toastify__toast--success')), 'login notice cleared');
  await click('#workspace-navigation a[href="/connections"]');
  await until(() => page(() => document.querySelector('tbody')?.textContent.includes('Fixture Main')), 'stored connection name');
  const connection = await page(() => document.querySelector('main').innerText);
  assert.match(connection, /Terhubung/);
  assert.match(connection, /Terputus|Tidak terhubung/);
  await capture('connections-1366-id.png', 1366, 768);

  await click('#workspace-navigation a[href="/contacts"]');
  await browser.viewport(320, 680);
  const management = async overflow => until(() => page(expect => {
    const table = document.querySelector('main table');
    const scroll = table?.parentElement;
    const heading = document.querySelector('#management-title');
    if (!scroll || !heading || (scroll.scrollWidth > scroll.clientWidth) !== expect) return;
    const hint = document.querySelector('#management-scroll-hint');
    if (Boolean(hint) !== expect) return;
    const rect = el => el.getBoundingClientRect();
    return { viewport: innerWidth, inset: rect(heading).left - rect(document.querySelector('main')).left,
      aligned: rect(heading).left === rect(scroll).left, focusable: scroll.tabIndex === 0,
      described: scroll.getAttribute('aria-describedby') === (hint?.id ?? null),
      contained: !hint || rect(hint).bottom <= rect(scroll).top,
      hint: hint?.textContent, horizontal: scroll.scrollWidth - scroll.clientWidth };
  }, overflow), 'management overflow and hint synchronized');
  const phone = await management(true);
  assert(phone.inset === 12 && phone.aligned && phone.focusable && phone.described && phone.contained, JSON.stringify(phone));
  assert.equal(phone.hint, 'Geser ke samping untuk melihat kolom lainnya.');
  await browser.viewport(1366, 768);
  const desktop = await management(false);
  assert(desktop.inset === 20 && desktop.aligned && desktop.focusable, JSON.stringify(desktop));
  report.management = { phone, desktop };
  await browser.viewport(320, 680);
  await until(() => page(() => getComputedStyle(document.documentElement).colorScheme === 'dark'), 'dark theme');
  await click('#workspace-content header button:last-child');
  const dialog = '[role="dialog"]';
  await see(`${dialog} form`);
  await click(`${dialog} button[type=submit]`);
  await until(() => page(() => [...document.querySelectorAll('[role="dialog"] .MuiFormHelperText-root')].some(el => /wajib|harus diisi/i.test(el.textContent))), 'Indonesian validation');
  const email = `${dialog} input[name="email"]`;
  await fill(email, 'bad-email');
  await click(`${dialog} button[type=submit]`);
  await until(() => page(() => [...document.querySelectorAll('[role="dialog"] .MuiFormHelperText-root')].some(el => /email.*(?:valid|benar)/i.test(el.textContent))), 'Indonesian email validation');
  assert(await page(() => document.documentElement.scrollWidth === innerWidth));
  await capture('contact-validation-320-id-dark.png', 320, 680);
  for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key: 'Escape', windowsVirtualKeyCode: 27 });
  await until(() => page(() => !document.querySelector('[role="dialog"]')), 'Escape closes contact form');
  checkRedaction(fixture);
  assert.deepEqual(fixture.unexpected, []);
  assert.deepEqual([...browser.blockedPage], []);
  assert.deepEqual(browser.fault, []);
  await writeFile(join(output, 'localization.json'), `${JSON.stringify({ status: 'pass', ...report, nav }, null, 2)}\n`);
  console.log(`${report.preferences.length} locale precedence cases; Indonesian administrator navigation, connection states and phone form passed`);
} finally {
  await browser.close();
}
