import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, mutate } from '../src/api/read.js';

test('only identical concurrent reads share a response', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json([]));
  const first = read('/history');
  assert.equal(read('/history'), first);
  await Promise.all([first, read('/history', { headers: { Authorization: 'other' } })]);
  assert.equal(fetch.mock.callCount(), 2);
  await read('/history');
  assert.equal(fetch.mock.callCount(), 3);
});

test('a successful action invalidates earlier reads', async (t) => {
  let resolve;
  t.mock.method(globalThis, 'fetch', async (_, options) =>
    options.method ? Response.json({}) : new Promise((done) => { resolve = done; })
  );
  const old = read('/queue');
  const finishOld = resolve;
  await mutate('/queue', { method: 'PATCH' });
  const fresh = read('/queue');
  assert.notEqual(old, fresh);
  finishOld(Response.json({}));
  await old;
  assert.equal(read('/queue'), fresh);
  resolve(Response.json({}));
  await fresh;
});
