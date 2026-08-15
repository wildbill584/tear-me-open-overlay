export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8790';

async function req(path, options) {
  const res = await fetch(API_BASE + path, {
    headers: { 'content-type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`${res.status} ${t}`);
  }
  return res.json();
}

export const api = {
  health: () => req('/health'),
  stats: () => req('/api/stats'),
  moderateChat: (id, hidden) =>
    req(`/api/chat/${id}/moderate`, { method: 'POST', body: JSON.stringify({ hidden }) }),
  setCallStatus: (id, status) =>
    req(`/api/calls/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }),
  getWidget: () => req('/api/widget'),
  setWidget: (mode, payload = null) =>
    req('/api/widget', { method: 'POST', body: JSON.stringify({ mode, payload }) }),
};
