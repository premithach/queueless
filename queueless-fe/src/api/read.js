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
  const response = await fetch(url, options);
  if (response.ok) pending.clear();
  return response;
}
