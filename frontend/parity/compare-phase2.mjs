import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [reference, candidate, appearance] = process.argv.slice(2);
assert(reference && candidate && (!appearance || ['--lawet', '--lawet-shell', '--lawet-conversation', '--lawet-reliability'].includes(appearance)), 'Usage: node frontend/parity/compare-phase2.mjs <baseline-evidence> <candidate-evidence> [--lawet|--lawet-shell|--lawet-conversation|--lawet-reliability]');
const reliability = appearance === '--lawet-reliability';
const conversation = reliability || appearance === '--lawet-conversation';
const json = async (dir, file) => JSON.parse(await readFile(join(dir, file), 'utf8'));
const [before, after, maintenanceBefore, maintenanceAfter, refinement] = await Promise.all([
  json(reference, 'parity/browser-parity.json'), json(candidate, 'parity/browser-parity.json'),
  json(reference, 'maintenance.json'), json(candidate, 'maintenance.json'), json(candidate, 'refinement/measurements.json'),
]);
assert.equal(after.scenarios.length, 12);
assert.deepEqual(after.unexpected, []);
assert.deepEqual(after.interceptionErrors, []);
assert.equal(after.blocker, undefined);
const inspector = { ...before.layoutOnly.inspector };
if (appearance) inspector.bodyBackground = 'rgb(246, 247, 248)';
if (appearance === '--lawet-shell' || conversation) {
  inspector.mainWidth = inspector.mainScrollWidth = 1440 - 192;
  inspector.transcriptWidth = inspector.transcriptScrollWidth = 1440 - 192 - 324 - 306;
}
// Phase 3A changes physical density; compare only the named pixel fields differently.
function withoutPixels({ top, height, viewport, ...state }) { return state; }
function layout({ before, after, anchor, ...trafficAndInspector }) {
  return { ...trafficAndInspector, before: withoutPixels(before), after: withoutPixels(after) };
}
const expectedLayout = { ...before.layoutOnly, inspector };
if (conversation) {
  assert.deepEqual(after.layoutOnly.anchor, { sameOwner: true, sameLatest: true, latestVisible: true, messages: 20, scrolling: true });
  assert(after.pagingAnchor.sameOwner && after.pagingAnchor.sameLatest && after.pagingAnchor.messages === 28 && after.pagingAnchor.scrolling);
  assert.deepEqual(layout(after.layoutOnly), layout(expectedLayout));
} else assert.deepEqual(after.layoutOnly, expectedLayout);
if (!reliability) assert(after.comparison.sharedHttpEventMultisetMatches);
assert(after.comparison.sharedSocketEventMultisetMatches);
assert.equal(before.rest.events.length, 122);
assert.equal(after.rest.events.length, reliability ? 118 : 122);
assert.equal(after.socket.events.length, 101);
assert(after.comparison.scenarios.every(s => s.baseline === 'pass' && s.current === 'pass' && (reliability || s.restCountsMatch) && s.socketCountsMatch));
function outcomes(report) {
  return report.scenarios.map(({ name, status, observed }) => {
    if (conversation && observed && name === 'layout-only thread resize, theme, inspector and screenshot matrix') {
      const { scrollBefore, scrollAfter, ...behavior } = observed;
      observed = behavior;
    } else if (conversation && observed && name === 'older transcript and failed then successful send') {
      observed = { ...observed, paging: { before: withoutPixels(observed.paging.before), after: withoutPixels(observed.paging.after) } };
    }
    return [name, status, observed];
  });
}
const expectedOutcomes = outcomes(before);
if (reliability) {
  const [, , send] = expectedOutcomes.find(([name]) => name === 'older transcript and failed then successful send');
  assert.equal(send.failedDraftRetained, false);
  send.failedDraftRetained = true;
}
assert.deepEqual(outcomes(after), expectedOutcomes);

