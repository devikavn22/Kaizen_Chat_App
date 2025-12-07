

import axios from 'axios';
import { AuthResponse, Conversation, Message, User } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 second timeout
});

// A placeholder for the unauthorized handler (set by App.tsx)
let onUnauthorizedHandler: (() => void) | null = null;

// Function to allow App.tsx to set the handler
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorizedHandler = handler;
};

// Log API configuration (only in development)
if (import.meta.env.DEV) {
  console.log('API Base URL:', API_BASE_URL);
  console.log('Full API URL will be:', `${API_BASE_URL}/auth/register`);
}

// Request interceptor to add token
api.interceptors.request.use(
  (config) => {
    // FIX 2: Standardize token access to sessionStorage
    const token = sessionStorage.getItem('token'); 
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/')) {
      console.error('API 401 Unauthorized. Triggering soft logout.');
      
      if (onUnauthorizedHandler) {
        onUnauthorizedHandler(); // Call the Redux logout action
      } else {
        // Fallback: clear token and force redirect only if handler is not set
        sessionStorage.removeItem('token');
        window.location.href = '/login'; 
      }
    }
    
    // Log errors in development
    if (import.meta.env.DEV) {
      console.error('API Error:', error.response?.status, error.response?.data);
    }
    
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/login', { email, password });
    return response.data;
  },
  register: async (username: string, email: string, password: string): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/register', {
      username,
      email,
      password,
    });
    return response.data;
  },
};

export const chatAPI = {
  getUsers: async (): Promise<User[]> => {
    const response = await api.get<User[]>('/users');
    return response.data;
  },
  getConversations: async (): Promise<Conversation[]> => {
    const response = await api.get<Conversation[]>('/conversations');
    return response.data;
  },
  getMessages: async (conversationId: string, page: number = 1, limit: number = 50): Promise<Message[]> => {
    const response = await api.get<Message[]>(`/conversations/${conversationId}/messages`, {
      params: { page, limit },
    });
    return response.data;
  },
  sendMessage: async (receiverId: string, content: string): Promise<Message> => {
    const response = await api.post<Message>('/messages', { receiverId, content });
    return response.data;
  },
  markAsRead: async (conversationId: string): Promise<{ success: boolean; readCount: number }> => {
    const response = await api.post<{ success: boolean; readCount: number }>(
      `/conversations/${conversationId}/read`,
      {}
    );
    return response.data;
  },
};