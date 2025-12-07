

import { useEffect, useRef, useState } from 'react';
import { useAppSelector, useAppDispatch } from '../hooks/redux';
import {
  setMessages,
  addMessage,
  setLoading,
  updateConversation,
  setConversations,
  setPendingReceiverId,
  setActiveConversation,
  replaceMessage, 
} from '../store/chatSlice';
import { chatAPI } from '../utils/api';
import { getSocket } from '../utils/socket';
import { Send, Loader, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export const ChatWindow = () => {
  const activeConversation = useAppSelector((state) => state.chat.activeConversation);
  const conversations = useAppSelector((state) => state.chat.conversations);
  // Safely access messages
  const messages = useAppSelector((state) => state.chat.messages[activeConversation || ''] || []); 
  const isLoading = useAppSelector((state) => state.chat.isLoading);
  const pendingReceiverId = useAppSelector((state) => state.chat.pendingReceiverId);
  const user = useAppSelector((state) => state.auth.user);
  const dispatch = useAppDispatch();
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);

  const conversation = conversations.find((c) => c.id === activeConversation);
  
  const otherParticipant = conversation?.participants.find(p => p.id !== user?.id);

  const receiverIdForNewChat = otherParticipant?.id || pendingReceiverId;

  // Function to scroll to the bottom of the chat window
  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior: behavior });
  };

  const loadMessages = async (pageToLoad: number) => {
    if (!activeConversation || loadingRef.current || (!hasMore && pageToLoad > 1)) return;

    loadingRef.current = true;
    dispatch(setLoading(true));

    try {
      const newMessages = await chatAPI.getMessages(activeConversation, pageToLoad);

      if (pageToLoad === 1) {
        dispatch(setMessages({ conversationId: activeConversation, messages: newMessages }));
      } else {
        dispatch({ type: 'chat/prependMessages', payload: { conversationId: activeConversation, messages: newMessages } });
      }

      setHasMore(newMessages.length === 50);
      setPage(pageToLoad);

      if (pageToLoad === 1) {
        // FIX: Mark as read on load and reset unread count
        const unreadMessageIds = newMessages
          .filter((msg) => !msg.read && msg.receiverId === user?.id)
          .map((msg) => msg.id);

        if (unreadMessageIds.length > 0) {
            await chatAPI.markAsRead(activeConversation);
        }
        
        // FIX: Update conversation state to clear unread count for the UI
        dispatch(updateConversation({
          conversationId: activeConversation,
          updates: { unreadCount: 0 },
        }));
        
        setTimeout(() => scrollToBottom('auto'), 0);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
      // toast.error('Error fetching messages');
    } finally {
      dispatch(setLoading(false));
      loadingRef.current = false;
    }
  };

  useEffect(() => {
    if (activeConversation) {
      setPage(1);
      setHasMore(true);
      // Clear existing messages before loading new ones
      dispatch(setMessages({ conversationId: activeConversation, messages: [] })); 
      loadMessages(1);
      
      // FIX: Mark conversation as read whenever it becomes active
      dispatch(updateConversation({
        conversationId: activeConversation,
        updates: { unreadCount: 0 },
      }));
    }
  }, [activeConversation, dispatch]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      const isAtBottom = container.scrollHeight - container.scrollTop <= container.clientHeight + 200;
      if (isAtBottom) {
        scrollToBottom();
      }
    }
  }, [messages.length]); 

  const handleScroll = () => {
    if (messagesContainerRef.current) {
      const { scrollTop } = messagesContainerRef.current;
      if (scrollTop === 0 && hasMore && !isLoading) {
        loadMessages(page + 1);
      }
    }
  };

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.addEventListener('scroll', handleScroll);
    }
    return () => {
      if (container) {
        container.removeEventListener('scroll', handleScroll);
      }
    };
  }, [hasMore, isLoading, page]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = messageText.trim();
    if (!content || sending || !receiverIdForNewChat) return;

    setSending(true);
    // FIX 1a: Clear message input immediately to prevent duplicate submissions
    setMessageText(''); 
    
    // FIX 1b: Generate a unique temporary ID for the client-side optimistic update
    const temporaryClientId = `client-temp-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`; 
    const currentConversationId = activeConversation || `temp-${temporaryClientId}`;

    // 1. Optimistically update UI
    const optimisticMessage = {
      id: 'optimistic-' + temporaryClientId, // Temporary unique ID
      conversationId: currentConversationId,
      senderId: user!.id,
      receiverId: receiverIdForNewChat,
      content,
      timestamp: new Date().toISOString(),
      read: false, 
      isOptimistic: true, // Tag as optimistic update
      clientId: temporaryClientId, // Store clientId for replacement <-- CRITICAL
    };
    dispatch(addMessage({ conversationId: currentConversationId, message: optimisticMessage as any }));

    scrollToBottom();

    try {
      const socket = getSocket();
      
      if (socket && socket.connected) {
        // Send via socket, including the temporary clientId
        socket.emit('sendMessage', {
          receiverId: receiverIdForNewChat,
          content,
          conversationId: currentConversationId.startsWith('temp-') ? null : currentConversationId,
          clientId: temporaryClientId, // CRITICAL: Send the client ID to be echoed back
        });

        // Clear pending receiver ID if it was a new chat
        if (pendingReceiverId) {
          dispatch(setPendingReceiverId(null));
        }

      } else {
        // REST Fallback (if socket not connected, send via API)
        const sentMessage = await chatAPI.sendMessage(receiverIdForNewChat, content);

        // FIX: When REST fallback is used, REPLACE the optimistic message.
        dispatch(replaceMessage({
          conversationId: currentConversationId,
          oldClientId: temporaryClientId,
          newMessage: sentMessage,
        }));
        
        // Handle new conversation scenario (ID changes from temp- to real)
        if (currentConversationId.startsWith('temp-') && sentMessage.conversationId !== currentConversationId) {
          // The conversation ID has been finalized by the server
          dispatch(setActiveConversation(sentMessage.conversationId));
          // Reload conversations to include the new one
          const updatedConversations = await chatAPI.getConversations();
          dispatch(setConversations(updatedConversations));
        }
      }
      
      // Update conversation metadata on successful send
      dispatch(updateConversation({
        conversationId: activeConversation!,
        updates: {
          lastMessage: { content, timestamp: new Date().toISOString(), senderId: user!.id, read: true } as any, 
          updatedAt: new Date().toISOString(),
        },
      }));

    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Failed to send message.');
      // Re-add content to input on failure
      setMessageText(content);
    } finally {
      setSending(false); 
    }
  };
  
  // ... (rest of ChatWindow component's JSX remains the same)
  
  if (!activeConversation) {
    return (
      <div className="flex-1 flex flex-col justify-center items-center text-center p-6 bg-white/70 backdrop-blur-sm">
        <MessageCircle className="w-16 h-16 text-teal-400 mb-4" />
        <h2 className="text-2xl font-semibold text-gray-800">Welcome to the Chat App</h2>
        <p className="text-gray-600 mt-2">
          Select a conversation from the list or start a new chat with the <Send className='inline w-4 h-4' /> button.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="p-4 border-b border-teal-200 bg-white/80 backdrop-blur-sm shadow-md flex items-center">
        <div className="w-10 h-10 bg-gradient-to-br from-teal-600 to-cyan-600 rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0 shadow-lg mr-3">
          {otherParticipant?.username?.charAt(0).toUpperCase() || '?'}
        </div>
        <h2 className="text-lg font-semibold text-gray-800 truncate">
          {otherParticipant?.username || 'New Chat'}
        </h2>
      </div>

      {/* Messages Area */}
      <div 
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-4"
        style={{ scrollBehavior: 'smooth' }}
      >
        {isLoading && page === 1 && (
          <div className="flex justify-center items-center p-4">
            <Loader className="w-6 h-6 animate-spin text-teal-500" />
            <span className="ml-2 text-teal-600">Loading messages...</span>
          </div>
        )}

        {/* Load More Button/Indicator */}
        {hasMore && messages.length > 0 && (
          <div className="flex justify-center p-2">
            <button 
              onClick={() => loadMessages(page + 1)}
              disabled={isLoading}
              className="text-sm text-teal-600 hover:text-teal-700 disabled:opacity-50 transition duration-200"
            >
              {isLoading ? 'Loading...' : 'Load Older Messages'}
            </button>
          </div>
        )}

        {messages.map((message, index) => {
          if (!message.content) return null; 
          
          const isOptimistic = (message as any).isOptimistic; 
          const isMyMessage = message.senderId === user?.id;
          
          if (isOptimistic) {
            const hasRealMessage = messages.some((msg) =>
              !((msg as any).isOptimistic) &&
              msg.content === message.content &&
              msg.senderId === message.senderId &&
              Math.abs(new Date(msg.timestamp).getTime() - new Date(message.timestamp).getTime()) < 1000
            );
            
            if (hasRealMessage) return null;
          }
          
          return (
            <div
              key={message.id} 
              className={`flex mb-4 ${isMyMessage ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-xs lg:max-w-md px-4 py-3 rounded-xl shadow-md transition-all duration-200 ${
                  isMyMessage
                    ? 'bg-gradient-to-r from-teal-600 to-cyan-700 text-white rounded-br-none' 
                    : 'bg-white text-gray-800 border border-gray-200 rounded-tl-none'
                } ${isOptimistic ? 'opacity-70' : ''}`}
              >
                <p className="whitespace-pre-wrap">{message.content}</p>

                <div className={`text-xs mt-1 flex items-center ${isMyMessage ? 'justify-end' : 'justify-start'} ${isMyMessage ? 'text-gray-200/90' : 'text-gray-500'}`}>
                  <span className="text-inherit">
                    {format(new Date(message.timestamp), 'h:mm a')}
                  </span>

                  {isMyMessage && !isOptimistic && (
                    <svg
                      className={`w-4 h-4 ml-1 ${message.read ? 'text-blue-300' : 'text-gray-400'}`}
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      {message.read ? (
                        <path d="M18.36 5.5l-9.13 9.14a.75.75 0 01-1.06 0L1.64 9.17a.75.75 0 010-1.06l1.06-1.06a.75.75 0 011.06 0l4.38 4.38 8.12-8.12a.75.75 0 011.06 0l1.06 1.06a.75.75 0 010 1.06zM6.92 14.65l1.84 1.84a.75.75 0 001.06 0l7.62-7.62a.75.75 0 000-1.06l-1.06-1.06a.75.75 0 00-1.06 0l-6.56 6.56-1.84-1.84a.75.75 0 00-1.06 0L5.86 13.59a.75.75 0 000 1.06z" />
                      ) : (
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      )}
                    </svg>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSendMessage} className="p-4 border-t border-teal-200 bg-white/80 backdrop-blur-sm shadow-lg">
        <div className="flex gap-3">
          <input
            type="text"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 px-4 py-3 border-2 border-teal-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all duration-200 bg-white/90 shadow-sm hover:border-teal-300"
            disabled={sending || isLoading}
          />
          <button
            type="submit"
            disabled={sending || isLoading || !messageText.trim()}
            className="bg-gradient-to-r from-teal-600 to-cyan-600 text-white px-6 py-3 rounded-xl hover:from-teal-700 hover:to-cyan-700 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2 shadow-lg hover:shadow-xl active:scale-95"
          >
            {sending ? <Loader className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </div>
      </form>
    </div>
  );
};