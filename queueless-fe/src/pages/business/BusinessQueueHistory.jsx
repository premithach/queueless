import { useCallback, useEffect, useState } from 'react';

import { getQueueHistory } from '../../api/businessApi';

import BusinessServiceSelector from '../../components/business/BusinessServiceSelector';

import BackButton from '../../components/common/BackButton';

import './BusinessQueueHistory.scss';

const BusinessQueueHistory = () => {
  const [queue, setQueue] = useState(null);
  const [result, setResult] = useState(null);
  const queueId = queue?.id;
  const current = result?.queueId === queueId ? result : null;
  const loading = Boolean(queueId && !current);
  const error = current?.error;
  const history = current?.rows;

  const handleQueueChange = useCallback((selectedQueue) => {
    setQueue(selectedQueue);
  }, []);

  useEffect(() => {
    if (!queueId) return;
    let active = true;
    getQueueHistory(queueId)
      .then((rows) => {
        if (active) setResult({ queueId, rows });
      })
      .catch((err) => {
        if (active) setResult({ queueId, error: err.message });
      });
    return () => {
      active = false;
    };
  }, [queueId]);

  return (
    <div className="business-history">
      <BackButton label="Back to Business Queue" />

      <div className="history-header">
        <div>
          <p className="history-eyebrow">BUSINESS</p>
          <h1>Queue History</h1>
          <p className="history-description">
            View completed and previous customer activity.
          </p>
        </div>

        {queue && <div className="history-queue-status">Queue #{queue.id}</div>}
      </div>

      <div className="service-selector-container">
        <BusinessServiceSelector onQueueChange={handleQueueChange} />
      </div>

      {loading && (
        <div className="history-message">Loading queue history...</div>
      )}

      {error && <div className="history-error">{error}</div>}

      {queue && history && (
        <section className="history-card">
          {history.length === 0 ? (
            <div className="empty-history">
              <h2>No queue history</h2>
              <p>There are no previous customers for this service.</p>
            </div>
          ) : (
            <div className="history-table-wrapper">
              <table className="history-table">
                <thead>
                  <tr>
                    <th scope="col">Token</th>
                    <th scope="col">Customer</th>
                    <th scope="col">Status</th>
                    <th scope="col">Joined</th>
                    <th scope="col">Called</th>
                    <th scope="col">Completed</th>
                  </tr>
                </thead>

                <tbody>
                  {history.map((token) => (
                    <tr key={token.id}>
                      <td data-label="Token">
                        <strong>#{token.token_number}</strong>
                      </td>

                      <td data-label="Customer">{token.customer_name}</td>

                      <td data-label="Status">
                        <span
                          className={`history-status status-${token.status.toLowerCase()}`}
                        >
                          {token.status}
                        </span>
                      </td>

                      <td data-label="Joined">{new Date(token.joined_at).toLocaleString()}</td>

                      <td data-label="Called">
                        {token.called_at
                          ? new Date(token.called_at).toLocaleString()
                          : '-'}
                      </td>

                      <td data-label="Completed">
                        {token.completed_at
                          ? new Date(token.completed_at).toLocaleString()
                          : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default BusinessQueueHistory;
