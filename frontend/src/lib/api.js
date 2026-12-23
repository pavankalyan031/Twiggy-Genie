export const API_BASE = import.meta.env.VITE_API_BASE || (import.meta.env.DEV ? 'http://localhost:3001' : '');

function headers(token) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(API_BASE + path, {
    method, headers: headers(token),
    credentials: 'include',
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : {}; } catch { json = text; }
  if (!res.ok) throw new Error(json.error || json.message || `Request failed (${res.status})`);
  return json;
}

export async function streamAgent(token, message, onEvent) {
  const res = await fetch(API_BASE + '/api/agent/stream', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    credentials: 'include',
    body: JSON.stringify({ message })
  });
  if (!res.ok) throw new Error('Agent stream failed');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const parts = buf.split('\n\n');
    buf = parts.pop() || '';
    for (const part of parts) {
      const line = part.split('\n').find((l) => l.startsWith('data: '));
      if (!line) continue;
      try { onEvent(JSON.parse(line.slice(6))); } catch { /* ignore malformed */ }
    }
  }
  // flush remaining
  if (buf.trim()) {
    const line = buf.split('\n').find((l) => l.startsWith('data: '));
    if (line) { try { onEvent(JSON.parse(line.slice(6))); } catch {} }
  }
}

export const auth = {
  signup: (d) => api('/api/auth/signup', { method: 'POST', body: d }),
  login: (d) => api('/api/auth/login', { method: 'POST', body: d }),
  evalToken: (d) => api('/api/eval/token', { method: 'POST', body: d }),
  me: (token) => api('/api/me', { token })
};

export const restaurants = {
  list: (token, q) => api('/api/restaurants' + (q ? '?' + new URLSearchParams(q).toString() : ''), { token }),
  get: (id, token) => api(`/api/restaurants/${id}`, { token }),
  menu: (id, token) => api(`/api/restaurants/${id}/menu`, { token })
};

export const cart = {
  get: (token) => api('/api/cart', { token }),
  add: (token, dishId, qty = 1) => api('/api/cart/add', { method: 'POST', body: { dish_id: dishId, quantity: qty }, token }),
  remove: (token, dishId) => api('/api/cart/remove', { method: 'POST', body: { dish_id: dishId }, token }),
  clear: (token) => api('/api/cart/clear', { method: 'DELETE', token })
};

export const orders = {
  preview: (token) => api('/api/preview_order', { method: 'POST', token }),
  place: (token, confirmationId) => api('/api/place_order', { method: 'POST', body: { confirmation_id: confirmationId }, token }),
  list: (token) => api('/api/orders', { token }),
  get: (id, token) => api(`/api/orders/${id}`, { token }),
  cancel: (id, token) => api(`/api/orders/${id}/cancel`, { method: 'POST', token })
};

export const groups = {
  create: (token, name) => api('/api/groups', { method: 'POST', body: { name }, token }),
  list: (token) => api('/api/groups', { token }),
  join: (token, groupId) => api(`/api/groups/${groupId}/join`, { method: 'POST', token }),
  addItem: (token, groupId, dishId) => api(`/api/groups/${groupId}/items`, { method: 'POST', body: { dish_id: dishId }, token }),
  detail: (id, token) => api(`/api/groups/${id}`, { token })
};
