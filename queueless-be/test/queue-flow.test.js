const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../src/db/connection');
const controller = require('../src/controllers/queueTokenController');
const service = require('../src/services/queueTokenService');

for (const [status, queueStatus, called, actor, eta] of [
  ['WAITING', 'PAUSED', false, null, null],
  ['WAITING', 'OPEN', false, null, 10],
  ['CANCELLED', 'OPEN', true, 'BUSINESS', 10],
  ['CANCELLED', 'OPEN', false, 'CUSTOMER', 10],
]) {
  test([status, queueStatus, actor].join(' '), (t) => {
    t.mock.method(db, 'query', (sql, args, callback) => {
      if (sql.includes('queue_tokens.*')) {
        assert.match(sql, /queues.status AS queue_status/);
        callback(null, [{ business_id: 7, token_number: 3, status, called_at: called ? new Date() : null, queue_status: queueStatus }]);
      } else {
        callback(null, [{ people_ahead: 2, average_service_time: 5 }]);
      }
    });
    let data;
    controller.getStatus({}, {
      writeHead(code) { assert.equal(code, 200); },
      end(body) { data = JSON.parse(body); },
    }, 1, 3);
    assert.equal(data.business_id, 7);
    assert.equal(data.queue_status, queueStatus);
    assert.equal(data.cancelled_by, actor);
    assert.equal(data.estimated_wait_minutes, eta);
  });
}

test('withdrawal cannot overwrite a concurrent call', (t) => {
  t.mock.method(db, 'query', (sql, args, callback) => {
    if (sql.includes('UPDATE')) {
      assert.match(sql, /AND status = 'WAITING'/);
      callback(null, { affectedRows: 0 });
    } else {
      callback(null, [{ id: 1, user_id: 2, status: 'WAITING' }]);
    }
  });
  service.cancelToken(1, 2, (err, result) => {
    assert.ifError(err);
    assert.equal(result.error, 'TOKEN_CANNOT_BE_CANCELLED');
  });
});
