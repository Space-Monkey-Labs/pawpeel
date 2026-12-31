// Defaults to same-origin PawPeel API routes (/api/*) unless overridden via VITE_API_URL
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || '/api'
).replace(/\/$/, '');

export const getApiUrl = (path: string): string => `${API_BASE_URL}${path}`;
