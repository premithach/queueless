import { read, mutate } from './read';
import { API_BASE_URL } from './baseUrl';

export const joinQueue = async (queueId) => {
  const authData = JSON.parse(localStorage.getItem('queueless_auth'));

  const response = await mutate(`${API_BASE_URL}/queues/${queueId}/join`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authData?.token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to join queue');
  }

  return data;
};

export const getTokenStatus = async (queueId, tokenId) => {
  const { ok, data } = await read(
    `${API_BASE_URL}/queues/${queueId}/tokens/${tokenId}/status`
  );

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch token status');
  }

  return data;
};

export const cancelToken = async (tokenId) => {
  const authData = JSON.parse(localStorage.getItem('queueless_auth'));

  const response = await mutate(`${API_BASE_URL}/tokens/${tokenId}/cancel`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authData?.token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to cancel token');
  }

  return data;
};

export const getQueueHistory = async (signal) => {
  const authData = JSON.parse(localStorage.getItem('queueless_auth'));

  const response = await fetch(`${API_BASE_URL}/users/me/queue-history`, {
    signal,
    headers: {
      Authorization: `Bearer ${authData?.token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch queue history');
  }

  return data;
};

export const getActiveQueueTokens = async () => {
  const authData = JSON.parse(localStorage.getItem('queueless_auth'));

  const { ok, data } = await read(`${API_BASE_URL}/users/me/active-queues`, {
    headers: {
      Authorization: `Bearer ${authData?.token}`,
    },
  });

  if (!ok) {
    throw new Error(data.message || 'Failed to fetch active queues');
  }

  return data;
};
