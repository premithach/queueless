const db = require('../db/connection');

function getQueueByServiceId(serviceId, callback) {
  const query = `
    SELECT *
    FROM queues
    WHERE service_id = ?
  `;

  db.query(query, [serviceId], (error, results) => {
    if (error) {
      callback(error, null);
      return;
    }

    callback(null, results[0]);
  });
}

function callNextCustomer(queueId, businessId, callback) {
  // Prefer a serving token, then the first waiting token in FIFO order.
  const select = `
    SELECT q.status AS queue_status, q.current_token,
           t.id, t.user_id, t.token_number, t.status, t.joined_at, t.called_at,
           u.name AS customer_name
    FROM queues q
    LEFT JOIN queue_tokens t ON t.queue_id = q.id
      AND t.status IN ('SERVING', 'WAITING')
    LEFT JOIN users u ON u.id = t.user_id
    WHERE q.id = ? AND q.business_id = ?
    ORDER BY (t.status = 'SERVING') DESC, t.token_number, t.id
    LIMIT 1
  `;

  db.query(select, [queueId, businessId], (error, rows) => {
    if (error) return callback(error);
    const row = rows[0];
    if (!row) return callback(null, { error: 'QUEUE_NOT_FOUND' });
    if (row.queue_status !== 'OPEN') return callback(null, { error: 'QUEUE_NOT_OPEN' });
    if (!row.id) return callback(null, { error: 'NO_WAITING_CUSTOMERS' });

    const { queue_status, current_token, ...fields } = row;
    const token = { ...fields, queue_id: queueId };
    if (row.status === 'SERVING') {
      return callback(null, { error: 'CUSTOMER_ALREADY_SERVING', token });
    }

    // Claim both rows atomically. A concurrent call, pause or withdrawal
    // must never cause this request to advance to a different customer.
    const claim = `
      UPDATE queues q
      JOIN queue_tokens t ON t.queue_id = q.id
      SET q.current_token = t.token_number,
          t.status = 'SERVING', t.called_at = CURRENT_TIMESTAMP
      WHERE q.id = ? AND q.business_id = ? AND q.status = 'OPEN'
        AND q.current_token <=> ? AND t.id = ? AND t.status = 'WAITING'
    `;
    db.query(claim, [queueId, businessId, current_token, row.id], (err, result) => {
      if (err) return callback(err);
      if (!result.affectedRows) return callback(null, { error: 'QUEUE_CHANGED' });
      callback(null, { ...token, status: 'SERVING' });
    });
  });
}

function completeCurrentCustomer(queueId, businessId, callback) {
  const queueQuery = `
      SELECT id, business_id, current_token
      FROM queues
      WHERE id = ?
      AND business_id = ?
    `;

  db.query(queueQuery, [queueId, businessId], (error, queues) => {
    if (error) {
      callback(error, null);
      return;
    }

    if (queues.length === 0) {
      callback(null, {
        error: 'QUEUE_NOT_FOUND',
      });
      return;
    }

    const queue = queues[0];

    if (!queue.current_token) {
      callback(null, {
        error: 'NO_CURRENT_CUSTOMER',
      });
      return;
    }

    const updateTokenQuery = `
        UPDATE queue_tokens
        SET
          status = 'COMPLETED',
          completed_at = CURRENT_TIMESTAMP
        WHERE queue_id = ?
        AND token_number = ?
        AND status = 'SERVING'
      `;

    db.query(
      updateTokenQuery,
      [queueId, queue.current_token],
      (error, result) => {
        if (error) {
          callback(error, null);
          return;
        }

        if (result.affectedRows === 0) {
          callback(null, {
            error: 'CURRENT_CUSTOMER_NOT_FOUND',
          });
          return;
        }

        const updateQueueQuery = `
            UPDATE queues
            SET current_token = NULL
            WHERE id = ?
            AND business_id = ?
          `;

        db.query(updateQueueQuery, [queueId, businessId], (error) => {
          if (error) {
            callback(error, null);
            return;
          }

          callback(null, {
            queue_id: queueId,
            completed_token: queue.current_token,
            status: 'COMPLETED',
          });
        });
      }
    );
  });
}

function createQueue(serviceId, businessId, callback) {
  // Make sure the service belongs to this business
  const checkServiceQuery = `
      SELECT id
      FROM services
      WHERE id = ?
      AND business_id = ?
    `;

  db.query(checkServiceQuery, [serviceId, businessId], (error, services) => {
    if (error) {
      callback(error, null);
      return;
    }

    if (services.length === 0) {
      callback(null, {
        error: 'SERVICE_NOT_FOUND',
      });
      return;
    }

    // Make sure this service doesn't already have a queue
    const checkQueueQuery = `
          SELECT id
          FROM queues
          WHERE service_id = ?
        `;

    db.query(checkQueueQuery, [serviceId], (error, queues) => {
      if (error) {
        callback(error, null);
        return;
      }

      if (queues.length > 0) {
        callback(null, {
          error: 'QUEUE_ALREADY_EXISTS',
        });
        return;
      }

      const createQueueQuery = `
              INSERT INTO queues
              (business_id, service_id, status)
              VALUES (?, ?, 'CLOSED')
            `;

      db.query(createQueueQuery, [businessId, serviceId], (error, result) => {
        if (error) {
          callback(error, null);
          return;
        }

        callback(null, {
          id: result.insertId,
          business_id: Number(businessId),
          service_id: Number(serviceId),
          status: 'CLOSED',
          current_token: null,
        });
      });
    });
  });
}

