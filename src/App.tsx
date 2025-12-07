

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { Toaster } from 'react-hot-toast';
import { useEffect } from 'react';
import { Login } from './components/Login';
import { Register } from './components/Register';
import { ChatLayout } from './components/ChatLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { store, persistor } from './store';
import { useAppSelector, useAppDispatch } from './hooks/redux';
import { checkTokenExpiry, logout } from './store/authSlice'; // <-- NEW: Import logout
import { initializeSocket, disconnectSocket } from './utils/socket';
import { setUnauthorizedHandler } from './utils/api'; // <-- NEW: Import handler setter

function AppContent() {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const token = useAppSelector((state) => state.auth.token);
  const dispatch = useAppDispatch();

  // FIX: Centralize socket and unauthorized handler logic
  useEffect(() => {
    // 1. Set the handler for the API interceptor
    const handleUnauthorized = () => {
      // Disconnect socket BEFORE dispatching logout to stop socket-related retries
      disconnectSocket(); 
      dispatch(logout()); // Soft logout via Redux, allowing ProtectedRoute to handle navigation
    };
    setUnauthorizedHandler(handleUnauthorized);

    // 2. Token/Socket Initialization
    if (token) {
      dispatch(checkTokenExpiry());
    }
    if (isAuthenticated && token) {
      initializeSocket(token);
    }
    
    // Cleanup: Disconnect socket on unmount
    return () => {
      disconnectSocket();
    };
  }, [isAuthenticated, token, dispatch]);

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={isAuthenticated ? <Navigate to="/chat" replace /> : <Login />}
        />
        <Route
          path="/register"
          element={isAuthenticated ? <Navigate to="/chat" replace /> : <Register />}
        />
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <ChatLayout />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/chat" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

function App() {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <AppContent />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#363636',
              color: '#fff',
            },
            success: {
              duration: 2000,
              iconTheme: {
                primary: '#4ade80',
                secondary: '#fff',
              },
            },
            error: {
              duration: 3000,
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fff',
              },
            },
          }}
        />
      </PersistGate>
    </Provider>
  );
}

export default App;