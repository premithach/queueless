import { useCallback, useState } from 'react';
import useQueueSnapshot from '../../hooks/useQueueSnapshot';

import {
  callNextCustomer,
  cancelCurrentCustomer,
  completeCurrentCustomer,
  skipCurrentCustomer,
  updateQueueStatus,
} from '../../api/businessApi';

import BusinessServiceSelector from '../../components/business/BusinessServiceSelector';
import BusinessServiceManager from '../../components/business/BusinessServiceManager';

import BackButton from '../../components/common/BackButton';

import './BusinessQueue.scss';

const BusinessQueue = () => {
  const [queue, setQueue] = useState(null);
  const [callingNext, setCallingNext] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [serviceRefreshKey, setServiceRefreshKey] = useState(0);
  const [error, setError] = useState('');

  const [revision, setRevision] = useState(0);
  const busy = callingNext || actionLoading || statusLoading;
  const { tokens, loading, hasData, refreshing, confirmCall, status: queueStatus, error: refreshError } =
    useQueueSnapshot(queue, { busy, revision });
  const locked = busy || !hasData || refreshing || Boolean(refreshError);
  const canCall = queueStatus === 'OPEN' && !locked &&
    tokens.some((token) => token.status === 'WAITING') &&
    !tokens.some((token) => token.status === 'SERVING');

  const handleCallNext = async () => {
    if (!queue?.id || !canCall) {
      return;
    }

    setCallingNext(true);
    setError('');

    try {
      const token = await callNextCustomer(queue.id);
      confirmCall(token);
    } catch (error) {
      setError(error.name === 'TimeoutError' || error.name === 'TypeError'
        ? 'Call confirmation delayed. Check the refreshed queue before trying again.'
        : error.message);
    } finally {
      setRevision((value) => value + 1);
      setCallingNext(false);
    }
  };

  const handleCustomerAction = async (action) => {
    if (!queue?.id || locked) {
      return;
    }

    setActionLoading(true);
    setError('');

    try {
      if (action === 'complete') {
        await completeCurrentCustomer(queue.id);
      }

      if (action === 'skip') {
        await skipCurrentCustomer(queue.id);
      }

      if (action === 'cancel') {
        await cancelCurrentCustomer(queue.id);
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setRevision((value) => value + 1);
      setActionLoading(false);
    }
  };

  const handleQueueStatusChange = async (status) => {
    if (!queue?.id || locked) {
      return;
    }

    setStatusLoading(true);
    setError('');

    try {
      await updateQueueStatus(queue.id, status);
    } catch (error) {
      setError(error.message);
    } finally {
      setRevision((value) => value + 1);
      setStatusLoading(false);
    }
  };

  const handleQueueChange = useCallback((selectedQueue) => {
    setQueue(selectedQueue);
    setError('');
  }, []);

  const handleServiceCreated = useCallback(() => {
    setServiceRefreshKey((previous) => previous + 1);
  }, []);

  const currentCustomer = tokens.find(
    (token) => token.status === 'SERVING'
  );

  const waitingCustomers = tokens.filter(
    (token) => token.status === 'WAITING'
  );

  const previousCustomers = tokens.filter(
    (token) =>
      token.status === 'COMPLETED' ||
      token.status === 'SKIPPED' ||
      token.status === 'CANCELLED'
  );

  return (
    <div className="business-queue">
      <BackButton label="Back to Dashboard" />

      <div className="queue-header">
        <h1>Queue Management</h1>

        {queue && (
          <div className="queue-status">
            <span
              className={`status-dot status-${queueStatus.toLowerCase()}`}
            />

            {queueStatus}
          </div>
        )}
      </div>

      <BusinessServiceManager
        onServiceCreated={handleServiceCreated}
      />

      <div className="service-selector-container">
        <BusinessServiceSelector
          onQueueChange={handleQueueChange}
          refreshKey={serviceRefreshKey}
        />
      </div>

      {loading && <p>Loading queue...</p>}

      {(error || refreshError) && (
        <p className="error-message">
          {error || refreshError}
        </p>
      )}

      {queue && hasData && (
        <>
          <div className="queue-actions">
            {queueStatus === 'OPEN' && (
              <button
                type="button"
                className="pause-button"
                onClick={() =>
                  handleQueueStatusChange('PAUSED')
                }
                disabled={locked}
              >
                {statusLoading
                  ? 'Pausing...'
                  : 'Pause Queue'}
              </button>
            )}

            {queueStatus === 'PAUSED' && (
              <button
                type="button"
                className="resume-button"
                onClick={() =>
                  handleQueueStatusChange('OPEN')
                }
                disabled={locked}
              >
                {statusLoading
                  ? 'Resuming...'
                  : 'Resume Queue'}
              </button>
            )}

            <button
              type="button"
              className="call-next-button"
              onClick={handleCallNext}
              disabled={!canCall}
            >
              {callingNext
                ? 'Calling...'
                : 'Call Next Customer'}
            </button>
          </div>

          {currentCustomer && (
            <section className="queue-section">
              <h2>Current Customer</h2>

              <div className="current-customer">
                <div className="customer-info">
                  <div className="token-number">
                    #{currentCustomer.token_number}
                  </div>

                  <div>
                    <h3>
                      {currentCustomer.customer_name}
                    </h3>

                    <p>
                      Status: {currentCustomer.status}
                    </p>

                    <p>
                      Joined:{' '}
                      {new Date(
                        currentCustomer.joined_at
                      ).toLocaleString()}
                    </p>

                    {currentCustomer.called_at && (
                      <p>
                        Called:{' '}
                        {new Date(
                          currentCustomer.called_at
                        ).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>

                <div className="customer-actions">
                  <button
                    type="button"
                    className="complete-button"
                    onClick={() =>
                      handleCustomerAction(
                        'complete'
                      )
                    }
                    disabled={locked}
                  >
                    Complete
                  </button>

                  <button
                    type="button"
                    className="skip-button"
                    onClick={() =>
                      handleCustomerAction('skip')
                    }
                    disabled={locked}
                  >
                    Skip
                  </button>

                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() =>
                      handleCustomerAction('cancel')
                    }
                    disabled={locked}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </section>
          )}

          <section className="queue-section">
            <h2>Waiting Customers</h2>

            {waitingCustomers.length === 0 ? (
              <div className="empty-state">
                No waiting customers.
              </div>
            ) : (
              <div className="customer-list">
                {waitingCustomers.map((token) => (
                  <div
                    key={token.id}
                    className="customer-item"
                  >
                    <div className="customer-details">
                      <span className="token">
                        #{token.token_number}
                      </span>

                      <div>
                        <strong>
                          {token.customer_name}
                        </strong>

                        <p>
                          Joined:{' '}
                          {new Date(
                            token.joined_at
                          ).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <span className="customer-status">
                      {token.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="queue-section">
            <h2>Previous Customers</h2>

            {previousCustomers.length === 0 ? (
              <div className="empty-state">
                No previous customers.
              </div>
            ) : (
              <div className="customer-list">
                {previousCustomers.map((token) => (
                  <div
                    key={token.id}
                    className="customer-item"
                  >
                    <div className="customer-details">
                      <span className="token">
                        #{token.token_number}
                      </span>

                      <div>
                        <strong>
                          {token.customer_name}
                        </strong>

                        <p>
                          Joined:{' '}
                          {new Date(
                            token.joined_at
                          ).toLocaleString()}
                        </p>

                        {token.called_at && (
                          <p>
                            Called:{' '}
                            {new Date(
                              token.called_at
                            ).toLocaleString()}
                          </p>
                        )}
                      </div>
                    </div>

                    <span className="customer-status">
                      {token.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default BusinessQueue;
