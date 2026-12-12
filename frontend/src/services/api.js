import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function fetchBackendHealth() {
  const response = await apiClient.get('/health');
  return response.data;
}

export async function fetchDashboardStats() {
  const response = await apiClient.get('/dashboard/stats');
  return response.data.data;
}

export async function fetchDoctors() {
  const response = await apiClient.get('/doctors');
  return response.data.data;
}

export async function updateDoctor(doctorId, payload) {
  const response = await apiClient.put(`/doctors/${encodeURIComponent(doctorId)}`, payload);
  return response.data;
}

export async function deleteDoctor(doctorId) {
  const response = await apiClient.delete(`/doctors/${encodeURIComponent(doctorId)}`);
  return response.data;
}

export default apiClient;
