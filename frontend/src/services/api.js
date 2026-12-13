import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function resolveMediaUrl(imageUrl) {
  if (!imageUrl) return '';
  if (/^https?:\/\//i.test(imageUrl) || imageUrl.startsWith('blob:') || imageUrl.startsWith('data:')) {
    return imageUrl;
  }
  const normalizedPath = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`;
  return `${BACKEND_ORIGIN}${normalizedPath}`;
}

export async function fetchBackendHealth() {
  const response = await apiClient.get('/health');
  return response.data;
}

export async function fetchDashboardStats() {
  const response = await apiClient.get('/dashboard/stats');
  return response.data.data;
}

export async function fetchMilkProducts(search = '') {
  const response = await apiClient.get('/milk-products', {
    params: search.trim() ? { search: search.trim() } : undefined,
  });
  return response.data.data;
}

export async function fetchMedicines(search = '') {
  const response = await apiClient.get('/medicines', {
    params: search.trim() ? { search: search.trim() } : undefined,
  });
  return response.data.data;
}

export async function fetchFeedProducts() {
  const response = await apiClient.get('/cow-products');
  return response.data.data;
}

export async function fetchPendingUpdates() {
  const response = await apiClient.get('/updates', { params: { status: 'pending' } });
  return response.data;
}

export async function savePendingUpdate(updateId, body) {
  const response = await apiClient.put(`/updates/${encodeURIComponent(updateId)}`, body);
  return response.data;
}

export async function approvePendingUpdate(updateId, body) {
  const response = await apiClient.post(
    `/updates/${encodeURIComponent(updateId)}/approve`,
    body
  );
  return response.data;
}

export async function discardPendingUpdate(updateId) {
  const response = await apiClient.delete(`/updates/${encodeURIComponent(updateId)}`);
  return response.data;
}

export async function uploadImageFile(file) {
  const formData = new FormData();
  formData.append('image', file);
  const response = await apiClient.post('/uploads', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data.data;
}

export default apiClient;
