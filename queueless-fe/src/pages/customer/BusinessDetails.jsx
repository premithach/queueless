import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
  getBusinessById,
  getBusinessServices,
  getTokenStatus,
} from '../../api/businessApi';

import {
  getActiveQueueTokens,
  getQueueByService,
  joinQueue,
} from '../../api/queueApi';

import BackButton from '../../components/common/BackButton';

import './BusinessDetails.scss';

const BusinessDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [business, setBusiness] = useState(null);
  const [services, setServices] = useState([]);
  const [queues, setQueues] = useState({});
  const [activeTokensByService, setActiveTokensByService] = useState({});
  const [tokenStatuses, setTokenStatuses] = useState({});

  const [joiningServiceId, setJoiningServiceId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadBusinessDetails = async () => {
      setLoading(true);
      setError('');

      try {
        const [businessData, servicesData, activeQueueTokens] =
          await Promise.all([
            getBusinessById(id),
            getBusinessServices(id),
            getActiveQueueTokens(),
          ]);

        if (!isMounted) {
          return;
        }

        setBusiness(businessData);
        setServices(servicesData);

        /*
         * Keep only active tokens belonging
         * to the current business.
         */
        const businessActiveTokens = activeQueueTokens.filter(
          (token) => Number(token.business_id) === Number(id)
        );

        /*
         * Map active tokens by service_id.
         *
         * This allows us to quickly check whether
         * the customer is already in a particular service queue.
         */
        const activeTokenMap = {};

        businessActiveTokens.forEach((token) => {
          activeTokenMap[token.service_id] = token;
        });

        setTokenStatuses({});
        setActiveTokensByService(activeTokenMap);

        /*
         * Fetch queue information for every service.
         */
        const queueResults = await Promise.all(
          servicesData.map(async (service) => {
            try {
              const queue = await getQueueByService(service.id);

              return {
                serviceId: service.id,
                queue,
              };
            } catch {
              return {
                serviceId: service.id,
                queue: null,
              };
            }
          })
        );

        if (!isMounted) {
          return;
        }

        const queueMap = {};

        queueResults.forEach(({ serviceId, queue }) => {
          queueMap[serviceId] = queue;
        });

        setQueues(queueMap);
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

    loadBusinessDetails();

    return () => {
      isMounted = false;
    };
  }, [id]);

  useEffect(() => {
    const activeTokens = Object.values(activeTokensByService);

    if (activeTokens.length === 0) {
      return;
    }

    let isMounted = true;

    const loadTokenStatuses = async () => {
      try {
        const results = await Promise.all(
          activeTokens.map(async (token) => {
            try {
              const status = await getTokenStatus(token.queue_id, token.id);

              return {
                tokenId: token.id,
                status,
              };
            } catch {
              return null;
            }
          })
        );

        if (!isMounted) {
          return;
        }

        const statusMap = {};

        results.forEach((result) => {
          if (result) {
            statusMap[result.tokenId] = result.status;
          }
        });

        setTokenStatuses((previous) => ({ ...previous, ...statusMap }));
        const finished = activeTokens.filter((token) => {
          const state = statusMap[token.id]?.status;
          return state && !['WAITING', 'SERVING'].includes(state);
        });
        if (finished.length) {
          setActiveTokensByService((previous) => {
            const next = { ...previous };
            for (const token of finished) {
              if (next[token.service_id]?.id === token.id) delete next[token.service_id];
            }
            return next;
          });
        }
      } catch {
        // Keep existing token information if refresh fails.
      }
    };

    loadTokenStatuses();

    const intervalId = setInterval(loadTokenStatuses, 5000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [activeTokensByService]);

  useEffect(() => {
    if (!services.length) return;
    let active = true;
    let timer;
    async function refresh() {
      const updates = await Promise.all(services.map(async (service) => {
        const queue = await getQueueByService(service.id).catch(() => null);
        return [service.id, queue];
      }));
      if (active) {
        setQueues((previous) => ({ ...previous, ...Object.fromEntries(updates.filter(([, queue]) => queue)) }));
        timer = setTimeout(refresh, 10000);
      }
    }
    timer = setTimeout(refresh, 10000);
    return () => { active = false; clearTimeout(timer); };
  }, [services]);

  const handleJoinQueue = async (serviceId) => {
    const queue = queues[serviceId];

    if (!queue) {
      setError('Queue is not available for this service.');
      return;
    }

    /*
     * Frontend protection.
     *
     * If the customer is already in this service,
     * directly open their token page.
     */
    const existingToken = activeTokensByService[serviceId];

    if (existingToken) {
      navigate(`/queues/${existingToken.queue_id}/token/${existingToken.id}`);

      return;
    }

    setJoiningServiceId(serviceId);
    setError('');

    try {
      const result = await joinQueue(queue.id);

      /*
       * New queue join.
       */
      if (result.status === 'JOINED') {
        navigate(`/queues/${queue.id}/token/${result.token.id}`);

        return;
      }

      /*
       * Safety net in case the frontend data is stale.
       *
       * Backend says customer already joined.
       */
      if (result.status === 'ALREADY_JOINED') {
        setActiveTokensByService((previous) => ({
          ...previous,
          [serviceId]: result.token,
        }));

        navigate(`/queues/${result.token.queue_id}/token/${result.token.id}`);
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setJoiningServiceId(null);
    }
  };

  const handleViewToken = (token) => {
    navigate(`/queues/${token.queue_id}/token/${token.id}`);
  };

  if (loading) {
    return (
      <div className="business-details">
        <BackButton label="Back to Businesses" />

        <div className="business-details__message">Loading business...</div>
      </div>
    );
  }

  if (error && !business) {
    return (
      <div className="business-details">
        <BackButton label="Back to Businesses" />

        <div className="business-details__error">{error}</div>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="business-details">
        <BackButton label="Back to Businesses" />

        <div className="business-details__message">Business not found.</div>
      </div>
    );
  }

  /*
   * Active queues for this business.
   */
  const businessActiveTokens = Object.values(activeTokensByService);

  return (
    <div className="business-details">
      <BackButton label="Back to Businesses" />

      <header className="business-details__header">
        <div className="business-details__business-icon">
          {business.name?.charAt(0).toUpperCase()}
        </div>

        <div>
          <p className="business-details__eyebrow">BUSINESS</p>

          <h1>{business.name}</h1>

          {business.category && (
            <p className="business-details__category">{business.category}</p>
          )}

          {business.address && (
            <p className="business-details__address">{business.address}</p>
          )}
        </div>
      </header>

      {error && <div className="business-details__error">{error}</div>}

      {/*
       * ============================
       * ACTIVE QUEUES
       * ============================
       */}
      {businessActiveTokens.map((token) => {
        const liveStatus = tokenStatuses[token.id];
        const paused = (liveStatus?.queue_status ?? token.queue_status) === 'PAUSED';

        return (
          <div key={token.id} className="business-token">
            <div className="business-token__info">
              <span className="business-token__check">✓</span>

              <div>
                <h3>{token.service_name}</h3>

                <p>Token #{liveStatus?.token_number || token.token_number}</p>

                <div className="business-token__stats">
                  <span>{liveStatus?.people_ahead ?? 0} people ahead</span>

                  <span>
                    {paused ? 'Queue paused' : liveStatus ? liveStatus.estimated_wait_minutes + ' min wait' : 'Updating?'}
                  </span>
                </div>

                <span>{liveStatus?.status || token.status}</span>
              </div>
            </div>

            <button
              type="button"
              className="business-token__button"
              onClick={() => handleViewToken(token)}
            >
              View Token
            </button>
          </div>
        );
      })}

      {/*
       * ============================
       * SERVICES
       * ============================
       */}
      <section className="services-section">
        <div className="services-section__header">
          <div>
            <p className="services-section__eyebrow">SERVICES</p>

            <h2>Available Services</h2>

            <p>Choose a service and join the queue.</p>
          </div>

          <span className="services-section__count">
            {services.length} {services.length === 1 ? 'service' : 'services'}
          </span>
        </div>

        {services.length === 0 ? (
          <div className="services-section__empty">
            <p>No services available.</p>
          </div>
        ) : (
          <div className="service-list">
            {services.map((service) => {
              const queue = queues[service.id];

              const activeToken = activeTokensByService[service.id];

              const isAlreadyJoined = Boolean(activeToken);

              const isJoining = joiningServiceId === service.id;

              const isQueueOpen = queue?.status === 'OPEN';

              return (
                <article
                  key={service.id}
                  className={`service-card ${
                    isAlreadyJoined ? 'service-card--joined' : ''
                  }`}
                >
                  <div className="service-card__top">
                    <div className="service-card__icon">
                      {service.name?.charAt(0).toUpperCase()}
                    </div>

                    <div className="service-card__info">
                      <h3>{service.name}</h3>

                      {service.description && <p>{service.description}</p>}

                      <span>
                        Average service time: {service.average_service_time}{' '}
                        minutes
                      </span>
                    </div>
                  </div>

                  <div className="service-card__footer">
                    {!queue ? (
                      <div className="queue-status queue-status--unavailable">
                        <span className="queue-status__dot" />

                        <div>
                          <strong>Unavailable</strong>

                          <p>
                            This service currently doesn't have an active queue.
                          </p>
                        </div>
                      </div>
                    ) : isAlreadyJoined ? (
                      <>
                        <div className="queue-status queue-status--joined">
                          <span className="queue-status__dot" />

                          <div>
                            <strong>Already in queue</strong>

                            <p>
                              Token #{activeToken.token_number}
                              {' · '}
                              {tokenStatuses[activeToken.id]?.status ?? activeToken.status}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="service-card__join-button service-card__join-button--joined"
                          onClick={() => handleViewToken(activeToken)}
                        >
                          View My Token
                        </button>
                      </>
                    ) : (
                      <>
                        <div
                          className={`queue-status ${
                            isQueueOpen
                              ? 'queue-status--open'
                              : 'queue-status--paused'
                          }`}
                        >
                          <span className="queue-status__dot" />

                          <div>
                            <strong>{isQueueOpen ? 'OPEN' : 'PAUSED'}</strong>

                            {!isQueueOpen && (
                              <p>This queue is temporarily unavailable.</p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="service-card__join-button"
                          onClick={() => handleJoinQueue(service.id)}
                          disabled={isJoining || !isQueueOpen}
                        >
                          {isJoining
                            ? 'Joining...'
                            : isQueueOpen
                              ? 'Join Queue'
                              : 'Queue Paused'}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default BusinessDetails;
