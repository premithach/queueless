import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  getBusinessCategories,
  getBusinesses,
  getBusinessesByCategory,
  getMyActiveQueues,
  searchBusinesses,
} from '../../api/businessApi';

import './BusinessList.scss';

const BusinessList = () => {
  const navigate = useNavigate();

  const [categoryError, setCategoryError] = useState('');
  const [categories, setCategories] = useState(['All']);
  useEffect(() => {
    let active = true;
    getBusinessCategories()
      .then((rows) => {
        if (active) setCategories(['All', ...rows.map((row) => row.name)]);
      })
      .catch(() => {
        if (active) setCategoryError('Could not load business categories.');
      });
    return () => {
      active = false;
    };
  }, []);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [revision, setRevision] = useState(0);
  const [directory, setDirectory] = useState(null);
  const [activeQueues, setActiveQueues] = useState([]);
  const [activeQueuesLoading, setActiveQueuesLoading] = useState(true);
  const [activeQueuesError, setActiveQueuesError] = useState('');

  const key = JSON.stringify([searchTerm, selectedCategory, revision]);
  const loading = directory?.key !== key;
  const businesses = directory?.rows ?? [];
  const error = !loading && directory?.error;

  useEffect(() => {
    let active = true;
    const term = searchTerm.trim();
    const request = term
      ? searchBusinesses(term)
      : selectedCategory === 'All'
        ? getBusinesses()
        : getBusinessesByCategory(selectedCategory);
    request
      .then((rows) => {
        if (active) setDirectory({ key, rows });
      })
      .catch((err) => {
        if (active) setDirectory({ key, error: err.message });
      });
    return () => {
      active = false;
    };
  }, [key, searchTerm, selectedCategory]);

  useEffect(() => {
    let active = true;
    let timer;
    async function refresh() {
      try {
        const rows = await getMyActiveQueues();
        if (active) {
          setActiveQueues(rows);
          setActiveQueuesError('');
        }
      } catch (err) {
        if (active) setActiveQueuesError(err.message);
      } finally {
        if (active) {
          setActiveQueuesLoading(false);
          timer = setTimeout(refresh, 10000);
        }
      }
    }
    refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const handleSearch = (event) => {
    event.preventDefault();
    setRevision((value) => value + 1);
  };

  const handleCategoryChange = (category) => {
    setSearchTerm('');
    setSelectedCategory(category);
  };

  const handleViewToken = (queue) => {
    navigate(`/queues/${queue.queue_id}/token/${queue.id}`);
  };

  return (
    <div className="business-list">
      <div className="business-list__header">
        <div>
          <p className="business-list__eyebrow">QUEUELESS</p>

          <h1>Find a Business</h1>

          <p className="business-list__description">
            Find a nearby business and join their queue.
          </p>
        </div>
      </div>

      {/* Active Queues */}

      {(activeQueuesLoading ||
        activeQueuesError ||
        activeQueues.length > 0) && (
        <section className="active-queues">
          <div className="active-queues__header">
            <div>
              <p className="active-queues__eyebrow">YOUR QUEUES</p>

              <h2>Active Queues</h2>

              <p>Continue tracking the queues you've joined.</p>
            </div>

            {!activeQueuesLoading && (
              <span className="active-queues__count">
                {activeQueues.length}
              </span>
            )}
          </div>

          {activeQueuesLoading && (
            <div className="active-queues__loading">
              Loading your active queues...
            </div>
          )}

          {!activeQueuesLoading && activeQueuesError && (
            <div className="active-queues__error">{activeQueuesError}</div>
          )}

          {!activeQueuesLoading &&
            !activeQueuesError &&
            activeQueues.length > 0 && (
              <div className="active-queues__list">
                {activeQueues.map((queue) => (
                  <article key={queue.id} className="active-queue-card">
                    <div className="active-queue-card__main">
                      <div className="active-queue-card__icon">
                        {queue.business_name?.charAt(0).toUpperCase()}
                      </div>

                      <div className="active-queue-card__info">
                        <div className="active-queue-card__title">
                          <h3>{queue.business_name}</h3>

                          <span className="active-queue-card__status">
                            <span />
                            {queue.queue_status === 'PAUSED' &&
                            queue.status === 'WAITING'
                              ? 'PAUSED'
                              : queue.status}
                          </span>
                        </div>

                        <p className="active-queue-card__service">
                          {queue.service_name}
                        </p>

                        <div className="active-queue-card__meta">
                          <span>Token #{queue.token_number}</span>

                          <span>
                            Joined{' '}
                            {new Date(queue.joined_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleViewToken(queue)}
                    >
                      View Token
                    </button>
                  </article>
                ))}
              </div>
            )}
        </section>
      )}

      {/* Search */}

      <form className="business-list__search" onSubmit={handleSearch}>
        <input
          type="text"
          value={searchTerm}
          onChange={(event) => {
            setSelectedCategory('All');
            setSearchTerm(event.target.value);
          }}
          placeholder="Search businesses..."
        />

        <button type="submit">Search</button>
      </form>

      {categoryError && <div role="alert">{categoryError}</div>}

      <div className="business-list__categories">
        {categories.map((category) => (
          <button
            key={category}
            aria-pressed={selectedCategory === category}
            type="button"
            className={
              selectedCategory === category
                ? 'category-button category-button--active'
                : 'category-button'
            }
            onClick={() => handleCategoryChange(category)}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Businesses */}

      {loading && (
        <div className="business-list__message">Loading businesses...</div>
      )}

      {error && <div className="business-list__error">{error}</div>}

      {!loading && !error && businesses.length === 0 && (
        <div className="business-list__empty">
          <h2>No businesses found</h2>

          <p>Try a different search or category.</p>
        </div>
      )}

      {!loading && !error && businesses.length > 0 && (
        <div className="business-list__grid">
          {businesses.map((business) => (
            <article key={business.id} className="business-card">
              <div className="business-card__content">
                <div className="business-card__icon">
                  {business.name?.charAt(0).toUpperCase()}
                </div>

                <div className="business-card__info">
                  <h2>{business.name}</h2>

                  {business.category && (
                    <span className="business-card__category">
                      {business.category}
                    </span>
                  )}
                </div>
              </div>

              {business.description && (
                <p className="business-card__description">
                  {business.description}
                </p>
              )}

              <div className="business-card__footer">
                {business.address && <span>{business.address}</span>}

                <button
                  type="button"
                  onClick={() => navigate(`/businesses/${business.id}`)}
                >
                  View Business
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default BusinessList;
