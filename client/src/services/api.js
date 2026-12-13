import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function checkApiHealth() {
  const response = await api.get('/health');
  return response.data;
}

export default api;
