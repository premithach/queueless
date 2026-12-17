const configured = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');
const retired = 'https://queueless-production-0d56.up.railway.app';

export const API_BASE_URL =
  configured && configured !== retired
    ? configured
    : import.meta.env.DEV
      ? 'http://localhost:3000'
      : 'https://queueless-y30e.onrender.com';
