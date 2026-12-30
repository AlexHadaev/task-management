import axios from 'axios';

export const AUTH_TOKEN_KEY = 'tempoDeskToken';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

export function getErrorMessage(error) {
  return error.response?.data?.error || error.message || 'Не удалось выполнить запрос';
}