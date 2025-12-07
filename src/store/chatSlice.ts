

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Conversation, Message } from '../types';

interface ChatState {
  conversations: Conversation[];
  activeConversation: string | null;
  messages: Record<string, Message[]>;
  isLoading: boolean;
  pendingReceiverId: string | null; // Store receiver ID for temp conversations
}

const initialState: ChatState = {
  conversations: [],
  activeConversation: null,
  messages: {},
  isLoading: false,
  pendingReceiverId: null,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setConversations: (state, action: PayloadAction<Conversation[]>) => {
      state.conversations = action.payload;
    },
    addConversation: (state, action: PayloadAction<Conversation>) => {
      // Ensure new conversation is at the top
      state.conversations.unshift(action.payload);
    },
    updateConversation: (
      state,
      action: PayloadAction<{ conversationId: string; updates: Partial<Conversation> }>
    ) => {
      const conversation = state.conversations.find(
        (conv) => conv.id === action.payload.conversationId
      );
      if (conversation) {
        Object.assign(conversation, action.payload.updates);
      }
    },
    setActiveConversation: (state, action: PayloadAction<string | null>) => {
      state.activeConversation = action.payload;
    },
    setMessages: (
      state,
      action: PayloadAction<{ conversationId: string; messages: Message[] }>
    ) => {
      state.messages[action.payload.conversationId] = action.payload.messages;
    },
    addMessage: (
      state,
      action: PayloadAction<{ conversationId: string; message: Message }>
    ) => {
      if (!state.messages[action.payload.conversationId]) {
        state.messages[action.payload.conversationId] = [];
      }
      state.messages[action.payload.conversationId].push(action.payload.message);
    },
    prependMessages: (
      state,
      action: PayloadAction<{ conversationId: string; messages: Message[] }>
    ) => {
      if (!state.messages[action.payload.conversationId]) {
        state.messages[action.payload.conversationId] = [];
      }
      state.messages[action.payload.conversationId] = [
        ...action.payload.messages,
        ...state.messages[action.payload.conversationId],
      ];
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    setPendingReceiverId: (state, action: PayloadAction<string | null>) => {
      state.pendingReceiverId = action.payload;
    },
    /** FIX: Reducer to replace an optimistic message with the real one from the server. */
    replaceMessage: (
      state,
      action: PayloadAction<{ conversationId: string; oldClientId: string; newMessage: Message }>
    ) => {
      const messages = state.messages[action.payload.conversationId];
      if (messages) {
        // Find the message by the temporary clientId
        const index = messages.findIndex(
          (msg) => (msg as any).clientId === action.payload.oldClientId
        );
        if (index !== -1) {
          // Replace the temporary message with the real message
          messages[index] = action.payload.newMessage;
        } else {
          // Fallback: if not found, just append the real message
          messages.push(action.payload.newMessage);
        }
      } else {
        // Conversation messages array does not exist, initialize and add the message
        state.messages[action.payload.conversationId] = [action.payload.newMessage];
      }
    },
  },
});

export const {
  setConversations,
  addConversation,
  updateConversation,
  setActiveConversation,
  setMessages,
  addMessage,
  prependMessages,
  setLoading,
  setPendingReceiverId,
  replaceMessage, 
} = chatSlice.actions;
export default chatSlice.reducer;