import { useEffect, useState } from 'react';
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
  const id = queue?.id;
  const serviceId = queue?.service_id;

  useEffect(() => {
    if (!id || busy) return;
    let active = true;
    let timer;
    async function refresh() {
      try {
        const [tokens, statistics, current] = await Promise.all([
          list ? getQueueTokens(id) : [],
          stats ? getQueueStatistics(id) : null,
          serviceId && list ? getServiceQueue(serviceId) : null,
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
        if (active) setSnapshot({ id, revision, error: error.message });
      } finally {
        if (active) timer = setTimeout(refresh, 5000);
      }
    }
    refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, serviceId, stats, list, busy, revision]);

  const current =
    snapshot?.id === id && snapshot?.revision === revision ? snapshot : null;
  return {
    tokens: current?.tokens ?? [],
    statistics: current?.statistics,
    status: current?.status ?? queue?.status,
    loading: Boolean(id && !current),
    error: current?.error,
  };
}