function updateQueueStatus(queueId, businessId, status, callback) {
  const validStatuses = ['OPEN', 'PAUSED', 'CLOSED'];

  if (!validStatuses.includes(status)) {
    callback(null, {
      error: 'INVALID_STATUS',
    });
    return;
  }

  const findQueueQuery = `
      SELECT id, business_id, service_id, status, current_token
      FROM queues
      WHERE id = ?
      AND business_id = ?
    `;

  db.query(findQueueQuery, [queueId, businessId], (error, queues) => {
    if (error) {
      callback(error, null);
      return;
    }

    if (queues.length === 0) {
      callback(null, {
        error: 'QUEUE_NOT_FOUND',
      });
      return;
    }

    const queue = queues[0];

    // Don't allow changing to the same status
    if (queue.status === status) {
      callback(null, {
        error: 'ALREADY_IN_STATUS',
        status,
      });
      return;
    }

    const updateQuery = `
          UPDATE queues
          SET status = ?
          WHERE id = ?
          AND business_id = ?
        `;

    db.query(updateQuery, [status, queueId, businessId], (error) => {
      if (error) {
        callback(error, null);
        return;
      }

      callback(null, {
        id: queue.id,
        business_id: queue.business_id,
        service_id: queue.service_id,
        status,
        current_token: queue.current_token,
      });
    });
  });
}

function skipCurrentCustomer(queueId, businessId, callback) {
  const queueQuery = `
      SELECT id, business_id, current_token
      FROM queues
      WHERE id = ?
      AND business_id = ?
    `;

  db.query(queueQuery, [queueId, businessId], (error, queues) => {
    if (error) {
      callback(error, null);
      return;
    }

    if (queues.length === 0) {
      callback(null, {
        error: 'QUEUE_NOT_FOUND',
      });
      return;
    }

    const queue = queues[0];

    if (!queue.current_token) {
      callback(null, {
        error: 'NO_CURRENT_CUSTOMER',
      });
      return;
    }

    const updateTokenQuery = `
        UPDATE queue_tokens
        SET
          status = 'SKIPPED'
        WHERE queue_id = ?
        AND token_number = ?
        AND status = 'SERVING'
      `;

    db.query(
      updateTokenQuery,
      [queueId, queue.current_token],
      (error, result) => {
        if (error) {
          callback(error, null);
          return;
        }

        if (result.affectedRows === 0) {
          callback(null, {
            error: 'CURRENT_CUSTOMER_NOT_FOUND',
          });
          return;
        }

        const updateQueueQuery = `
            UPDATE queues
            SET current_token = NULL
            WHERE id = ?
            AND business_id = ?
          `;

        db.query(updateQueueQuery, [queueId, businessId], (error) => {
          if (error) {
            callback(error, null);
            return;
          }

          callback(null, {
            queue_id: queueId,
            skipped_token: queue.current_token,
            status: 'SKIPPED',
          });
        });
      }
    );
  });
}

function cancelCurrentCustomer(queueId, businessId, callback) {
  const queueQuery = `
      SELECT id, business_id, current_token
      FROM queues
      WHERE id = ?
      AND business_id = ?
    `;

  db.query(queueQuery, [queueId, businessId], (error, queues) => {
    if (error) {
      callback(error, null);
      return;
    }

    if (queues.length === 0) {
      callback(null, {
        error: 'QUEUE_NOT_FOUND',
      });
      return;
    }

    const queue = queues[0];

    if (!queue.current_token) {
      callback(null, {
        error: 'NO_CURRENT_CUSTOMER',
      });
      return;
    }

    const updateTokenQuery = `
        UPDATE queue_tokens
        SET status = 'CANCELLED'
        WHERE queue_id = ?
        AND token_number = ?
        AND status = 'SERVING'
      `;

    db.query(
      updateTokenQuery,
      [queueId, queue.current_token],
      (error, result) => {
        if (error) {
          callback(error, null);
          return;
        }

        if (result.affectedRows === 0) {
          callback(null, {
            error: 'CURRENT_CUSTOMER_NOT_FOUND',
          });
          return;
        }

        const updateQueueQuery = `
            UPDATE queues
            SET current_token = NULL
            WHERE id = ?
            AND business_id = ?
          `;

        db.query(updateQueueQuery, [queueId, businessId], (error) => {
          if (error) {
            callback(error, null);
            return;
          }

          callback(null, {
            queue_id: queueId,
            cancelled_token: queue.current_token,
            status: 'CANCELLED',
          });
        });
      }
    );
  });
}

module.exports = {
  getQueueByServiceId,
  callNextCustomer,
  completeCurrentCustomer,
  createQueue,
  updateQueueStatus,
  skipCurrentCustomer,
  cancelCurrentCustomer,
};
