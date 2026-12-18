import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';
import { checkRedaction, createFixture } from './fixture.mjs';

const [, , build, output, mode] = process.argv;
assert(build && output && ['before', 'after'].includes(mode), 'Usage: node frontend/parity/inspector.mjs <build> <output> before|after');
await mkdir(output, { recursive: true });
const candidate = mode === 'after';
const inspector = '#contact-inspector';
const opener = 'button[aria-controls="contact-inspector"]';
const close = `${inspector} [aria-label="Close contact details"]`;
const edit = '.MuiDialog-paper:has(#form-dialog-title)';
const composer = 'main textarea[aria-label="Message"]';
const quote = '[aria-label="Cancel reply"]';
const next = '[data-ticket-id="102"]';
const sidebar = '[data-sidebar-toggle]';
const draft = 'Fixture draft for paired inspector capture';
const longValue = 'SyntheticNoBreakValue'.repeat(12);
const photo = 'data:image/png,invalid';
const longContact = { name: 'Fixture Bailey Montgomery-Sandoval, International Dispatch Coordinator', profilePicUrl: photo,
  extraInfo: [{ id: 2, name: 'International dispatch reference', value: longValue }] };
const report = { autoCloseHours: 0, screenshots: {}, checks: {} };

async function session(fixture, role) {
  const browser = await openBrowser(resolve(build), fixture, { fixedNow: '2025-01-15T13:00:00.000Z', autoCloseHours: 0, motion: 'reduce' });
  const { evaluate: page, cdp } = browser;
  const find = (selector, text = null, action = null) => page((selector, text, action) => {
    const node = [...document.querySelectorAll(selector)].find(el => el.checkVisibility({ visibilityProperty: true }) && !el.closest('[aria-hidden=true]') && (text === null || el.textContent.trim() === text));
    if (!node) return false;
    if (action === 'click') node.click();
    if (action === 'focus') node.focus({ preventScroll: true });
    return true;
  }, selector, text, action);
  const see = (s, text) => until(() => find(s, text), `${role}: ${s} ${text ?? ''}`);
  const gone = (s, text) => until(async () => !await find(s, text), `${role}: hidden ${s}`);
  const click = (s, text) => until(() => find(s, text, 'click'), `${role}: click ${s} ${text ?? ''}`);
  const focus = s => until(() => find(s, null, 'focus'), `focus ${s}`);
  const active = s => until(() => page(s => document.activeElement.matches(s), s), `active ${s}`);
  const press = async (key, modifiers = 0) => {
    const event = { key, code: key, modifiers, windowsVirtualKeyCode: { Escape: 27, Enter: 13, Tab: 9 }[key] };
    await cdp('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...event, ...(key === 'Enter' && { text: '\r' }) });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  };
  const paint = () => page(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const type = async (s, text) => { await focus(s); await cdp('Input.insertText', { text }); };
  const replace = async (s, text) => {
    await page(s => document.querySelector(s).select(), s);
    await cdp('Input.insertText', { text });
  };
  const route = id => page(id => { history.pushState(null, '', `/tickets/${id}`); dispatchEvent(new PopStateEvent('popstate')); }, id);
  const login = async () => {
    await browser.viewport(1920, 1080);
    await browser.navigate('/login');
    await type('input[name=email]', `${role}@fixture.invalid`);
    await type('input[name=password]', 'fixture-only-password');
    await click('button[type=submit]');
    await see('[aria-label="Open Notifications"]');
    await gone('.Toastify__toast--success');
  };
  return { ...browser, page, see, gone, click, focus, active, press, paint, type, replace, route, login };
}

async function unread() {
  const fixture = createFixture();
  const observer = await session(fixture, 'operator');
  const reader = await session(fixture, 'admin');
  const notice = '[aria-label="Open Notifications"]';
  const unreadBadge = '[data-ticket-id="101"] [aria-label="Unread: 1"]';
  try {
    await observer.login();
    await reader.login();
    await observer.see('[data-ticket-id="101"]');
    await until(() => fixture.rooms().filter(rooms => rooms.includes('notification')).length >= 2, 'two notification subscribers');
    const start = fixture.requests.length;
    fixture.deliver(101, 'Synthetic two-agent unread check');
    await observer.see(unreadBadge);
    await observer.click(notice);
    await observer.see('.MuiPopover-root [data-ticket-id="101"]');
    await reader.route(101);
    await reader.see(`${opener}[aria-label$="#101"]`);
    await until(() => fixture.requests.slice(start).some(e => e.path === '/messages/101/read' && e.method === 'POST' && e.status === 200), 'reader receipt');
    await observer.gone('.MuiPopover-root [data-ticket-id="101"]');
    await observer.press('Escape');
    await observer.gone('.MuiPopover-root');
    await observer.gone(unreadBadge);
    await until(() => observer.page(() => window.parityNotifications.some(n => n.ticketId === 101 && n.event === 'close')), 'desktop notice closed in observer session');
    const relevant = fixture.requests.slice(start).filter(e => e.path.startsWith('/messages/101'));
    assert.deepEqual(relevant.map(({ method, path, status }) => [method, path, status]), [['GET', '/messages/101', 200], ['POST', '/messages/101/read', 200]]);
    const events = fixture.socket.filter(e => e.ticketId === 101);
    assert.deepEqual(events.map(e => e.action), ['create', 'updateUnread']);
    report.checks.crossAgent = { observer: 'operator', reader: 'admin', inboxCleared: true, notificationCleared: true, rest: relevant, socket: events };
    checkRedaction(fixture);
    assert.deepEqual(fixture.unexpected, []);
    assert.deepEqual([...observer.fault, ...reader.fault], []);
  } finally {
    await Promise.all([observer.close(), reader.close()]);
  }
}

async function run() {
  const fixture = createFixture();
  const rest = fixture.rest;
  const edits = [];
  let saved, held, reject = false;
  fixture.rest = async (req, res, url) => {
    if (req.method === 'POST' && url.pathname === '/messages/101' && req.headers['content-type']?.startsWith('multipart/form-data')) {
      let bytes = 0;
      for await (const chunk of req) bytes += chunk.length;
      report.voiceAttempts = [...(report.voiceAttempts ?? []), { path: url.pathname, bytes, status: 400 }];
      res.writeHead(400, { 'Content-Type': 'application/json' }).end('{"message":"Synthetic recording rejected"}');
      return;
    }
    if (req.method === 'PUT' && url.pathname === '/contacts/51') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const payload = JSON.parse(Buffer.concat(chunks));
      const status = reject ? 400 : 200;
      edits.push({ method: req.method, path: url.pathname, status, payload });
      if (!reject) saved = payload;
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(reject ? { message: 'Synthetic contact save rejected' } : saved));
      if (!reject) fixture.emit('contact', { action: 'update', contact: saved }, ['101', 'open', 'notification']);
      return;
    }
    const contactId = url.pathname.match(/^\/contacts\/(\d+)$/)?.[1];
    const ticketId = url.pathname.match(/^\/tickets\/(\d+)$/)?.[1];
    if (contactId || ticketId) {
      const gate = contactId === '51' && held && !held.arrived ? held : null;
      const end = res.end;
      res.end = function (body) {
        const data = JSON.parse(body);
        if (res.statusCode === 200) {
          const sample = (ticketId === '102' || contactId === '52') ? longContact
            : (ticketId === '104' || contactId === '54') ? { profilePicUrl: null, extraInfo: [] } : null;
          if (sample) Object.assign(ticketId ? data.contact : data, sample);
          if (contactId === '51') Object.assign(data, { email: 'dispatch@fixture.invalid' }, saved);
          if (gate) {
            res.flushHeaders();
            gate.arrived = true;
            gate.promise.then(() => end.call(res, JSON.stringify({ ...data, name: 'Obsolete fixture response' })));
            return res;
          }
        }
        return end.call(res, JSON.stringify(data));
      };
    }
    return rest(req, res, url);
  };
  const b = await session(fixture, 'operator');
  const { page, click, see, gone, press, focus, active, paint, viewport, route, cdp } = b;
  const phone = number => `${inspector} a[href="tel:${number}"]`;
  const open = async () => { await focus(opener); await press('Enter'); await see(inspector); await active(close); };
  const closePanel = async () => { await press('Escape'); await gone(inspector); await active(opener); };
  const assertSized = (geometry, modal) => {
    assert.equal(geometry.count, 1);
    assert.equal(geometry.modal, modal);
    assert.equal(geometry.inert, modal);
    assert.equal(geometry.viewportOverflow, 0);
    assert.equal(geometry.panelOverflow, 0);
    assert.equal(geometry.clippedControls, 0);
    assert.equal(geometry.blur, 'none');
    assert.equal(geometry.name, 'Contact details');
  };
  const capture = async (name, width, height, dialog = false) => {
    await paint();
    const data = await page((selector, close, composer, dialog) => {
      const panel = document.querySelector(selector);
      const bounds = panel.getBoundingClientRect();
      const scroller = document.getElementById('messagesList');
      const surface = getComputedStyle(panel).backgroundColor;
      const samples = [...panel.querySelectorAll('h2, h3, dt, dd, a, label, button')].filter(el => el.checkVisibility()).map(el => ({ text: el.textContent.trim() || el.getAttribute('aria-label'), foreground: getComputedStyle(el).color, background: getComputedStyle(el).backgroundColor, fontSize: getComputedStyle(el).fontSize }));
      const backdrop = document.querySelector('.contact-inspector-scrim');
      return { count: document.querySelectorAll('#contact-inspector').length, modal: panel.getAttribute('aria-modal') === 'true',
        inert: document.getElementById('root').inert, name: document.getElementById(panel.getAttribute('aria-labelledby'))?.textContent,
        panelWidth: bounds.width, conversationWidth: scroller.getBoundingClientRect().width,
        viewportOverflow: document.documentElement.scrollWidth - innerWidth,
        panelOverflow: Math.max(...[panel, ...panel.querySelectorAll('div, dl, dd')].map(el => el.scrollWidth - el.clientWidth)),
        clippedControls: [...panel.querySelectorAll('button, a, input')].filter(el => {
          const box = el.getBoundingClientRect();
          return box.width && (box.left < bounds.left - 1 || box.right > bounds.right + 1);
        }).length, blur: backdrop ? getComputedStyle(backdrop).backdropFilter : 'none',
        scrim: backdrop ? getComputedStyle(backdrop).backgroundColor : null,
        active: document.activeElement.matches(close) ? 'close' : document.activeElement.getAttribute('name'),
        closeSize: dialog ? null : [panel.querySelector(close).offsetWidth, panel.querySelector(close).offsetHeight],
        editSize: dialog ? null : [...panel.querySelectorAll('button')].find(el => el.textContent.trim() === 'Edit contact')?.offsetHeight,
        draft: document.querySelector(composer)?.value, quote: Boolean(document.querySelector('[aria-label="Cancel reply"]')),
        surface, samples };
    }, dialog ? edit : inspector, close, composer, dialog);
    if (candidate && !dialog) {
      assertSized(data, width < 1440);
      if (width < 768) assert(data.closeSize.every(side => side >= 44) && data.editSize >= 44);
    }
    if (candidate && dialog) {
      assert.equal(data.viewportOverflow + data.panelOverflow + data.clippedControls, 0);
      assert.equal(data.name, 'Edit contact');
      assert.equal(data.active, 'name');
    }
    await b.screenshot(join(output, `${name}.png`), width, height);
    report.screenshots[name] = { viewport: [width, height], ...data };
  };
  const openEdit = async () => { await click(`${inspector} button`, 'Edit contact'); await see(edit); await see(`${edit} input[name=name]`); };
  const exited = () => until(() => page(s => !document.querySelector(s), edit), 'edit dialog left modal stack');
  const exitEdit = async () => { await click(`${edit} button`, 'Cancel'); await exited(); await see(`${inspector} button`, 'Edit contact'); };
  const visit = async (id, number) => {
    await route(id);
    await see(phone(number), number);
    assert(await page((selector, id) => document.querySelector(selector)?.getAttribute('aria-label').endsWith(`#${id}`), opener, id));
  };
  const counts = () => [fixture.requests.length, fixture.socket.length];
  const selectImage = () => page(() => {
    const avatar = document.querySelector('#contact-inspector .MuiAvatar-root');
    const image = avatar.querySelector('img');
    return image?.naturalWidth ? { src: image.getAttribute('src'), filter: getComputedStyle(image).filter } : null;
  });
  try {
    await b.login();
    await route(101);
    await see(`${opener}[aria-label$="#101"]`);
    await see(`${composer}:enabled`);
    await until(() => fixture.requests.some(e => e.path === '/messages/101/read'), 'page-one receipt');
    await until(() => fixture.requests.some(e => e.path === '/contacts/51'), 'initial ContactModal read');
    const baseline = counts();
    await page(() => { window.phase4Owners = [document.querySelector('#messagesList'), document.querySelector('main textarea[aria-label="Message"]')]; });
    let validImage;
    for (const [device, width, height] of [['desktop', 1920, 1080], ['laptop', 1366, 768]]) {
      await viewport(width, height);
      for (const dark of [false, true]) {
        if (await page(() => document.querySelector('header [role=switch]').checked) !== dark) await click('header [role=switch]');
        await until(() => page(d => getComputedStyle(document.documentElement).colorScheme === d, dark ? 'dark' : 'light'), 'theme ready');
        for (const expanded of [true, false]) {
          if (await page(s => document.querySelector(s).getAttribute('aria-expanded') === 'true', sidebar) !== expanded) await click(sidebar);
          await open();
          await see(phone('0000000000'), '0000000000');
          validImage ??= await until(selectImage, 'decoded fixture avatar');
          assert.deepEqual(await selectImage(), validImage);
          await capture(`${device}-${dark ? 'dark' : 'light'}-${expanded ? 'expanded' : 'rail'}`, width, height);
          await closePanel();
        }
      }
    }
    await viewport(768, 900);
    await open();
    await capture('tablet-768-overlay', 768, 900);
    for (const [width, height] of [[390, 844], [320, 720]]) {
      await viewport(width, height);
      await capture(`phone-${width}-overlay`, width, height);
      for (const shift of [0, 8]) for (let i = 0; i < 4; i++) {
        await press('Tab', shift);
        assert(await page(s => document.querySelector(s).contains(document.activeElement), inspector), 'Tab and Shift-Tab stay in inspector');
      }
    }
    await closePanel();
    await viewport(1366, 768);
    await open();
    const point = await page(s => {
      const node = document.querySelector(s);
      const box = node.getBoundingClientRect();
      window.backgroundHits = 0;
      node.addEventListener('click', () => window.backgroundHits++, { once: true });
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }, next);
    for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
    assert.deepEqual(await page(() => [window.backgroundHits, location.pathname]), [0, '/tickets/101']);
    await focus(close);
    await closePanel();
    await viewport(1920, 1080);
    await page(() => {
      const list = document.getElementById('messagesList');
      const option = [...list.querySelectorAll('[aria-label="Message options"]')].at(-1);
      option.scrollIntoView({ block: 'center' });
      option.focus({ preventScroll: true });
    });
    await press('Enter');
    await click('[role=menuitem]', 'Reply');
    await b.type(composer, draft);
    await see(quote);
    const position = () => page(() => {
      const list = document.getElementById('messagesList');
      const top = list.getBoundingClientRect().top;
      const node = [...list.querySelectorAll('[data-message-bubble]')].find(el => el.getBoundingClientRect().top >= top);
      return { text: node.textContent, offset: node.getBoundingClientRect().top - top };
    });
    await paint();
    const anchor = await position();
    await open();
    await capture('desktop-draft-and-quote', 1920, 1080);
    await closePanel();
    await paint();
    const anchorAfter = await position();
    assert.equal(anchorAfter.text, anchor.text);
    const anchorDisplacement = anchorAfter.offset - anchor.offset;
    if (candidate) assert(Math.abs(anchorDisplacement) <= 1, `anchor moved ${anchorDisplacement}px`);
    assert.deepEqual(await page((composer, quote) => [window.phase4Owners[0] === document.getElementById('messagesList'), window.phase4Owners[1] === document.querySelector(composer), document.querySelector(composer).value, Boolean(document.querySelector(quote))], composer, quote), [true, true, draft, true]);
    assert.deepEqual(counts(), baseline, 'layout-only actions do not generate traffic');
    report.checks.presentation = { rest: 0, socket: 0, tabContained: true, pointerBlocked: true, focusRestored: true, ownersRetained: true, anchor, anchorAfter, anchorDisplacement, validImage };

    await open();
    await openEdit();
    await until(() => page(s => document.querySelector(`${s} input[name=email]`).value === 'dispatch@fixture.invalid', edit), 'full contact in dialog');
    await capture('desktop-edit-dialog', 1920, 1080, true);
    await viewport(320, 720);
    await capture('phone-320-edit-dialog', 320, 720, true);
    await exitEdit();
    await visit(102, '0000000001');
    await capture('phone-320-long-information', 320, 720);
    if (candidate) assert(await page(() => document.querySelector('#contact-inspector .MuiAvatar-root').textContent === 'FC'));
    await visit(104, '0000000003');
    await capture('phone-320-missing-optional-fields', 320, 720);
    if (candidate) assert(await page(() => !document.querySelector('#contact-inspector').textContent.includes('Other information')));
    await viewport(1920, 1080);
    await visit(101, '0000000000');
    const sockets = ['101', 'open', 'notification'];
    fixture.emit('contact', { action: 'update', contact: { id: 52, name: 'Unrelated fixture update' } }, sockets);
    fixture.emit('contact', { action: 'update', contact: { id: 51, name: 'Fixture Avery Updated', email: 'dispatch@fixture.invalid' } }, sockets);
    await until(() => page(s => document.querySelector(s).textContent.includes('Fixture Avery Updated'), inspector), 'matching contact update');
    assert(!await page(s => document.querySelector(s).textContent.includes('Unrelated fixture update'), inspector));
    if (candidate) assert(await page(s => document.querySelector(s).textContent.includes('dispatch@fixture.invalid'), inspector));
    await openEdit();
    await until(() => page(s => document.querySelector(`${s} input[name=name]`).value === 'Fixture Avery', edit), 'contact reset for validation');
    const saveButton = `${edit} button[type=submit]`;
    const nameField = `${edit} input[name=name]`;
    const emailField = `${edit} input[name=email]`;
    await b.replace(nameField, 'A');
    await b.replace(emailField, 'invalid-email');
    await click(saveButton);
    await see(`${edit} .MuiFormHelperText-root`, 'Too Short!');
    await see(`${edit} .MuiFormHelperText-root`, 'Invalid email');
    assert.equal(edits.length, 0);
    await b.replace(nameField, 'Fixture Avery Saved');
    await b.replace(emailField, 'saved@fixture.invalid');
    await click(`${edit} button`, '+ Add information');
    await b.type(`${edit} input[name="extraInfo[1].name"]`, 'Window');
    await b.type(`${edit} input[name="extraInfo[1].value"]`, '14:30');
    await click(`${edit} button`, '+ Add information');
    await see(`${edit} input[name="extraInfo[2].name"]`);
    await click(`${edit} div:has(> .MuiFormControl-root input[name="extraInfo[2].name"]) > button`);
    await gone(`${edit} input[name="extraInfo[2].name"]`);
    const submitState = () => page(s => {
      const dialog = document.querySelector(s);
      const cancel = [...dialog.querySelectorAll('button')].find(button => button.textContent.trim() === 'Cancel');
      return { color: getComputedStyle(cancel).color, border: getComputedStyle(cancel).borderColor,
        cancelDisabled: cancel.disabled, saveDisabled: dialog.querySelector('button[type=submit]').disabled,
        spinner: Boolean(dialog.querySelector('[role=progressbar]')) };
    }, edit);
    const enabled = await submitState();
    reject = true;
    await click(saveButton);
    await until(async () => {
      const state = await submitState();
      return state.cancelDisabled && state.saveDisabled && state.spinner && state.color !== enabled.color && state.border !== enabled.border;
    }, 'disabled Cancel text and border, disabled Save, and loading indicator');
    await until(() => page(() => [...document.querySelectorAll('.Toastify__toast-body')].some(el => el.textContent.includes('Synthetic contact save rejected') && el.checkVisibility())), 'visible rejection toast');
    assert.equal(await page(s => document.querySelector(s).value, nameField), 'Fixture Avery Saved');
    reject = false;
    await click(saveButton);
    await exited();
    await see('.Toastify__toast-body', 'Contact saved successfully.');
    assert.deepEqual(edits.map(e => e.status), [400, 200]);
    assert.deepEqual(edits[0].payload, edits[1].payload);
    assert.deepEqual({ id: saved.id, name: saved.name, number: saved.number, email: saved.email, extraInfo: saved.extraInfo }, { id: 51, name: 'Fixture Avery Saved', number: '0000000000', email: 'saved@fixture.invalid', extraInfo: [{ id: 1, name: 'Reference', value: 'SYN-101' }, { name: 'Window', value: '14:30' }] });
    await until(() => page(s => document.querySelector(s).textContent.includes('Fixture Avery Saved'), inspector), 'saved contact socket update');
    held = Promise.withResolvers();
    await openEdit();
    await until(() => held.arrived, 'obsolete contact GET held');
    await exitEdit();
    await openEdit();
    try {
      await until(() => page(s => document.querySelector(s)?.value === 'Fixture Avery Saved', nameField), 'new edit session contact');
    } catch (error) {
      console.error(await page(s => ({ form: [...document.querySelectorAll(`${s} input`)].map(el => [el.name, el.value]), contacts: performance.getEntriesByType('resource').filter(entry => new URL(entry.name).pathname === '/contacts/51').map(entry => [entry.startTime, entry.responseStatus, entry.responseEnd]) }), edit));
      throw error;
    }
    await b.replace(nameField, 'Fixture unsaved edit');
    const resourceCount = () => page(() => performance.getEntriesByType('resource').filter(entry => new URL(entry.name).pathname === '/contacts/51').length);
    const settled = await resourceCount();
    held.resolve();
    await until(async () => await resourceCount() > settled, 'obsolete contact GET delivered');
    await paint();
    const staleResult = await page(s => document.querySelector(s).value, nameField);
    report.checks.edit = { validationWithoutPut: true, cancelWithoutPut: true, retainedRejectedValues: true, submittingControls: true,
      staleResult, staleProtected: staleResult === 'Fixture unsaved edit', puts: edits };
    if (candidate) assert.equal(staleResult, 'Fixture unsaved edit');
    await exitEdit();
    assert.equal(edits.length, 2);
    const other = await session(fixture, 'admin');
    try {
      await other.login();
      await other.route(101);
      await other.see(`${opener}[aria-label$="#101"]`);
      await other.click(opener);
      await other.click(`${inspector} button`, 'Edit contact');
      await other.see(`${edit} input[name=email]`);
      await other.click(`${edit} button`, 'Cancel');
      await other.gone(edit);
      report.checks.edit.roles = ['operator: edit/save/retry/cancel', 'admin: edit/cancel'];
      assert.deepEqual(other.fault, []);
    } finally { await other.close(); }
    checkRedaction(fixture);
    assert.deepEqual(fixture.unexpected, []);

    await focus(close);
    await closePanel();
    const cycle = async (control) => {
      await see(control);
      await page(s => { window.stagedControl = document.querySelector(s); }, control);
      const traffic = counts();
      await open();
      await viewport(390, 844);
      await see(`${inspector}[aria-modal=true]`);
      await closePanel();
      await see(control);
      assert(await page(s => window.stagedControl === document.querySelector(s), control));
      assert.deepEqual(counts(), traffic);
      await viewport(1920, 1080);
    };
    await page(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['Synthetic attachment'], 'inspector-fixture.txt', { type: 'text/plain' }));
      const input = document.querySelector('input[type=file]');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const attachment = '[aria-label="Cancel attachment"]';
    await cycle(attachment);
    await see('[data-composer-frame] span', 'inspector-fixture.txt');
    await click(attachment);
    await see(`${composer}:enabled`);
    assert.equal(await page(s => document.querySelector(s).value, composer), '');
    await page(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const context = new AudioContext();
        const tone = context.createOscillator();
        const destination = context.createMediaStreamDestination();
        tone.connect(destination);
        tone.start();
        await context.resume();
        const [track] = destination.stream.getAudioTracks();
        const stop = track.stop.bind(track);
        track.stop = () => { stop(); context.close(); };
        return destination.stream;
      };
    });
    await focus('[aria-label="Record audio"]');
    await press('Enter');
    const voice = '[aria-label="Send recording"]';
    await see(voice);
    await new Promise(resolve => setTimeout(resolve, 1600));
    await click(voice);
    await until(() => page(s => document.querySelector(s)?.parentElement.textContent.includes('Recording ready'), voice), 'encoded recording ready to retry');
    await cycle(`${voice}:enabled`);
    assert.equal(report.voiceAttempts.length, 1);
    assert(report.voiceAttempts[0].bytes >= 10000);
    await click('[aria-label="Cancel recording"]');
    report.checks.stagedMedia = { attachmentRetained: true, readyRecordingRetained: true, rest: 0, socket: 0 };
    assert.deepEqual(b.fault, []);
  } finally {
    held?.resolve();
    report.rest = fixture.requests;
    report.socket = fixture.socket;
    report.browserErrors = Object.fromEntries(b.errors);
    report.blocked = Object.fromEntries(b.blocked);
    await b.close();
  }
}

try {
  await unread();
  await run();
} catch (error) {
  report.failure = error.message;
  console.error(error);
  process.exitCode = 1;
} finally {
  await writeFile(join(output, 'inspector.json'), `${JSON.stringify(report, null, 2)}\n`);
}
