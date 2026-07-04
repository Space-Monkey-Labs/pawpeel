export const API_BASE_URL = import.meta.env.VITE_API_URL || 
  (import.meta.env.DEV ? 'http://localhost:8000' : 'https://pawpeel-production.up.railway.app');

export const getApiUrl = (path) => `${API_BASE_URL}${path}`;
