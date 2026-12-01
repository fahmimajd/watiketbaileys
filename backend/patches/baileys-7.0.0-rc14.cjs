const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const baileys = join(__dirname, '../node_modules/@whiskeysockets/baileys');
assert.equal(require(join(baileys, 'package.json')).version, '7.0.0-rc14', 'Review the Baileys patch before changing versions');

const preview = `    ws.on('CB:ib,,offline_preview', async (node) => {
        logger.info('offline preview received', JSON.stringify(node));
        await sendNode({
            tag: 'ib',
            attrs: {},
            content: [{ tag: 'offline_batch', attrs: { count: '100' } }]
        });
    });`;

const batch = `    let offlineBatchTimer;
    let offlineBatchRequests = 0;
    let offlineBatchSending = false;
    const stopOfflineBatches = () => clearInterval(offlineBatchTimer);
    const requestOfflineBatch = async () => {
        offlineBatchSending = true;
        if (++offlineBatchRequests === 50) {
            stopOfflineBatches();
            logger.warn('Reached offline batch request limit');
        }
        try {
            await sendNode({
                tag: 'ib',
                attrs: {},
                content: [{ tag: 'offline_batch', attrs: { count: '100' } }]
            });
        }
        catch {
            logger.warn('Failed to request offline batch');
        }
        finally {
            offlineBatchSending = false;
        }
    };
    socketEndHandlers.push(stopOfflineBatches);
    ws.on('CB:ib,,offline_preview', async (node) => {
        const offlineCount = Number(getBinaryNodeChild(node, 'offline_preview')?.attrs.count);
        logger.info({ offlineCount }, 'offline preview received');
        if (offlineBatchRequests > 0) {
            return;
        }
        // ponytail: bound retries per connection; revisit the cap if queues regularly exceed it.
        if (offlineCount > 100) {
            offlineBatchTimer = setInterval(async () => {
                if (!ws.isOpen) {
                    stopOfflineBatches();
                }
                else if (!offlineBatchSending) {
                    await requestOfflineBatch();
                }
            }, 5000);
        }
        await requestOfflineBatch();
    });`;

const completion = "    ws.on('CB:ib,,offline', (node) => {";
const updateFallback = source => source.replace('[2, 3000, 1043857760]', '[2, 3000, 1056643362]');
const patches = [
  ['lib/Defaults/index.js', 'e89ef7fb3384c931b96918592b125bbbf96e5d177c0803a72ae437e7c46d7d64', 'a65e60460211b54047894dc2617e41b1c1207718ed89b60e73c93278d02d0676', updateFallback],
  ['lib/Utils/generics.js', 'd5e5174754f51f202aa1a352029ab417c14f082e961697abaf19cc6738754bbb', '52aef5669e4147968915ef9c6d0641eb6caabe0f72ed8e29d897d028f77dc668', updateFallback],
  ['lib/Socket/socket.js', 'ff8b19ff02491fa080ee371f066d49c94acb903207dd0d9fdb5548e5a594fb4a', '2a6b00dbe373e7e7dd2e2bd9be098446ad1a789ce7e26f22bba9896d0eacb685', source => source.replace(preview, batch).replace(completion, `${completion}\n        stopOfflineBatches();`)],
];

const hash = source => createHash('sha256').update(source).digest('hex');
const changes = [];
for (const [file, original, patched, apply] of patches) {
  const path = join(baileys, file);
  const source = readFileSync(path, 'utf8');
  const current = hash(source);
  if (current === patched) continue;
  assert.equal(current, original, `Unexpected Baileys file: ${file}; reinstall from the lockfile or review the patch`);
  const result = apply(source);
  assert.equal(hash(result), patched, `Baileys patch output mismatch: ${file}`);
  changes.push([path, result]);
}
for (const [path, result] of changes) writeFileSync(path, result);
