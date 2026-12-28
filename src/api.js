const BASE = '/api';

function getHeaders() {
  const token = localStorage.getItem('ce_token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { ...getHeaders(), ...options.headers },
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('The local server is unavailable. Restart Caption Engine and try again.'); }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  register: (username, password, displayName) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, displayName }),
    }),

  login: (username, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  health: () => request('/health'),

  me: () => request('/auth/me'),

  generate: (payload, signal) =>
    request('/captions/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
    }),

  sendEmail: ({ source, ...payload }) => {
    const { preview, ...content } = source;
    if (content.media) content.media = content.media.map(({ preview, size, ...file }) => file);
    return request('/captions/email', { method: 'POST', body: JSON.stringify({ ...payload, source: content }) });
  },

  history: (page = 1, limit = 20) =>
    request(`/captions/history?page=${page}&limit=${limit}`),

  deleteHistory: (id) =>
    request(`/captions/history/${id}`, { method: 'DELETE' }),
};
