import { useEffect, useState } from 'react';

import {
  getBusinessServices,
  getServiceQueue,
} from '../../api/businessApi';

import { getAuth } from '../../utils/auth';

import './BusinessServiceSelector.scss';

const BusinessServiceSelector = ({
  onQueueChange,
  refreshKey = 0,
}) => {
  const [services, setServices] = useState([]);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadServices = async () => {
      try {
        setLoading(true);
        setError('');

        const auth = getAuth();
        const businessId = auth?.business_id;

        if (!businessId) {
          throw new Error('Business information not found');
        }

        const data = await getBusinessServices(businessId);

        if (!isMounted) {
          return;
        }

        setServices(data);

        // No services available
        if (data.length === 0) {
          setSelectedServiceId('');
          return;
        }

        /*
         * Keep the currently selected service if it still exists.
         *
         * Example:
         * Currently selected: Cash Withdrawal
         *
         * New service created:
         * New Account Service
         *
         * After refresh:
         * Cash Withdrawal remains selected.
         */
        const currentServiceStillExists = data.some(
          (service) =>
            String(service.id) === String(selectedServiceId)
        );

        /*
         * Only select the first service when:
         * - there is no current selection, or
         * - the previously selected service was deleted.
         */
        if (!selectedServiceId || !currentServiceStillExists) {
          setSelectedServiceId(String(data[0].id));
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

    loadServices();

    return () => {
      isMounted = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (!selectedServiceId) {
      return;
    }

    let isMounted = true;

    const loadServiceQueue = async () => {
      try {
        setError('');

        const queue = await getServiceQueue(selectedServiceId);

        if (isMounted) {
          onQueueChange(queue);
        }
      } catch (error) {
        if (isMounted) {
          setError(error.message);
        }
      }
    };

    loadServiceQueue();

    return () => {
      isMounted = false;
    };
  }, [selectedServiceId, onQueueChange]);

  const handleServiceChange = (event) => {
    setSelectedServiceId(event.target.value);
    setError('');
  };

  if (loading) {
    return (
      <div className="service-selector service-selector--loading">
        <div className="service-selector__label">
          SERVICES
        </div>

        <p>Loading services...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="service-selector service-selector--error">
        <div className="service-selector__label">
          SERVICES
        </div>

        <p>{error}</p>
      </div>
    );
  }

  if (services.length === 0) {
    return (
      <div className="service-selector service-selector--empty">
        <div className="service-selector__label">
          SERVICES
        </div>

        <h3>No services available</h3>

        <p>
          Add a service to start managing your queue.
        </p>
      </div>
    );
  }

  const selectedService = services.find(
    (service) =>
      String(service.id) === String(selectedServiceId)
  );

  return (
    <div className="service-selector">
      <div className="service-selector__header">
        <div>
          <p className="service-selector__eyebrow">
            QUEUE MANAGEMENT
          </p>

          <h2>Select a service</h2>

          <p className="service-selector__description">
            Choose which service queue you want to manage.
          </p>
        </div>

        <span className="service-selector__count">
          {services.length}{' '}
          {services.length === 1
            ? 'service'
            : 'services'}
        </span>
      </div>

      <div className="service-selector__control">
        <label htmlFor="business-service">
          Service
        </label>

        <select
          id="business-service"
          value={selectedServiceId}
          onChange={handleServiceChange}
        >
          {services.map((service) => (
            <option
              key={service.id}
              value={service.id}
            >
              {service.name}
            </option>
          ))}
        </select>
      </div>

      {selectedService && (
        <div className="service-selector__selected">
          <div className="service-selector__icon">
            {selectedService.name
              ?.charAt(0)
              .toUpperCase()}
          </div>

          <div className="service-selector__selected-info">
            <strong>
              {selectedService.name}
            </strong>

            {selectedService.description && (
              <p>
                {selectedService.description}
              </p>
            )}

            {selectedService.average_service_time && (
              <span>
                Average service time:{' '}
                {selectedService.average_service_time} min
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default BusinessServiceSelector;
