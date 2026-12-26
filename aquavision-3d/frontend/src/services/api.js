const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getHealth: () => request('/health'),
  getNetwork: () => request('/network'),
  getLatestReadings: () => request('/readings/latest'),
  getHistory: (mpId, limit = 80) => {
    const params = new URLSearchParams();
    if (mpId) params.set('mp_id', mpId);
    params.set('limit', String(limit));
    return request(`/readings/history?${params.toString()}`);
  },
  submitReading: (payload) =>
    request('/readings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getSensorsStatus: () => request('/sensors/status'),
  toggleSensorConnection: (mpId) =>
    request(`/sensors/${encodeURIComponent(mpId)}/toggle-connection`, {
      method: 'POST',
    }),
  simulateTick: () => request('/simulate/tick', { method: 'POST' }),
  injectSensorAnomaly: (payload) =>
    request('/simulate/inject-sensor-anomaly', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAIModelInfo: () => request('/ai/model-info'),
  getAIAnalyses: () => request('/ai/analyze'),
  analyzeCustomReading: (payload) =>
    request('/ai/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  retrainAI: () => request('/ai/retrain', { method: 'POST' }),
  getAlerts: (limit = 40) => request(`/alerts?limit=${limit}`),
  getSimulations: () => request('/simulations'),
  runSimulation: (payload) =>
    request('/simulations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getReportsSummary: () => request('/reports/summary'),
};
