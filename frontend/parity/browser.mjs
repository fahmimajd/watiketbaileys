import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export async function until(fn, label, ms = 5500) {
  const deadline = Date.now() + ms;
  do {
    const result = await fn();
    if (result) return result;
    await delay(40);
  } while (Date.now() < deadline);
  throw new Error(`Timed out: ${label}`);
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const edge = process.env.PARITY_BROWSER || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome',
].find(existsSync);

export async function openBrowser(build, fixture, { fixedNow, autoCloseHours, browserZoom, motion = process.env.PARITY_MOTION, language = 'en-US' } = {}) {
  assert(edge, 'Set PARITY_BROWSER to an installed Chromium browser executable');
  const index = await readFile(join(build, 'index.html'));
  const blocked = new Map();
  const blockedPage = new Map();
  const block = (protocol, host, entries = blocked) => {
    const key = `${protocol}//${host}`;
    entries.set(key, (entries.get(key) || 0) + 1);
  };
  let origin;
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, origin);
      if (url.origin !== origin) {
        block(url.protocol, url.host);
        res.writeHead(403).end();
      } else if (await fixture.forward?.(req, res, url)) {
        return;
      } else if (req.method === 'GET' && await fixture.media?.(url, res)) {
        return;
      } else if (req.headers.accept?.startsWith('application/json') && req.headers['sec-fetch-dest'] === 'empty') {
        await fixture.rest(req, res, url);
      } else if (req.method === 'GET' || req.method === 'HEAD') {
        const path = decodeURIComponent(url.pathname);
        if (path.includes('\\') || path.split('/').includes('..')) return res.writeHead(404).end();
        const kind = extname(path);
        const content = kind ? await readFile(join(build, path)) : index;
        res.writeHead(200, {
          'Content-Type': types[kind || '.html'] || 'application/octet-stream',
          'Content-Security-Policy': `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' ${origin.replace('http:', 'ws:')}; worker-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'self'`,
        }).end(content);
      } else res.writeHead(405).end();
    } catch (error) {
      if (error.code === 'ENOENT') return res.writeHead(404).end();
      fixture.unexpected.push({ error: error.name });
      res.writeHead(500).end();
    }
  });
  server.on('upgrade', (req, channel, head) => fixture.upgrade(req, channel, head, origin));
  server.on('connect', (req, channel) => {
    channel.on('error', error => { if (error.code !== 'ECONNRESET' && error.code !== 'EPIPE') fixture.unexpected.push({ error: error.code }); });
    block('CONNECT:', req.url);
    channel.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `http://127.0.0.1:${server.address().port}`;

  const profile = await mkdtemp(join(tmpdir(), 'wat-parity-edge-'));
  if (browserZoom) {
    const preferences = join(profile, 'Default');
    await mkdir(preferences);
    // Chromium's default storage partition uses the key "x" in zoom preferences.
    await writeFile(join(preferences, 'Preferences'), JSON.stringify({
      partition: { default_zoom_level: { x: Math.log(browserZoom) / Math.log(1.2) } },
    }));
  }
  const child = spawn(edge, [
    '--headless=new', '--disable-gpu', '--disable-extensions', '--disable-background-networking', '--disable-component-update',
    '--disable-sync', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    `--proxy-server=${origin}`, `--proxy-bypass-list=<-loopback>;${new URL(origin).host}`, '--lang=en-US', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-2400); });
  const exited = new Promise(resolve => child.once('close', resolve));
  const errors = new Map(), fault = [];
  const channels = [];
  async function close() {
    for (const ws of channels) if (ws.readyState === WebSocket.OPEN) ws.close();
    child.kill();
    fixture.drop();
    server.closeAllConnections();
    server.close();
    await Promise.race([exited, delay(2000)]);
    await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }).catch(() => {});
  }
  try {
    const port = await until(async () => {
      if (child.exitCode !== null) throw new Error(`Browser exited (${child.exitCode}): ${stderr}`);
      try { return (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0]; }
      catch (error) { if (error.code !== 'ENOENT' && error.code !== 'EBUSY') throw error; }
    }, 'fresh Chromium CDP port');
    const debuggerUrl = `http://127.0.0.1:${port}`;
    const targets = await (await fetch(`${debuggerUrl}/json/list`)).json();
    async function attach(target) {
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    channels.push(ws);
    await once(ws, 'open');
    let serial = 0;
    const pending = new Map();
    const recordError = (kind, text) => {
      const safe = text.replaceAll(origin.replace('http:', 'ws:'), '<fixture-socket>').replaceAll(origin, '<app>').replace(/(https?:\/\/[^\s'")]+?)[?#][^\s'")]*/g, '$1').slice(0, 260);
      const key = `${kind}: ${safe}`;
      errors.set(key, (errors.get(key) || 0) + 1);
    };
    function cdp(method, params = {}) {
      const id = ++serial;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timed out: ${method}`)); }, 10000);
        pending.set(id, message => { clearTimeout(timer); message.error ? reject(new Error(`${method}: ${message.error.message}`)) : resolve(message.result); });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }
    ws.onmessage = ({ data }) => {
      const { id, method, params, ...response } = JSON.parse(data);
      if (id) { pending.get(id)?.(response); pending.delete(id); return; }
      if (method === 'Fetch.requestPaused') {
        const url = new URL(params.request.url);
        const allowed = url.origin === origin || ['data:', 'blob:'].includes(url.protocol);
        if (!allowed) {
          block(url.protocol, url.host);
          block(url.protocol, url.host, blockedPage);
        }
        cdp(allowed ? 'Fetch.continueRequest' : 'Fetch.failRequest', { requestId: params.requestId, ...(allowed ? {} : { errorReason: 'BlockedByClient' }) }).catch(error => fault.push(error.message));
      }
      if (method === 'Runtime.exceptionThrown') {
        const e = params.exceptionDetails;
        recordError('uncaught', e.exception?.description?.split('\n')[0] || e.text);
      }
      if (method === 'Runtime.consoleAPICalled' && ['warning', 'error'].includes(params.type)) recordError(params.type, params.args.filter(arg => typeof arg.value === 'string').map(arg => arg.value).join(' '));
      if (method === 'Log.entryAdded' && params.entry.level === 'error') recordError(params.entry.source, params.entry.text);
    };
    await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable', 'Network.enable', 'Fetch.enable'].map(method => cdp(method)));
    await cdp('Network.setBypassServiceWorker', { bypass: true });
    await cdp('Emulation.setTimezoneOverride', { timezoneId: 'UTC' });
    if (motion) await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion }] });
    const evaluate = async (fn, ...args) => {
      const expression = `(${fn})(...${JSON.stringify(args)})`;
      const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      return result.result.value;
    };
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `
      if (location.origin === ${JSON.stringify(origin)}) {
        window.ENV = { REACT_APP_BACKEND_URL: location.origin };
        ${autoCloseHours === undefined ? '' : `window.ENV.REACT_APP_HOURS_CLOSE_TICKETS_AUTO = ${JSON.stringify(autoCloseHours)};`}
        ${fixedNow === undefined ? '' : `{
          const now = ${JSON.stringify(fixedNow)};
          class FixedDate extends Date {
            constructor(...args) { super(...(args.length ? args : [now])); }
            static now() { return now; }
          }
          window.Date = new Proxy(FixedDate, { apply: () => new FixedDate().toString() });
        }`}
        ${language === null ? '' : `localStorage.setItem('i18nextLng', ${JSON.stringify(language)});`}
        window.parityNotifications = [];
        // Track the Notification boundary without emitting operating-system alerts or preserving message content.
        window.Notification = class {
          static requestPermission() { return Promise.resolve('granted'); }
          static permission = 'granted';
          constructor(_title, { tag }) { this.tag = String(tag); window.parityNotifications.push({ event: 'show', ticketId: Number(tag) }); }
          close() { window.parityNotifications.push({ event: 'close', ticketId: Number(this.tag) }); }
        };
      }` });
    return {
      cdp, evaluate, origin, close, errors, blocked, blockedPage, fault,
      navigate: path => cdp('Page.navigate', { url: origin + path }),
      viewport: (width, height = 900) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }),
      async screenshot(file, width, height) {
        const { data } = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
        const png = Buffer.from(data, 'base64');
        assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
        assert.equal(png.readUInt32BE(16), width);
        assert.equal(png.readUInt32BE(20), height);
        await writeFile(file, png);
      },
    };
    }
    return {
      ...await attach(targets.find(target => target.type === 'page')),
      async openTab() {
        const response = await fetch(`${debuggerUrl}/json/new?about:blank`, { method: 'PUT' });
        assert(response.ok, 'create a blank same-profile Chromium tab');
        return attach(await response.json());
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}
