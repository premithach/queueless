import { read, mutate } from './read';
import { API_BASE_URL } from './baseUrl';

export const getBusinesses = async () => {
  const { ok, data } = await read(`${API_BASE_URL}/businesses`);

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch businesses');
  }

  return data;
};

export const searchBusinesses = async (searchTerm) => {
  const params = new URLSearchParams({
    search_term: searchTerm,
  });

  const { ok, data } = await read(
    `${API_BASE_URL}/businesses/search?${params.toString()}`
  );

  if (!ok) {
    throw new Error(data.message || 'Failed to search businesses');
  }

  return data;
};

export const getBusinessesByCategory = async (category) => {
  const params = new URLSearchParams({
    category,
  });

  const { ok, data } = await read(
    `${API_BASE_URL}/businesses?${params.toString()}`
  );

  if (!ok) {
    throw new Error(data.message || 'Failed to filter businesses');
  }

  return data;
};

export const getNearbyBusinesses = async (latitude, longitude, radius = 5) => {
  const params = new URLSearchParams({
    latitude,
    longitude,
    radius,
  });

  const { ok, data } = await read(
    `${API_BASE_URL}/businesses/nearby?${params.toString()}`
  );

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch nearby businesses');
  }

  return data;
};

export const getBusinessById = async (businessId) => {
  const { ok, data } = await read(`${API_BASE_URL}/businesses/${businessId}`);

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch business');
  }

  return data;
};

export const getBusinessServices = async (businessId) => {
  const { ok, data } = await read(
    `${API_BASE_URL}/businesses/${businessId}/services`
  );

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch business services');
  }

  return data;
};

const getAuthHeaders = () => {
  const authData = JSON.parse(localStorage.getItem('queueless_auth'));

  return {
    Authorization: `Bearer ${authData?.token}`,
  };
};

export const getQueueTokens = async (queueId) => {
  const { ok, data } = await read(`${API_BASE_URL}/queues/${queueId}/tokens`, {
    headers: getAuthHeaders(),
  });

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch queue customers');
  }

  return data;
};

export const callNextCustomer = async (queueId) => {
  const response = await mutate(`${API_BASE_URL}/queues/${queueId}/next`, {
    signal: AbortSignal.timeout(8000),
    method: 'POST',
    headers: getAuthHeaders(),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to call next customer');
  }

  return data;
};

export const completeCurrentCustomer = async (queueId) => {
  const response = await mutate(`${API_BASE_URL}/queues/${queueId}/complete`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to complete customer');
  }

  return data;
};

export const skipCurrentCustomer = async (queueId) => {
  const response = await mutate(`${API_BASE_URL}/queues/${queueId}/skip`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to skip customer');
  }

  return data;
};

export const cancelCurrentCustomer = async (queueId) => {
  const response = await mutate(`${API_BASE_URL}/queues/${queueId}/cancel`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to cancel customer');
  }

  return data;
};

export const updateQueueStatus = async (queueId, status) => {
  const response = await mutate(`${API_BASE_URL}/queues/${queueId}`, {
    method: 'PATCH',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      status,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to update queue status');
  }

  return data;
};

export const getQueueHistory = async (queueId) => {
  const { ok, data } = await read(`${API_BASE_URL}/queues/${queueId}/history`, {
    headers: getAuthHeaders(),
  });

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch queue history');
  }

  return data;
};

export const getQueueStatistics = async (queueId) => {
  const { ok, data } = await read(`${API_BASE_URL}/queues/${queueId}/statistics`, {
    headers: getAuthHeaders(),
  });

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch queue statistics');
  }

  return data;
};

export const getServiceQueue = async (serviceId) => {
  const { ok, data } = await read(`${API_BASE_URL}/services/${serviceId}/queue`, {
    headers: getAuthHeaders(),
  });

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch service queue');
  }

  return data;
};

export async function getBusinessCategories() {
  const { ok, data } = await read(`${API_BASE_URL}/businesses/categories`);

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch business categories');
  }

  return data;
}

export const createBusinessService = async (businessId, serviceData) => {
  const response = await mutate(
    `${API_BASE_URL}/businesses/${businessId}/services`,
    {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(serviceData),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to create service');
  }

  return data;
};

export const updateBusinessService = async (serviceId, serviceData) => {
  const response = await mutate(`${API_BASE_URL}/services/${serviceId}`, {
    method: 'PATCH',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(serviceData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to update service');
  }

  return data;
};

export const deleteBusinessService = async (serviceId) => {
  const response = await mutate(`${API_BASE_URL}/services/${serviceId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete service');
  }

  return data;
};

export const getMyActiveQueues = async () => {
  const { ok, data } = await read(`${API_BASE_URL}/users/me/active-queues`, {
    headers: getAuthHeaders(),
  });

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch active queues');
  }

  return data;
};

export const getTokenStatus = async (queueId, tokenId) => {
  const { ok, data } = await read(
    `${API_BASE_URL}/queues/${queueId}/tokens/${tokenId}/status`,
    {
      headers: getAuthHeaders(),
    }
  );

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch token status');
  }

  return data;
};
