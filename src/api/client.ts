import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { router } from 'expo-router';
import { API_BASE_URL, STORAGE_KEYS } from '../lib/env';
import { storage } from '../lib/storage';
import { useAuthStore } from '../store/auth';

export interface ApiError {
  message: string;
  status?: number;
  data?: any;
}

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await storage.get<string>(STORAGE_KEYS.token);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<any>) => {
    if (error.response?.status === 401) {
      // 同时清 storage 和 zustand store，避免 layout 守卫把用户拉回 (tabs)
      await useAuthStore.getState().signOut();
      router.replace('/login');
    }
    const apiError: ApiError = {
      message:
        error.response?.data?.message ??
        error.message ??
        '网络异常，请稍后再试',
      status: error.response?.status,
      data: error.response?.data,
    };
    return Promise.reject(apiError);
  },
);
