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
