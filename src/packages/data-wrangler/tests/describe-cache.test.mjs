import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

// The pickers' kept reads (Docs/operations/briefs/picker-warm-cache.md): one request for a key, a failure not kept,
// refresh drops everything, a picker opened while a read is on its way shares that request, and the warm reads are
// the page's own requests, bounded and never started while the tab is hidden. The module has no screen code: it is
// compiled here as it is.
const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = readFileSync(new URL('../src/describeCache.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
const cache = {};
new Function('exports', compiled)(cache);

const good = (answer) => answer.ok;
/** A read that answers when told to. */
function held() {
  let settle;
  const promise = new Promise((resolve) => (settle = resolve));
  return { promise, settle };
}

test('one request for a key: a second ask gets the answer held, with no second read', async () => {
  const kept = cache.keptReads(good);
  let reads = 0;
  const read = async () => ({ ok: true, n: ++reads });
  const first = await kept.once('a', read);
  const second = await kept.once('a', read);
  assert.equal(reads, 1);
  assert.equal(second, first);
  await kept.once('b', read);
  assert.equal(reads, 2);
  assert.equal(kept.size(), 2);
});

test('a picker opened while a read is on its way shares that request', async () => {
  const kept = cache.keptReads(good);
  const wait = held();
  let reads = 0;
  const read = () => {
    reads++;
    return wait.promise;
  };
  const warm = kept.once('level', read);
  const picker = kept.once('level', read);
  assert.equal(reads, 1, 'the picker starts no request of its own');
  assert.equal(picker, warm);
  wait.settle({ ok: true });
  assert.deepEqual(await picker, { ok: true });
});

test('a failed read is not kept: everyone waiting sees the failure, and the next ask reads again', async () => {
  const kept = cache.keptReads(good);
  let reads = 0;
  const failing = async () => ({ ok: false, n: ++reads });
  const [one, two] = await Promise.all([kept.once('a', failing), kept.once('a', failing)]);
  assert.equal(reads, 1);
  assert.equal(one.ok, false);
  assert.equal(two, one);
  assert.equal(kept.holds('a'), false);
  const again = await kept.once('a', async () => ({ ok: true, n: ++reads }));
  assert.deepEqual(again, { ok: true, n: 2 });
  assert.equal(kept.holds('a'), true);
  // A read that rejects is not kept either, and the rejection reaches the asker.
  await assert.rejects(kept.once('b', async () => Promise.reject(new Error('no answer'))), /no answer/);
  assert.equal(kept.holds('b'), false);
});

test('refresh drops every read, also one on its way, which is not put back', async () => {
  const kept = cache.keptReads(good);
  let reads = 0;
  await kept.once('a', async () => ({ ok: true, n: ++reads }));
  const wait = held();
  const onItsWay = kept.once('b', () => wait.promise);
  kept.drop();
  assert.equal(kept.size(), 0);
  const fresh = await kept.once('a', async () => ({ ok: true, n: ++reads }));
  assert.equal(fresh.n, 2, 'read again after the drop');
  // The dropped read still answers whoever waited for it; a failure of it does not remove the newer read of the key.
  const newer = kept.once('b', async () => ({ ok: true, newer: true }));
  wait.settle({ ok: false });
  assert.deepEqual(await onItsWay, { ok: false });
  assert.deepEqual(await newer, { ok: true, newer: true });
  assert.equal(kept.holds('b'), true);
});

test('a request is its key whatever the order of its members; only the pickers\' parts are kept', () => {
  assert.equal(cache.requestKey({ part: 'table', table: 'fsdemo_technician', rows: false }), cache.requestKey({ rows: false, table: 'fsdemo_technician', part: 'table' }));
  assert.notEqual(cache.requestKey({ part: 'table', table: 'a' }), cache.requestKey({ part: 'table', table: 'a', rows: true }));
  assert.notEqual(cache.requestKey({ part: 'table', table: 'a', search: 'x', skills: { side: 'held', rows: [{ lookup: 'l' }] } }), cache.requestKey({ part: 'table', table: 'a', search: 'x', skills: { side: 'held', rows: [{ lookup: 'm' }] } }));
  assert.equal(cache.requestKey({ part: 'tables', resourceTable: undefined }), cache.requestKey({ part: 'tables' }));
  assert.deepEqual(['tables', 'table', 'sources', 'setup', 'condition', 'columns', undefined].map((part) => cache.isKept({ part })), [true, true, true, false, false, false, false]);
  assert.equal(cache.isKept(null), false);
});

/** A server of the warm reads: the list in three pages, the two tables, the user's level. */
function server() {
  const asked = [];
  const relationships = [
    { displayName: 'Created By', kind: 'lookup', lookup: 'createdby', table: 'systemuser' },
    { displayName: 'Modified By', kind: 'lookup', lookup: 'modifiedby', table: 'systemuser' },
    { displayName: 'Owner', kind: 'lookup', lookup: 'ownerid', table: 'owner' },
    { displayName: 'Region', kind: 'lookup', lookup: 'fsdemo_region', table: 'fsdemo_region' },
    { displayName: 'Jobs', kind: 'rows', lookup: 'createdby', table: 'new_job' },
  ];
  const read = async (request) => {
    asked.push(cache.requestKey(request));
    if (request.part === 'tables') return { tables: [], continuation: request.continuation === 'p2' ? undefined : request.continuation ? 'p2' : 'p1' };
    return { table: { columns: [], relationships: request.rows === undefined ? relationships : [] } };
  };
  return { asked, read };
}
const key = (request) => cache.requestKey(request);

test('the warm reads: with no tables only Connect\'s list, in its pages', async () => {
  const { asked, read } = server();
  const calls = await cache.warmReads(read, { resource: '', work: '' }, async () => undefined);
  assert.deepEqual(asked, [key({ part: 'tables' }), key({ part: 'tables', continuation: 'p1' }), key({ part: 'tables', continuation: 'p2' })]);
  assert.equal(calls, 3);
});

test('the warm reads: the page\'s own requests for both lists, both tables and the maker\'s and owner\'s levels, and no more', async () => {
  const { asked, read } = server();
  const calls = await cache.warmReads(read, { resource: 'fsdemo_technician', work: 'fsdemo_workorder' }, async () => undefined);
  const expected = [
    { part: 'tables' }, { part: 'tables', continuation: 'p1' }, { part: 'tables', continuation: 'p2' },
    { part: 'tables', resourceTable: 'fsdemo_technician' }, { part: 'tables', resourceTable: 'fsdemo_technician', continuation: 'p1' }, { part: 'tables', resourceTable: 'fsdemo_technician', continuation: 'p2' },
    { part: 'table', table: 'fsdemo_technician' }, { part: 'table', table: 'fsdemo_workorder' },
    { part: 'table', table: 'systemuser', rows: false }, { part: 'table', table: 'systemuser', rows: true },
    { part: 'table', table: 'owner', rows: false }, { part: 'table', table: 'owner', rows: true },
  ].map(key).sort();
  assert.deepEqual(asked.slice().sort(), expected, 'each level once, though both tables name it; no level of another lookup');
  assert.equal(calls, expected.length);
  assert.equal(cache.WARM_LEVELS, 2);
});

test('the warm reads follow a list for a bounded number of pages, and a failed read stops its own chain only', async () => {
  const asked = [];
  let page = 0;
  const endless = async (request) => {
    asked.push(request);
    if (request.part === 'tables') return { tables: [], continuation: 'p' + ++page };
    return null;
  };
  const calls = await cache.warmReads(endless, { resource: 'a', work: '' }, async () => undefined);
  assert.equal(asked.filter((request) => request.part === 'tables' && !request.resourceTable).length, cache.WARM_PAGES);
  assert.equal(asked.filter((request) => request.part === 'table').length, 1, 'the table\'s read failed: no level is read ahead from it');
  assert.equal(calls, 2 * cache.WARM_PAGES + 1);
});

test('nothing is asked while the tab is hidden: the reads start once it shows', async () => {
  const { asked, read } = server();
  const tab = held();
  const done = cache.warmReads(read, { resource: '', work: '' }, () => tab.promise);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(asked.length, 0);
  tab.settle();
  await done;
  assert.equal(asked.length, 3);
});

test('through the kept reads the warm reads and a picker make one request for a key', async () => {
  const { asked, read } = server();
  const kept = cache.keptReads((answer) => answer !== null);
  const viaCache = (request) => kept.once(key(request), () => read(request));
  const warm = cache.warmReads(viaCache, { resource: 'fsdemo_technician', work: 'fsdemo_workorder' }, async () => undefined);
  // A picker opens on the user's level while the warm reads run, and Connect asks its list.
  const picker = viaCache({ rows: false, table: 'systemuser', part: 'table' });
  const list = viaCache({ part: 'tables' });
  await Promise.all([warm, picker, list]);
  await cache.warmReads(viaCache, { resource: 'fsdemo_technician', work: 'fsdemo_workorder' }, async () => undefined);
  assert.equal(asked.length, new Set(asked).size, 'no request was made twice');
  assert.equal(asked.length, 12);
});
