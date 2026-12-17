import { useEffect, useMemo, useState } from 'react';

import { cachedHistory, refreshHistory } from '../../api/customerHistory';

import BackButton from '../../components/common/BackButton';

import './QueueHistory.scss';

const EMPTY = [];

const QueueHistory = () => {
  const [rows, setRows] = useState(cachedHistory);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [attempt, setAttempt] = useState(0);
  const history = rows ?? EMPTY;

  useEffect(() => {
    let active = true;
    refreshHistory()
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setError('Could not refresh queue history.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const statistics = useMemo(() => {
    return {
      total: history.length,
      completed: history.filter(
        (visit) => visit.status === 'COMPLETED'
      ).length,
      cancelled: history.filter(
        (visit) => visit.status === 'CANCELLED'
      ).length,
      skipped: history.filter(
        (visit) => visit.status === 'SKIPPED'
      ).length,
    };
  }, [history]);

  const filteredHistory = useMemo(() => {
    if (filter === 'ALL') {
      return history;
    }

    return history.filter((visit) => visit.status === filter);
  }, [history, filter]);

  const getStatusClass = (status) => {
    return status?.toLowerCase() || 'unknown';
  };

  const formatDate = (date) => {
    if (!date) {
      return '-';
    }

    return new Date(date).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatTime = (date) => {
    if (!date) {
      return '-';
    }

    return new Date(date).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  if (loading && !rows) {
    return (
      <div className="queue-history">
        <BackButton label="Back to Businesses" />

        <div className="queue-history__message">
          Loading queue history...
        </div>
      </div>
    );
  }

  return (
    <div className="queue-history">
      <BackButton label="Back to Businesses" />

      {loading && <p role="status">Updating history...</p>}
      {error && (
        <div className="queue-history__error" role="alert">
          {error} {rows && 'Showing the last available visits.'}{' '}
          <button type="button" onClick={() => {
            setLoading(true);
            setError('');
            setAttempt((value) => value + 1);
          }}>Retry</button>
        </div>
      )}

      <header className="queue-history__header">
        <div>
          <p className="queue-history__eyebrow">
            YOUR ACTIVITY
          </p>

          <h1>Queue History</h1>

          <p className="queue-history__description">
            View your previous visits and queue activity.
          </p>
        </div>
      </header>

      {history.length > 0 && (
        <>
          <section className="history-stats">
            <div className="history-stat">
              <span className="history-stat__label">
                Total Visits
              </span>

              <strong className="history-stat__value">
                {statistics.total}
              </strong>
            </div>

            <div className="history-stat">
              <span className="history-stat__label">
                Completed
              </span>

              <strong className="history-stat__value">
                {statistics.completed}
              </strong>
            </div>

            <div className="history-stat">
              <span className="history-stat__label">
                Cancelled
              </span>

              <strong className="history-stat__value">
                {statistics.cancelled}
              </strong>
            </div>

            <div className="history-stat">
              <span className="history-stat__label">
                Skipped
              </span>

              <strong className="history-stat__value">
                {statistics.skipped}
              </strong>
            </div>
          </section>

          <section className="history-section">
            <div className="history-section__header">
              <div>
                <p className="history-section__eyebrow">
                  RECENT VISITS
                </p>

                <h2>Your Queue Visits</h2>
              </div>

              <span className="history-section__count">
                {filteredHistory.length}{' '}
                {filteredHistory.length === 1
                  ? 'visit'
                  : 'visits'}
              </span>
            </div>

            <div className="history-filters">
              <button
                type="button"
                className={
                  filter === 'ALL'
                    ? 'history-filter history-filter--active'
                    : 'history-filter'
                }
                onClick={() => setFilter('ALL')}
              >
                All
              </button>

              <button
                type="button"
                className={
                  filter === 'COMPLETED'
                    ? 'history-filter history-filter--active'
                    : 'history-filter'
                }
                onClick={() => setFilter('COMPLETED')}
              >
                Completed
              </button>

              <button
                type="button"
                className={
                  filter === 'CANCELLED'
                    ? 'history-filter history-filter--active'
                    : 'history-filter'
                }
                onClick={() => setFilter('CANCELLED')}
              >
                Cancelled
              </button>

              <button
                type="button"
                className={
                  filter === 'SKIPPED'
                    ? 'history-filter history-filter--active'
                    : 'history-filter'
                }
                onClick={() => setFilter('SKIPPED')}
              >
                Skipped
              </button>

              <button
                type="button"
                className={
                  filter === 'WAITING'
                    ? 'history-filter history-filter--active'
                    : 'history-filter'
                }
                onClick={() => setFilter('WAITING')}
              >
                Waiting
              </button>
            </div>

            {filteredHistory.length === 0 ? (
              <div className="history-empty">
                <div className="history-empty__icon">
                  ✓
                </div>

                <h3>No visits found</h3>

                <p>
                  There are no queue visits matching this
                  filter.
                </p>
              </div>
            ) : (
              <div className="history-list">
                {filteredHistory.map((visit) => {
                  const statusClass = getStatusClass(
                    visit.status
                  );

                  return (
                    <article
                      key={visit.id}
                      className="history-card"
                    >
                      <div className="history-card__header">
                        <div className="history-card__business">
                          <div className="history-card__icon">
                            {visit.business_name
                              ?.charAt(0)
                              .toUpperCase()}
                          </div>

                          <div>
                            <h3>
                              {visit.business_name}
                            </h3>

                            <p>
                              {visit.service_name}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`history-status history-status--${statusClass}`}
                        >
                          <span className="history-status__dot" />

                          {visit.status}
                        </span>
                      </div>

                      <div className="history-card__body">
                        <div className="history-token">
                          <span>Token</span>

                          <strong>
                            #{visit.token_number}
                          </strong>
                        </div>

                        <div className="history-times">
                          <div className="history-time">
                            <span>Joined</span>

                            <strong>
                              {formatDate(
                                visit.joined_at
                              )}
                            </strong>

                            <small>
                              {formatTime(
                                visit.joined_at
                              )}
                            </small>
                          </div>

                          {visit.called_at && (
                            <div className="history-time">
                              <span>Called</span>

                              <strong>
                                {formatDate(
                                  visit.called_at
                                )}
                              </strong>

                              <small>
                                {formatTime(
                                  visit.called_at
                                )}
                              </small>
                            </div>
                          )}

                          {visit.completed_at && (
                            <div className="history-time">
                              <span>Completed</span>

                              <strong>
                                {formatDate(
                                  visit.completed_at
                                )}
                              </strong>

                              <small>
                                {formatTime(
                                  visit.completed_at
                                )}
                              </small>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {rows && history.length === 0 && (
        <div className="history-empty history-empty--page">
          <div className="history-empty__icon">
            ✓
          </div>

          <h2>No previous queue visits</h2>

          <p>
            Once you join a queue, your previous visits
            will appear here.
          </p>
        </div>
      )}
    </div>
  );
};

export default QueueHistory;