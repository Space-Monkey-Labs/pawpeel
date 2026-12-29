// Defaults to PawPeel's production FastAPI Railway backend unless overridden via VITE_API_URL
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'https://pawpeel-production.up.railway.app'
).replace(/\/$/, '');

export const getApiUrl = (path: string): string => `${API_BASE_URL}${path}`;
