const db = require('../db/connection');

function getServicesByBusinessId(businessId, callback) {
  const query = `
    SELECT s.*, q.id AS queue_id, q.status AS queue_status
    FROM services s
    LEFT JOIN queues q ON q.service_id = s.id AND q.business_id = s.business_id
    WHERE s.business_id = ?
    ORDER BY s.id
  `;

  db.query(query, [businessId], (error, results) => {
    if (error) {
      callback(error, null);
      return;
    }

    callback(null, results);
  });
}

function createService(
  businessId,
  name,
  description,
  averageServiceTime,
  callback
) {
  db.getConnection((error, connection) => {
    if (error) return callback(error, null);
    insertService(
      connection,
      businessId,
      name,
      description,
      averageServiceTime,
      (err, result) => {
        connection.release();
        callback(err, result);
      }
    );
  });
}

function insertService(
  db,
  businessId,
  name,
  description,
  averageServiceTime,
  callback
) {
  db.beginTransaction((error) => {
    if (error) {
      callback(error, null);
      return;
    }

    const createServiceQuery = `
      INSERT INTO services
      (business_id, name, description, average_service_time)
      VALUES (?, ?, ?, ?)
    `;

    db.query(
      createServiceQuery,
      [businessId, name, description || null, averageServiceTime],
      (error, serviceResult) => {
        if (error) {
          db.rollback(() => {
            callback(error, null);
          });

          return;
        }

        const serviceId = serviceResult.insertId;

        const createQueueQuery = `
          INSERT INTO queues
          (business_id, service_id, status)
          VALUES (?, ?, 'OPEN')
        `;

        db.query(
          createQueueQuery,
          [businessId, serviceId],
          (error, queueResult) => {
            if (error) {
              db.rollback(() => {
                callback(error, null);
              });

              return;
            }

            db.commit((error) => {
              if (error) {
                db.rollback(() => {
                  callback(error, null);
                });

                return;
              }

              callback(null, {
                id: serviceId,
                business_id: Number(businessId),
                name,
                description: description || null,
                average_service_time: averageServiceTime,
                queue: {
                  id: queueResult.insertId,
                  business_id: Number(businessId),
                  service_id: serviceId,
                  status: 'OPEN',
                  current_token: null,
                },
              });
            });
          }
        );
      }
    );
  });
}

function updateService(
  serviceId,
  businessId,
  name,
  description,
  averageServiceTime,
  callback
) {
  // First make sure the service belongs to this business
  const checkQuery = `
      SELECT id
      FROM services
      WHERE id = ?
      AND business_id = ?
    `;

  db.query(checkQuery, [serviceId, businessId], (error, services) => {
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

    const updateQuery = `
          UPDATE services
          SET
            name = ?,
            description = ?,
            average_service_time = ?
          WHERE id = ?
          AND business_id = ?
        `;

    db.query(
      updateQuery,
      [name, description || null, averageServiceTime, serviceId, businessId],
      (error) => {
        if (error) {
          callback(error, null);
          return;
        }

        callback(null, {
          id: Number(serviceId),
          business_id: Number(businessId),
          name,
          description: description || null,
          average_service_time: averageServiceTime,
        });
      }
    );
  });
}

function deleteService(serviceId, businessId, callback) {
  const checkQuery = `
      SELECT id
      FROM services
      WHERE id = ?
      AND business_id = ?
    `;

  db.query(checkQuery, [serviceId, businessId], (error, services) => {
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
          error: 'SERVICE_HAS_QUEUE',
        });
        return;
      }

      const deleteQuery = `
              DELETE FROM services
              WHERE id = ?
              AND business_id = ?
            `;

      db.query(deleteQuery, [serviceId, businessId], (error) => {
        if (error) {
          callback(error, null);
          return;
        }

        callback(null, {
          id: Number(serviceId),
          message: 'Service deleted successfully',
        });
      });
    });
  });
}

module.exports = {
  getServicesByBusinessId,
  createService,
  updateService,
  deleteService,
};
