import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

export function getErrorMessage(error) {
  return error.response?.data?.error || error.message || 'Не удалось выполнить запрос';
}