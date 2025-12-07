


import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { persistStore, persistReducer } from 'redux-persist';
// Use default localStorage storage for CHAT data
import storage from 'redux-persist/lib/storage'; 
import authReducer from './authSlice';
import chatReducer from './chatSlice';

// FIX 3: Define persistence only for the chat slice
const chatPersistConfig = {
  key: 'chat',
  storage: storage, // Default: uses localStorage for chat data (optional but safer to keep chat data persistent)
  whitelist: ['conversations', 'activeConversation', 'messages'], 
};

// Define the combined reducer
const combinedReducer = combineReducers({
  // FIX 3: Use authReducer directly. Token persistence is now manually handled by sessionStorage in authSlice.ts.
  auth: authReducer, 
  // Only persist the chat data
  chat: persistReducer(chatPersistConfig, chatReducer), 
});

/**
 * Global root reducer that handles state reset on logout.
 */
const rootReducer: typeof combinedReducer = (state, action) => {
  // If the logout action is dispatched, clear all state
  if (action.type === 'auth/logout') {
    // Reset the state tree by setting state to undefined
    return combinedReducer(undefined, action); 
  }

  return combinedReducer(state, action);
};

export const store = configureStore({
  reducer: rootReducer, // Use the rootReducer wrapper
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Still need to ignore persist actions for the chat slice
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE', 'auth/logout'],
      },
    }),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof combinedReducer>; 
export type AppDispatch = typeof store.dispatch;