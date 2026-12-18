import assert from 'node:assert/strict';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { openBrowser, until } from './browser.mjs';

export const privateMediaFiles = ['bay.png', 'note.ogg', 'gate.webm', 'note.txt'];

export async function verifyNativeMedia({ app, frontendOrigin, build, output, login, files, handoff }) {
  const hits = [];
  const unexpected = [];
  const allowed = new Set(Object.values(files).map(file => file.path));
  const browser = await openBrowser(resolve(build), {
    unexpected,
    drop() {},
    upgrade(_req, socket) { socket.destroy(); },
    rest(_req, res) { res.writeHead(404).end(); },
    forward(req, res, url) {
      if (req.method === 'POST' && url.pathname === '/auth/login') {
        if (req.headers.origin !== url.origin) { res.writeHead(403).end(); return true; }
        req.headers.origin = new URL(frontendOrigin).origin;
      } else {
        if (!['GET', 'HEAD'].includes(req.method) || !allowed.has(url.pathname)) return false;
        res.once('finish', () => hits.push({
          path: url.pathname, status: res.statusCode, range: Boolean(req.headers.range),
          cookie: /(?:^|;\s*)mediaAccess=/.test(req.headers.cookie ?? ''),
          bearer: Boolean(req.headers.authorization), cache: res.getHeader('Cache-Control'),
        }));
      }
      app(req, res);
      return true;
    },
  });
  const report = { status: 'fail', checks: {}, hits };
  try {
    await mkdir(output, { recursive: true });
    await browser.navigate('/login');
    const page = browser.evaluate;
    await until(() => page(() => Boolean(document.querySelector('input[name=email]'))), 'login page');
    const text = files['note.txt'];
    assert.equal(await page(async path => (await fetch(path)).status, text.path), 401);
    assert.equal(await page(async credentials => {
      const response = await fetch('/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credentials),
      });
      await response.text();
      return response.status;
    }, login), 200);
    assert.equal(await page(() => document.cookie.includes('mediaAccess=')), false);
    await page(({ image, audio, video }) => {
      for (const [tag, src] of [['img', image], ['audio', audio], ['video', video]]) {
        const element = document.createElement(tag);
        element.id = `private-${tag}`;
        element.src = src;
        if (tag !== 'img') { element.preload = 'auto'; element.muted = true; }
        document.body.append(element);
      }
    }, { image: files['bay.png'].path, audio: files['note.ogg'].path, video: files['gate.webm'].path });
    await until(() => page(() => document.querySelector('#private-img')?.naturalWidth > 0), 'private image decoded');
    await until(() => page(() => ['audio', 'video'].every(tag => {
      const media = document.querySelector(`#private-${tag}`);
      if (media.error) throw new Error(`${tag} media error ${media.error.code}`);
      return media.readyState >= 2;
    })), 'private audio and video decoded');
    report.checks.nativeImageAudioVideo = true;
    await browser.cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: resolve(output) });
    await page(path => {
      const link = document.createElement('a');
      link.href = path;
      link.download = 'dispatch-note.txt';
      link.click();
    }, text.path);
    const download = join(output, 'dispatch-note.txt');
    await until(async () => (await stat(download).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    }))?.size === text.bytes.length, 'private document downloaded');
    assert.deepEqual(await readFile(download), text.bytes);
    report.checks.download = true;
    for (const file of Object.values(files)) {
      assert(hits.some(hit => hit.path === file.path && [200, 206].includes(hit.status) && hit.cookie && !hit.bearer && hit.cache === 'private, no-store'));
    }
    for (const file of [files['note.ogg'], files['gate.webm']]) {
      assert(hits.some(hit => hit.path === file.path && hit.range && hit.status === 206));
    }
    report.checks.cookieAndNativeRanges = true;
    await handoff();
    assert.deepEqual(await page(paths => Promise.all(paths.map(async path => {
      const response = await fetch(path, { cache: 'no-store' });
      await response.text();
      return response.status;
    })), [...allowed]), [404, 404, 404, 404]);
    assert.equal(hits.filter(hit => hit.status === 404 && hit.cookie && !hit.bearer).length, 4);
    report.checks.handoffRevokesAccess = true;
    assert.deepEqual(unexpected, []);
    assert.deepEqual(browser.fault, []);
    assert.deepEqual([...browser.blockedPage], []);
    report.status = 'pass';
  } finally {
    await browser.close();
    await writeFile(join(output, 'native-private-media.json'), `${JSON.stringify(report, null, 2)}\n`);
  }
}
