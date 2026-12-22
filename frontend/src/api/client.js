const TOKEN_KEY = 'hr_pulse_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, { ...options, headers });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      msg = data.detail || data.message || msg;
    } catch {
      const text = await res.text();
      if (text) msg = text;
    }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res;
}

export const api = {
  health: () => request('/api/health'),
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),
  updateSettings: (payload) =>
    request('/api/auth/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  listDatasets: () => request('/api/datasets'),
  loadSampleDataset: () => request('/api/datasets/sample', { method: 'POST' }),
  uploadDataset: (file, name) => {
    const fd = new FormData();
    fd.append('file', file);
    if (name) fd.append('name', name);
    return request('/api/datasets/upload', { method: 'POST', body: fd });
  },
  deleteDataset: (datasetId) =>
    request(`/api/datasets/${datasetId}`, { method: 'DELETE' }),
  getEmployees: (datasetId, params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/api/datasets/${datasetId}/employees?${qs.toString()}`);
  },

  getAnalytics: (datasetId) => request(`/api/analytics/${datasetId}`),

  analyzeWithGroq: (datasetId, payload = {}) =>
    request(`/api/ai/${datasetId}/analyze`, { method: 'POST', body: JSON.stringify(payload) }),
  listAiReports: (datasetId) => request(`/api/ai/${datasetId}/reports`),
  getChatHistory: (datasetId) => request(`/api/ai/${datasetId}/chat`),
  sendChatQuestion: (datasetId, payload) =>
    request(`/api/ai/${datasetId}/chat`, { method: 'POST', body: JSON.stringify(payload) }),
  clearChatHistory: (datasetId) =>
    request(`/api/ai/${datasetId}/chat`, { method: 'DELETE' }),

  downloadFile: async (url, fallbackFilename) => {
    const token = getToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      let msg = 'Download failed';
      try {
        const d = await res.json();
        msg = d.detail || msg;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    const disp = res.headers.get('content-disposition') || '';
    const match = disp.match(/filename="?([^"]+)"?/i);
    const filename = match ? match[1] : fallbackFilename;

    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  },
};
