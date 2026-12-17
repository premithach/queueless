const test = require('node:test');
const assert = require('node:assert/strict');
const { promisify } = require('node:util');
const db = require('../src/db/connection');
const call = promisify(require('../src/services/queueService').callNextCustomer);

const waiting = { queue_status: 'OPEN', current_token: null, id: 42,
  token_number: 7, status: 'WAITING', customer_name: 'Test' };

for (const [row, error] of [
  [null, 'QUEUE_NOT_FOUND'],
  [{ ...waiting, queue_status: 'PAUSED' }, 'QUEUE_NOT_OPEN'],
  [{ ...waiting, id: null }, 'NO_WAITING_CUSTOMERS'],
  [{ ...waiting, status: 'SERVING' }, 'CUSTOMER_ALREADY_SERVING'],
]) {
  test(error + ' makes no writes', async (t) => {
    const query = t.mock.method(db, 'query', (sql, args, cb) => cb(null, row ? [row] : []));
    assert.equal((await call(1, 2)).error, error);
    assert.equal(query.mock.callCount(), 1);
  });
}

for (const affectedRows of [0, 2]) {
  test(affectedRows ? 'confirmed call returns customer details' : 'lost race does not advance again', async (t) => {
    const query = t.mock.method(db, 'query', (sql, args, cb) => {
      if (sql.includes('SELECT')) {
        assert.match(sql, /ORDER BY .*SERVING.*DESC, t.token_number/);
        return cb(null, [waiting]);
      }
      assert.match(sql, /q.status = 'OPEN'/);
      assert.match(sql, /t.status = 'WAITING'/);
      assert.match(sql, /q.current_token <=>/);
      assert.deepEqual(args, [1, 2, null, 42]);
      cb(null, { affectedRows });
    });
    const result = await call(1, 2);
    assert.equal(query.mock.callCount(), 2);
    if (!affectedRows) return assert.equal(result.error, 'QUEUE_CHANGED');
    assert.equal(result.customer_name, 'Test');
    assert.equal(result.status, 'SERVING');
    assert.equal(result.token_number, 7);
  });
}
