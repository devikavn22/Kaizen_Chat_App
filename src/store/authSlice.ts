

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { User } from '../types';
import { jwtDecode } from 'jwt-decode';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

// FIX 1: Initialize from sessionStorage consistently
const getInitialState = (): AuthState => {
  const storedToken = sessionStorage.getItem('token'); // <-- Changed to sessionStorage
  let initialUser: User | null = null;
  let initialAuth = false;

  if (storedToken) {
    try {
      const decoded: any = jwtDecode(storedToken);
      const currentTime = Date.now() / 1000;
      if (decoded.exp > currentTime) {
        initialUser = decoded.user || {
          id: decoded.id,
          username: decoded.username,
          email: decoded.email,
        };
        initialAuth = true;
      } else {
        sessionStorage.removeItem('token'); // <-- Changed to sessionStorage
      }
    } catch {
      sessionStorage.removeItem('token'); // <-- Changed to sessionStorage
    }
  }

  return {
    user: initialUser,
    token: storedToken,
    isAuthenticated: initialAuth,
  };
};

const initialState: AuthState = getInitialState();

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuth: (state, action: PayloadAction<{ token: string; user: User }>) => {
      sessionStorage.setItem('token', action.payload.token); // <-- Changed to sessionStorage
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.isAuthenticated = true;
    },
    logout: (state) => {
      sessionStorage.removeItem('token'); // <-- Changed to sessionStorage
      state.token = null;
      state.user = null;
      state.isAuthenticated = false;
    },
    checkTokenExpiry: (state) => {
      const token = state.token || sessionStorage.getItem('token'); // <-- Changed to sessionStorage
      if (!token) {
        state.isAuthenticated = false;
        return;
      }
      try {
        const decoded: any = jwtDecode(token);
        const currentTime = Date.now() / 1000;
        if (decoded.exp < currentTime) {
          sessionStorage.removeItem('token'); // <-- Changed to sessionStorage
          state.token = null;
          state.user = null;
          state.isAuthenticated = false;
        }
      } catch {
        sessionStorage.removeItem('token'); // <-- Changed to sessionStorage
        state.token = null;
        state.user = null;
        state.isAuthenticated = false;
      }
    },
  },
});

export const { setAuth, logout, checkTokenExpiry } = authSlice.actions;
export default authSlice.reducer;