import { useEffect, useRef, useState } from 'react';

import {
  getBusinessServices,
  getServiceQueue,
} from '../../api/businessApi';

import { getAuth } from '../../utils/auth';

import './BusinessServiceSelector.scss';

const BusinessServiceSelector = ({
  onQueueChange,
  refreshKey = 0,
  selectedServiceId: requestedServiceId = null,
  onSelectedServiceHandled,
}) => {
  const [services, setServices] = useState([]);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const dropdownRef = useRef(null);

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

        if (data.length === 0) {
          setSelectedServiceId('');
          return;
        }

        if (
          requestedServiceId &&
          data.some(
            (service) =>
              String(service.id) === String(requestedServiceId)
          )
        ) {
          setSelectedServiceId(String(requestedServiceId));
          onSelectedServiceHandled?.();
          return;
        }

        const currentServiceStillExists =
          selectedServiceId &&
          data.some(
            (service) =>
              String(service.id) === String(selectedServiceId)
          );

        if (!currentServiceStillExists) {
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
  }, [
    refreshKey,
    requestedServiceId,
    onSelectedServiceHandled,
  ]);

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

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener(
      'mousedown',
      handleClickOutside
    );

    return () => {
      document.removeEventListener(
        'mousedown',
        handleClickOutside
      );
    };
  }, []);

  const handleServiceChange = (serviceId) => {
    setSelectedServiceId(String(serviceId));
    setIsOpen(false);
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

        <div
          ref={dropdownRef}
          className="service-dropdown"
        >
          <button
            id="business-service"
            type="button"
            className={
              isOpen
                ? 'service-dropdown__trigger service-dropdown__trigger--open'
                : 'service-dropdown__trigger'
            }
            onClick={() => setIsOpen((previous) => !previous)}
            aria-expanded={isOpen}
          >
            <span className="service-dropdown__selected">
              {selectedService?.name || 'Select a service'}
            </span>

            <span className="service-dropdown__arrow">
              {isOpen ? '▲' : '▼'}
            </span>
          </button>

          {isOpen && (
            <div className="service-dropdown__menu">
              {services.map((service) => {
                const isSelected =
                  String(service.id) ===
                  String(selectedServiceId);

                return (
                  <button
                    key={service.id}
                    type="button"
                    className={
                      isSelected
                        ? 'service-dropdown__option service-dropdown__option--selected'
                        : 'service-dropdown__option'
                    }
                    onClick={() =>
                      handleServiceChange(service.id)
                    }
                  >
                    <span className="service-dropdown__option-check">
                      {isSelected ? '✓' : ''}
                    </span>

                    <span className="service-dropdown__option-content">
                      <strong>{service.name}</strong>

                      {service.average_service_time && (
                        <small>
                          {service.average_service_time} min
                        </small>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BusinessServiceSelector;
