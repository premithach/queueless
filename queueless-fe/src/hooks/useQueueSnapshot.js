import { useEffect, useRef, useState } from 'react';
import {
  getQueueStatistics,
  getQueueTokens,
  getServiceQueue,
} from '../api/businessApi';

// Keep the last successful snapshot while refreshing. A mutation or service
// switch invalidates pending reads, and slow requests never overlap a timer.
export default function useQueueSnapshot(
  queue,
  { stats = false, list = true, busy = false, revision = 0 } = {}
) {
  const [snapshot, setSnapshot] = useState(null);
  const initialized = useRef(false);
  const id = queue?.id;
  const serviceId = queue?.service_id;

  useEffect(() => {
    if (!id || busy) return;
    let active = true;
    let timer;
    // The service list includes fresh status only on initial navigation.
    let first = !initialized.current && revision === 0;
    initialized.current = true;
    async function refresh() {
      try {
        const [tokens, statistics, current] = await Promise.all([
          list ? getQueueTokens(id) : [],
          stats ? getQueueStatistics(id) : null,
          !first && serviceId && list ? getServiceQueue(serviceId) : null,
        ]);
        if (active)
          setSnapshot({
            id,
            revision,
            tokens,
            statistics,
            status: current?.status,
          });
      } catch (error) {
        if (active) {
          setSnapshot((previous) => ({
            ...(previous?.id === id ? previous : { id }),
            error: error.message,
          }));
        }
      } finally {
        first = false;
        if (active) timer = setTimeout(refresh, 5000);
      }
    }
    refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, serviceId, stats, list, busy, revision]);

  // Keep same-queue data on screen, but lock actions until the new revision arrives.
  const current = snapshot?.id === id ? snapshot : null;
  return {
    confirmStatus(status) {
      setSnapshot((previous) => previous?.id === id ? { ...previous, status } : previous);
    },
    confirmFinish(number, status) {
      setSnapshot((previous) => {
        if (previous?.id !== id || !previous.tokens) return previous;
        const tokens = previous.tokens.map((token) =>
          token.token_number === number && token.status === 'SERVING'
            ? { ...token, status }
            : token
        );
        return { ...previous, tokens };
      });
    },
    confirmCall(token) {
      setSnapshot((previous) => {
        if (previous?.id !== id || !previous.tokens) return previous;
        const tokens = previous.tokens.filter((item) => item.id !== token.id);
        const waiting = previous.tokens.find((item) => item.id === token.id);
        return { ...previous, tokens: [{ ...waiting, ...token }, ...tokens] };
      });
    },
    tokens: current?.tokens ?? [],
    statistics: current?.statistics,
    status: current?.status ?? queue?.status,
    loading: Boolean(id && !current),
    hasData: Boolean(current?.tokens),
    refreshing: Boolean(current && current.revision !== revision),
    error: current?.error,
  };
}
