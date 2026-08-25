import { useCallback, useEffect, useState } from 'react';

import { getQueueStatistics } from '../../api/businessApi';

import BusinessServiceSelector from '../../components/business/BusinessServiceSelector';

import BackButton from '../../components/common/BackButton';

import './BusinessStatistics.scss';

const BusinessStatistics = () => {
  const [queue, setQueue] = useState(null);
  const [statistics, setStatistics] = useState(null);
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

    const loadStatistics = async () => {
      setLoading(true);
      setError('');
      setStatistics(null);

      try {
        const data = await getQueueStatistics(queue.id);

        if (isMounted) {
          setStatistics(data);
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

    loadStatistics();

    return () => {
      isMounted = false;
    };
  }, [queue]);

  const getNumber = (value) => Number(value) || 0;

  const totalCustomers = getNumber(
    statistics?.total_customers
  );

  const completed = getNumber(statistics?.completed);
  const skipped = getNumber(statistics?.skipped);
  const cancelled = getNumber(statistics?.cancelled);

  const activeCustomers = Math.max(
    totalCustomers - completed - skipped - cancelled,
    0
  );

  const averageWaitTime = getNumber(
    statistics?.average_wait_time
  );

  const averageServiceTime = getNumber(
    statistics?.average_service_time
  );

  const statusTotal =
    completed +
    skipped +
    cancelled +
    activeCustomers;

  const completedPercentage =
    statusTotal > 0
      ? (completed / statusTotal) * 100
      : 0;

  const skippedPercentage =
    statusTotal > 0
      ? (skipped / statusTotal) * 100
      : 0;

  const cancelledPercentage =
    statusTotal > 0
      ? (cancelled / statusTotal) * 100
      : 0;

  const activePercentage =
    statusTotal > 0
      ? (activeCustomers / statusTotal) * 100
      : 0;

  const maxPerformanceValue = Math.max(
    averageWaitTime,
    averageServiceTime,
    1
  );

  const waitBarWidth =
    (averageWaitTime / maxPerformanceValue) * 100;

  const serviceBarWidth =
    (averageServiceTime / maxPerformanceValue) * 100;

  const statusChartStyle = {
    background:
      statusTotal === 0
        ? '#e5e7eb'
        : `conic-gradient(
            #22c55e 0% ${completedPercentage}%,
            #f59e0b ${completedPercentage}% ${
              completedPercentage + skippedPercentage
            }%,
            #ef4444 ${
              completedPercentage + skippedPercentage
            }% ${
              completedPercentage +
              skippedPercentage +
              cancelledPercentage
            }%,
            #3b82f6 ${
              completedPercentage +
              skippedPercentage +
              cancelledPercentage
            }% 100%
          )`,
  };

  return (
    <div className="business-statistics">
      <BackButton label="Back to Dashboard" />

      <div className="statistics-header">
        <div>
          <p className="statistics-eyebrow">BUSINESS</p>

          <h1>Queue Statistics</h1>

          <p className="statistics-description">
            Track queue performance and customer activity.
          </p>
        </div>

        {queue && (
          <div className="statistics-queue-status">
            Queue #{queue.id}
          </div>
        )}
      </div>

      <div className="service-selector-container">
        <BusinessServiceSelector
          onQueueChange={handleQueueChange}
        />
      </div>

      {loading && (
        <div className="statistics-message">
          Loading statistics...
        </div>
      )}

      {error && (
        <div className="statistics-error">
          {error}
        </div>
      )}

      {queue && !loading && statistics && (
        <>
          {/* Summary cards */}
          <div className="statistics-grid">
            <div className="statistics-card">
              <span className="statistics-label">
                Total Customers
              </span>

              <strong className="statistics-value">
                {totalCustomers}
              </strong>
            </div>

            <div className="statistics-card statistics-card--success">
              <span className="statistics-label">
                Completed
              </span>

              <strong className="statistics-value">
                {completed}
              </strong>
            </div>

            <div className="statistics-card statistics-card--warning">
              <span className="statistics-label">
                Skipped
              </span>

              <strong className="statistics-value">
                {skipped}
              </strong>
            </div>

            <div className="statistics-card statistics-card--danger">
              <span className="statistics-label">
                Cancelled
              </span>

              <strong className="statistics-value">
                {cancelled}
              </strong>
            </div>
          </div>

          {/* Charts */}
          <div className="statistics-charts">
            {/* Customer status chart */}
            <section className="chart-card">
              <div className="chart-card__header">
                <div>
                  <p className="statistics-eyebrow">
                    CUSTOMER ACTIVITY
                  </p>

                  <h2>Customer Status</h2>

                  <p>
                    Breakdown of customers in this queue.
                  </p>
                </div>
              </div>

              <div className="status-chart">
                <div className="status-chart__visual">
                  <div
                    className="status-chart__donut"
                    style={statusChartStyle}
                  >
                    <div className="status-chart__center">
                      <strong>{totalCustomers}</strong>
                      <span>Total</span>
                    </div>
                  </div>
                </div>

                <div className="status-chart__legend">
                  <div className="legend-item">
                    <span className="legend-color legend-color--completed" />

                    <div>
                      <span>Completed</span>
                      <strong>{completed}</strong>
                    </div>
                  </div>

                  <div className="legend-item">
                    <span className="legend-color legend-color--active" />

                    <div>
                      <span>Active</span>
                      <strong>{activeCustomers}</strong>
                    </div>
                  </div>

                  <div className="legend-item">
                    <span className="legend-color legend-color--skipped" />

                    <div>
                      <span>Skipped</span>
                      <strong>{skipped}</strong>
                    </div>
                  </div>

                  <div className="legend-item">
                    <span className="legend-color legend-color--cancelled" />

                    <div>
                      <span>Cancelled</span>
                      <strong>{cancelled}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Performance chart */}
            <section className="chart-card">
              <div className="chart-card__header">
                <div>
                  <p className="statistics-eyebrow">
                    PERFORMANCE
                  </p>

                  <h2>Queue Performance</h2>

                  <p>
                    Average time spent in the queue.
                  </p>
                </div>
              </div>

              <div className="performance-chart">
                <div className="performance-chart__item">
                  <div className="performance-chart__top">
                    <span>Average Wait Time</span>

                    <strong>
                      {averageWaitTime} min
                    </strong>
                  </div>

                  <div className="performance-chart__track">
                    <div
                      className="performance-chart__bar performance-chart__bar--wait"
                      style={{
                        width: `${waitBarWidth}%`,
                      }}
                    />
                  </div>

                  <p>
                    Average time customers wait before
                    being served.
                  </p>
                </div>

                <div className="performance-chart__item">
                  <div className="performance-chart__top">
                    <span>Average Service Time</span>

                    <strong>
                      {averageServiceTime} min
                    </strong>
                  </div>

                  <div className="performance-chart__track">
                    <div
                      className="performance-chart__bar performance-chart__bar--service"
                      style={{
                        width: `${serviceBarWidth}%`,
                      }}
                    />
                  </div>

                  <p>
                    Average time spent serving a
                    customer.
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Detailed performance */}
          <section className="performance-card">
            <div className="card-header">
              <p className="statistics-eyebrow">
                PERFORMANCE DETAILS
              </p>

              <h2>Queue Performance</h2>
            </div>

            <div className="performance-list">
              <div className="performance-row">
                <div>
                  <span>Average Wait Time</span>

                  <p>
                    Average time customers wait before
                    being served.
                  </p>
                </div>

                <strong>
                  {averageWaitTime} min
                </strong>
              </div>

              <div className="performance-row">
                <div>
                  <span>Average Service Time</span>

                  <p>
                    Average time spent serving a
                    customer.
                  </p>
                </div>

                <strong>
                  {averageServiceTime} min
                </strong>
              </div>

              <div className="performance-row">
                <div>
                  <span>Active Customers</span>

                  <p>
                    Customers currently waiting or being
                    served.
                  </p>
                </div>

                <strong>
                  {activeCustomers}
                </strong>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default BusinessStatistics;
