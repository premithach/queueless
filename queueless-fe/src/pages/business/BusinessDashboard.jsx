import { useCallback, useEffect, useState } from 'react';

import { useNavigate } from 'react-router-dom';

import {
  getQueueStatistics,
  getQueueTokens,
} from '../../api/businessApi';

import BusinessServiceSelector from '../../components/business/BusinessServiceSelector';

import './BusinessDashboard.scss';

const BusinessDashboard = () => {
  const navigate = useNavigate();

  const [queue, setQueue] = useState(null);
  const [statistics, setStatistics] = useState(null);
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleQueueChange = useCallback((selectedQueue) => {
    setQueue(selectedQueue);
  }, []);

  useEffect(() => {
    if (!queue?.id) {
      return;
    }

    let isMounted = true;

    const loadDashboard = async () => {
      setLoading(true);
      setError('');
      setStatistics(null);
      setTokens([]);

      try {
        const [statisticsData, tokensData] = await Promise.all([
          getQueueStatistics(queue.id),
          getQueueTokens(queue.id),
        ]);

        if (isMounted) {
          setStatistics(statisticsData);
          setTokens(tokensData);
        }
      } catch (error) {
        if (isMounted) {
          setError(error.message);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, [queue]);

  const waitingCustomers = tokens.filter(
    (token) => token.status === 'WAITING'
  );

  const currentCustomer = tokens.find(
    (token) => token.status === 'SERVING'
  );

  return (
    <div className="business-dashboard">
      <div className="dashboard-header">
        <div className="dashboard-header__content">
          <p className="dashboard-eyebrow">BUSINESS</p>

          <h1>Dashboard</h1>

          <p className="dashboard-description">
            Monitor your queue and track customer activity.
          </p>
        </div>

        {queue && (
          <div
            className={`dashboard-queue-status dashboard-queue-status--${queue.status.toLowerCase()}`}
          >
            <span className="status-dot" />

            <span>{queue.status}</span>
          </div>
        )}
      </div>

      <div className="service-selector-container">
        <BusinessServiceSelector
          onQueueChange={handleQueueChange}
        />
      </div>

      {!queue && !loading && (
        <div className="dashboard-empty">
          <div className="dashboard-empty__icon">Q</div>

          <h2>Select a service</h2>

          <p>
            Select a service above to view its queue
            information and customer activity.
          </p>
        </div>
      )}

      {loading && (
        <div className="dashboard-message">
          Loading dashboard...
        </div>
      )}

      {error && (
        <div className="dashboard-error">
          {error}
        </div>
      )}

      {!loading && !error && queue && statistics && (
        <>
          <div className="selected-service">
            <div>
              <p className="selected-service__eyebrow">
                SELECTED SERVICE
              </p>

              <h2>{queue.service_name || 'Queue'}</h2>

              <p>
                Monitor customers currently waiting for this
                service.
              </p>
            </div>

            <button
              type="button"
              className="selected-service__button"
              onClick={() => navigate('/business/queue')}
            >
              Manage Queue
            </button>
          </div>

          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">
                Total Customers
              </span>

              <strong className="stat-value">
                {statistics.total_customers}
              </strong>

              <span className="stat-description">
                Customers served in this queue
              </span>
            </div>

            <div className="stat-card stat-card--waiting">
              <span className="stat-label">
                Waiting
              </span>

              <strong className="stat-value">
                {waitingCustomers.length}
              </strong>

              <span className="stat-description">
                Customers currently waiting
              </span>
            </div>

            <div className="stat-card stat-card--completed">
              <span className="stat-label">
                Completed
              </span>

              <strong className="stat-value">
                {statistics.completed}
              </strong>

              <span className="stat-description">
                Successfully completed
              </span>
            </div>

            <div className="stat-card stat-card--cancelled">
              <span className="stat-label">
                Cancelled
              </span>

              <strong className="stat-value">
                {statistics.cancelled}
              </strong>

              <span className="stat-description">
                Customers who left the queue
              </span>
            </div>
          </div>

          <div className="dashboard-content-grid">
            <section className="dashboard-card current-customer-card">
              <div className="card-header">
                <div>
                  <p className="card-eyebrow">
                    NOW SERVING
                  </p>

                  <h2>Current Customer</h2>
                </div>
              </div>

              {currentCustomer ? (
                <div className="current-customer">
                  <div className="current-customer__token">
                    #{currentCustomer.token_number}
                  </div>

                  <div className="current-customer__info">
                    <h3>
                      {currentCustomer.customer_name}
                    </h3>

                    <p>
                      Customer is currently being served.
                    </p>

                    {currentCustomer.called_at && (
                      <span>
                        Called at{' '}
                        {new Date(
                          currentCustomer.called_at
                        ).toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-state__icon">
                    —
                  </div>

                  <h3>No active customer</h3>

                  <p>
                    There is currently no customer being
                    served.
                  </p>
                </div>
              )}
            </section>

            <section className="dashboard-card">
              <div className="card-header">
                <div>
                  <p className="card-eyebrow">
                    PERFORMANCE
                  </p>

                  <h2>Queue Performance</h2>
                </div>
              </div>

              <div className="performance-list">
                <div className="performance-row">
                  <div>
                    <span>Average wait time</span>

                    <small>
                      Time customers spend waiting
                    </small>
                  </div>

                  <strong>
                    {statistics.average_wait_time} min
                  </strong>
                </div>

                <div className="performance-row">
                  <div>
                    <span>Average service time</span>

                    <small>
                      Average time per customer
                    </small>
                  </div>

                  <strong>
                    {statistics.average_service_time} min
                  </strong>
                </div>

                <div className="performance-row">
                  <div>
                    <span>Skipped</span>

                    <small>
                      Customers skipped by business
                    </small>
                  </div>

                  <strong>
                    {statistics.skipped}
                  </strong>
                </div>
              </div>
            </section>
          </div>

          <section className="dashboard-card waiting-card">
            <div className="card-header">
              <div>
                <p className="card-eyebrow">
                  QUEUE
                </p>

                <h2>Waiting Customers</h2>

                <p className="card-description">
                  Customers currently waiting for this
                  service.
                </p>
              </div>

              <span className="waiting-count">
                {waitingCustomers.length}
              </span>
            </div>

            {waitingCustomers.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state__icon">
                  ✓
                </div>

                <h3>Queue is empty</h3>

                <p>
                  There are no customers waiting right now.
                </p>
              </div>
            ) : (
              <div className="waiting-list">
                {waitingCustomers.slice(0, 5).map((token) => (
                  <div
                    key={token.id}
                    className="waiting-item"
                  >
                    <div className="waiting-item__token">
                      #{token.token_number}
                    </div>

                    <div className="waiting-item__info">
                      <strong>
                        {token.customer_name}
                      </strong>

                      <span>
                        Joined{' '}
                        {new Date(
                          token.joined_at
                        ).toLocaleTimeString()}
                      </span>
                    </div>

                    <span className="waiting-item__status">
                      WAITING
                    </span>
                  </div>
                ))}

                {waitingCustomers.length > 5 && (
                  <button
                    type="button"
                    className="view-all-button"
                    onClick={() =>
                      navigate('/business/queue')
                    }
                  >
                    View all{' '}
                    {waitingCustomers.length}{' '}
                    customers
                  </button>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default BusinessDashboard;
