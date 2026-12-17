const test = require('node:test');
const assert = require('node:assert/strict');
const { promisify } = require('node:util');
const db = require('../src/db/connection');
const service = require('../src/services/queueService');
const join = promisify(require('../src/services/queueTokenService').joinQueue);

for (const [method, status] of [
  ['completeCurrentCustomer', 'COMPLETED'],
  ['skipCurrentCustomer', 'SKIPPED'],
  ['cancelCurrentCustomer', 'CANCELLED'],
]) {
  for (const changed of [0, 2]) {
    test(method + ' affected rows ' + changed, async (t) => {
      const query = t.mock.method(db, 'query', (sql, args, cb) => {
        if (sql.includes('SELECT')) return cb(null, [{ current_token: 8 }]);
        assert.match(sql, /q.current_token = NULL/);
        assert.match(sql, /t.status = 'SERVING'/);
        assert.deepEqual(args, [status, status, 1, 2, 8]);
        cb(null, { affectedRows: changed });
      });
      const result = await promisify(service[method])(1, 2);
      assert.equal(query.mock.callCount(), 2);
      if (changed) assert.equal(result[status.toLowerCase() + '_token'], 8);
      else assert.equal(result.error, 'CURRENT_CUSTOMER_NOT_FOUND');
    });
  }
}

for (const scenario of ['new', 'duplicate', 'failure']) {
  test('join transaction ' + scenario, async (t) => {
    const events = [];
    const connection = {
      beginTransaction: async () => events.push('begin'),
      commit: async () => events.push('commit'),
      rollback: async () => events.push('rollback'),
      release: () => events.push('release'),
      async query(sql) {
        if (sql.includes('INSERT')) {
          if (scenario === 'failure') throw Error('insert failed');
          return [{ insertId: 83 }];
        }
        assert.match(sql, /FOR UPDATE/);
        if (sql.includes('services s')) return [[{ status: 'OPEN', service_id: 3 }]];
        if (sql.includes('t.user_id')) return [scenario === 'duplicate' ? [{ id: 30 }] : []];
        return [[{ token_number: 6 }]];
      },
    };
    t.mock.method(db, 'promise', () => ({ getConnection: async () => connection }));
    if (scenario === 'failure') await assert.rejects(join(1, 2), /insert failed/);
    else {
      const result = await join(1, 2);
      if (scenario === 'duplicate') assert.equal(result.token.id, 30);
      else assert.equal(result.token_number, 7);
    }
    assert.deepEqual(events, ['begin', scenario === 'failure' ? 'rollback' : 'commit', 'release']);
  });
}
