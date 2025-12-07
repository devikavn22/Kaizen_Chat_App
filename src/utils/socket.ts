

import { io, Socket } from 'socket.io-client';
import { Message } from '../types';
import { store } from '../store';
import {
  addMessage,
  updateConversation,
  setMessages,
  replaceMessage,
} from '../store/chatSlice';
import toast from 'react-hot-toast';
import { chatAPI } from './api';

let socket: Socket | null = null;

export const initializeSocket = (token: string): Socket => {
  if (socket?.connected) {
    return socket;
  }

  const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
  
  if (socket) {
    socket.disconnect();
    socket = null;
  }

  socket = io(SOCKET_URL, {
    auth: {
      token,
    },
    transports: ['websocket', 'polling'],
  });

  socket.on('connect', () => {
    console.log('Socket connected');
    toast.success('Connected to chat server', { duration: 2000 });
  });

  socket.on('disconnect', () => {
    console.log('Socket disconnected');
  });

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error);
    toast.error('Connection error. Retrying...');
  });

  socket.on('reconnect', () => {
    console.log('Socket reconnected');
    toast.success('Reconnected to chat server', { duration: 2000 });
  });

  socket.on('newMessage', (message: Message & { clientId?: string }) => {
    const state = store.getState();
    const { activeConversation, conversations, messages } = state.chat;
    const { user } = state.auth;
    const conversationId = message.conversationId;
    const currentMessages = messages[conversationId] || [];

    // -----------------------------------------------------------
    // FIX 1: Always handle messages from current user with clientId
    // -----------------------------------------------------------
    if (message.clientId && message.senderId === user?.id) {
      store.dispatch(replaceMessage({ 
        conversationId: message.conversationId, 
        oldClientId: message.clientId, 
        newMessage: message 
      }));
      
      store.dispatch(updateConversation({
          conversationId,
          updates: {
              lastMessage: message,
              updatedAt: message.timestamp,
          } as any
      }));
      return;
    }
    // -----------------------------------------------------------

    // Check if the message is already present by its final server ID.
    const isDuplicateByRealId = currentMessages.some((msg) => msg.id === message.id); 
    if (isDuplicateByRealId) {
      return; 
    }
    
    store.dispatch(addMessage({ conversationId: message.conversationId, message }));

    const isNewMessageFromOtherUser = message.senderId !== user?.id;
    const isMessageInActiveChat = activeConversation === message.conversationId;

    if (isNewMessageFromOtherUser) {
      if (isMessageInActiveChat) {
        chatAPI.markAsRead(conversationId);
        store.dispatch(updateConversation({
          conversationId,
          updates: { unreadCount: 0 },
        }));
      } else {
        const conversation = conversations.find((c) => c.id === conversationId);
        let unreadCount = 1;
        if (conversation) {
          unreadCount = (conversation.unreadCount || 0) + 1;
        }
        
        store.dispatch(updateConversation({
          conversationId: message.conversationId,
          updates: {
            lastMessage: message,
            updatedAt: message.timestamp,
            unreadCount: unreadCount,
          },
        }));
        toast.success(`New message from ${message.sender?.username || 'user'}`, {
          duration: 3000,
        });
      }
    }
  });

  socket.on('messageRead', (data: { conversationId: string; messageIds: string[] }) => {
    const state = store.getState();
    const conversationMessages = state.chat.messages[data.conversationId] || [];
    const updatedMessages = conversationMessages.map((msg) =>
      data.messageIds.includes(msg.id) ? { ...msg, read: true } : msg
    );
    store.dispatch(setMessages({ conversationId: data.conversationId, messages: updatedMessages }));
    
    // Update conversation unread count (recalculate based on remaining unread messages)
    const conversation = state.chat.conversations.find((c) => c.id === data.conversationId);
    if (conversation) {
      // Recalculate unread count: only messages where I am the receiver count as unread.
      const unreadCount = updatedMessages.filter((m) => !m.read && m.receiverId === state.auth.user?.id).length;
      store.dispatch(updateConversation({
        conversationId: data.conversationId,
        updates: { unreadCount },
      }));
    }
  });

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const getSocket = (): Socket | null => {
  return socket;
};