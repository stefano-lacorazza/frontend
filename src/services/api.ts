import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_API_URL = 'http://10.0.2.2:8000/api/'; // Default for Android Emulator

const api = axios.create({
  baseURL: DEFAULT_API_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Setup request interceptor to attach token
api.interceptors.request.use(
  async (config) => {
    // Dynamically update baseURL if saved in AsyncStorage
    const savedUrl = await AsyncStorage.getItem('api_url');
    if (savedUrl) {
      config.baseURL = savedUrl;
    }
    
    const token = await AsyncStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Token ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export const setAuthToken = async (token: string | null) => {
  if (token) {
    await AsyncStorage.setItem('auth_token', token);
  } else {
    await AsyncStorage.removeItem('auth_token');
  }
};

export const getApiUrl = async (): Promise<string> => {
  const url = await AsyncStorage.getItem('api_url');
  return url || DEFAULT_API_URL;
};

export const setApiUrl = async (url: string) => {
  let formattedUrl = url.trim();
  if (!formattedUrl.endsWith('/')) {
    formattedUrl += '/';
  }
  await AsyncStorage.setItem('api_url', formattedUrl);
  api.defaults.baseURL = formattedUrl;
};

export default api;
