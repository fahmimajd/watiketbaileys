const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const baileys = join(__dirname, '../node_modules/@whiskeysockets/baileys');
assert.equal(require(join(baileys, 'package.json')).version, '7.0.0', 'Review the Baileys patch before changing versions');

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
const path = join(baileys, 'lib/Socket/socket.js');
const hash = source => createHash('sha256').update(source).digest('hex');
const source = readFileSync(path, 'utf8');
const patched = '2a6b00dbe373e7e7dd2e2bd9be098446ad1a789ce7e26f22bba9896d0eacb685';
if (hash(source) !== patched) {
  assert.equal(hash(source), 'ff8b19ff02491fa080ee371f066d49c94acb903207dd0d9fdb5548e5a594fb4a', 'Unexpected Baileys socket.js; reinstall from the lockfile or review the patch');
  const result = source.replace(preview, batch).replace(completion, `${completion}\n        stopOfflineBatches();`);
  assert.equal(hash(result), patched, 'Baileys patch output mismatch: socket.js');
  writeFileSync(path, result);
}
