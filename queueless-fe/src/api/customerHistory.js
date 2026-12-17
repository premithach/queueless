import { getToken } from '../utils/auth';
import { getQueueHistory } from './queueApi';

// Keep only the current session in memory. Never persist visit data.
let session;

export function clearHistory() {
  session = undefined;
}

export function cachedHistory() {
  return session?.token === getToken() && Date.now() - session.updated < 60000
    ? session.rows
    : null;
}

export function refreshHistory() {
  const token = getToken();
  if (!token) return Promise.reject(new Error('Sign in required'));
  if (session?.token !== token) session = { token };

  const current = session;
  if (!current.pending) {
    current.pending = getQueueHistory(AbortSignal.timeout(10000))
      .then((rows) => {
        if (current !== session || token !== getToken()) {
          throw new Error('Session changed');
        }
        current.rows = rows;
        current.updated = Date.now();
        return rows;
      })
      .finally(() => {
        current.pending = null;
      });
  }
  return current.pending;
}

export function warmHistory() {
  if (!cachedHistory()) refreshHistory().catch(() => {});
}