// Compare dependent streams in order, without imposing response order on independent reads or sockets.
const causalRest = events => ({
  mutations: events.filter(e => e.method === 'PUT' || e.method === 'DELETE' || (e.method === 'POST' && !e.path.endsWith('/read'))),
  pagination: events.filter(e => e.method === 'GET' && e.path === '/tickets' && e.query.status === 'open'),
  transcript: events.filter(e => e.path.startsWith('/messages/')),
  retry: events.filter(e => e.path === '/auth/refresh_token' || e.path === '/auth/logout' || (e.path === '/tickets' && e.status === 403)),
});
function causalSocket(events) {
  const connections = new Map(), emissions = [];
  for (const { connection, ...event } of events) {
    if (connection === undefined) emissions.push(event);
    else {
      if (!connections.has(connection)) connections.set(connection, []);
      connections.get(connection).push(event);
    }
  }
  return { connections: [...connections.values()].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))), emissions };
}
function connectionLifecycle(events) {
  const connections = new Map();
  return events.filter(e => e.event === 'connect' || e.event === 'disconnect').map(e => {
    if (!connections.has(e.connection)) connections.set(e.connection, connections.size);
    return { event: e.event, connection: connections.get(e.connection) };
  });
}
const eventCount = counts => Object.values(counts).reduce((total, n) => total + n, 0);
const obsoleteReads = {
  'current and off-thread incoming, outgoing suppression and read cleanup': [102],
  'open, pending and resolved tabs; ticket switching and cleanup': [101, 102],
  'staged attachment, rapid switches and ticket lifecycle': [102],
};
function traces(report, removeObsoleteReads = false) {
  let rest = 0, socket = 0;
  return report.scenarios.map(s => {
    const events = report.rest.events.slice(rest, rest += eventCount(s.restCounts));
    for (const id of removeObsoleteReads ? obsoleteReads[s.name] ?? [] : []) {
      const page = events.findIndex(e => e.method === 'GET' && e.path === `/messages/${id}` && e.query.pageNumber === '1');
      assert(page > 0, `${s.name}: missing initial page for ${id}`);
      const receipt = { method: 'POST', path: `/messages/${id}/read`, query: {}, authorization: 'synthetic-bearer', status: 200 };
      const index = events.findIndex(e => e.method === 'POST' && e.path === receipt.path);
      assert(index >= 0 && index < page, `${s.name}: expected stale receipt before page 1 for ${id}`);
      assert.deepEqual(events.splice(index, 1)[0], receipt);
    }
    return { name: s.name, rest: causalRest(events),
      ...(reliability && { restMultiset: events.map(e => JSON.stringify(e)).sort() }),
      socket: causalSocket(report.socket.events.slice(socket, socket += eventCount(s.socketCounts)),
    ) };
  });
}
assert.deepEqual(traces(after), traces(before, reliability));
assert.deepEqual(connectionLifecycle(after.socket.events), connectionLifecycle(before.socket.events));
const { browser: _before, ...expected } = maintenanceBefore;
const { browser: _after, ...actual } = maintenanceAfter;
assert.equal(actual.status, 'pass');
assert.deepEqual(actual, expected);
assert.equal(Object.keys(refinement.checks).length, 14);
assert.deepEqual(refinement.failures, []);
assert.deepEqual(refinement.unexpected, []);
assert.deepEqual(refinement.interceptionErrors, []);
const result = { journeys: 12, restEvents: after.rest.events.length, socketEvents: 101, orderedScenarioTracesMatch: true,
  ...(reliability && { referenceRestEvents: 122, removedBeforeFirstPageReadsByJourney: obsoleteReads }),
  exactScenarioOutcomesMatch: !conversation, ...(reliability && { approvedScenarioDelta: { name: 'older transcript and failed then successful send', field: 'failedDraftRetained', before: false, after: true } }),
  ...(conversation && { ...(reliability ? { scenarioBehaviorMatchesExceptScrollPixelsAndApprovedDelta: true } : { scenarioBehaviorMatchesExceptScrollPixels: true }),
    scrollAssertions: ['same scroll owner', 'retained latest bubble', 'latest visible after layout', '28 messages and taller surface after paging'] }),
  focusedChecks: 14, maintenanceExactExceptBrowser: true };
await writeFile(join(candidate, 'comparison.json'), `${JSON.stringify(result, null, 2)}\n`);
console.log(result);
