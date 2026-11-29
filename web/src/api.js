async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

export const api = {
  list: () => request('GET', '/api/games'),
  search: (q) => request('GET', `/api/search?q=${encodeURIComponent(q)}`),
  add: (game) => request('POST', '/api/games', game),
  addMany: (body) => request('POST', '/api/games/bulk', body),
  update: (id, fields) => request('PATCH', `/api/games/${id}`, fields),
  remove: (id) => request('DELETE', `/api/games/${id}`),
  refresh: (id) => request('POST', `/api/games/${id}/refresh`),
  importSteam: () => request('POST', '/api/import/steam'),
  importPsn: () => request('POST', '/api/import/psn'),
};
