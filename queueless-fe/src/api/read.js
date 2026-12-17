// Share concurrent reads only. Never replay a completed queue response.
const pending = new Map();

export function read(url, options = {}) {
  const key = JSON.stringify([url, options.headers]);
  if (pending.has(key)) return pending.get(key);

  const request = fetch(url, { ...options, signal: AbortSignal.timeout(10000) })
    .then(async (response) => ({ ok: response.ok, data: await response.json() }))
    .finally(() => {
      if (pending.get(key) === request) pending.delete(key);
    });
  pending.set(key, request);
  return request;
}

export async function mutate(url, options) {
  try {
    return await fetch(url, options);
  } finally {
    // A lost response can still mean the server committed the write.
    pending.clear();
  }
}

// A deadline applies to both the headers and the response body. Never replay
// a write automatically: the server may have committed it before disconnect.
export async function queueWrite(url, options, fallback) {
  let response;
  let data;
  try {
    response = await mutate(url, { ...options, signal: AbortSignal.timeout(8000) });
    data = await response.json();
    if (response.status >= 500 || !data) throw new Error('Unconfirmed response');
  } catch (cause) {
    pending.clear();
    const error = new Error('Could not confirm the action. Check the refreshed queue before trying again.', { cause });
    error.unconfirmed = true;
    throw error;
  }
  if (!response.ok) throw new Error(data.message || fallback);
  return data;
}
