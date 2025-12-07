


import { useEffect, useState } from 'react';
import { useAppSelector, useAppDispatch } from '../hooks/redux';
import { setConversations, setActiveConversation } from '../store/chatSlice';
import { logout } from '../store/authSlice';
import { chatAPI } from '../utils/api';
import { formatDistanceToNow } from 'date-fns';
import { MessageCircle, LogOut, Search, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { NewChatModal } from './NewChatModal';
import { Conversation } from '../types';

interface ChatListProps {
  onSelectChat?: () => void;
}

export const ChatList = ({ onSelectChat }: ChatListProps) => {
  const conversations = useAppSelector((state) => state.chat.conversations);
  const activeConversation = useAppSelector((state) => state.chat.activeConversation);
  const user = useAppSelector((state) => state.auth.user);
  const dispatch = useAppDispatch();
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadConversations();
    const interval = setInterval(loadConversations, 3000); // Refresh every 3 seconds to update unread counts
    
    // Listen for open new chat event
    const handleOpenNewChat = () => {
      setShowNewChatModal(true);
    };
    window.addEventListener('openNewChat', handleOpenNewChat);
    
    return () => {
      clearInterval(interval);
      window.removeEventListener('openNewChat', handleOpenNewChat);
    };
  }, []);

  const loadConversations = async () => {
    try {
      const data = await chatAPI.getConversations();
      dispatch(setConversations(data));
    } catch (error: any) {
      toast.error('Failed to load conversations');
    }
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
    toast.success('Logged out successfully');
  };

  // FIX: Deduplicate conversations based on the other participant's ID
  const conversationMap = new Map<string, Conversation>();
  
  for (const conversation of conversations) {
    const otherParticipant = conversation.participants.find((p) => p.id !== user?.id);
    if (otherParticipant) {
      // Use the participant's ID as the key.
      const existing = conversationMap.get(otherParticipant.id);
      
      // Only keep the most recently updated conversation for this participant
      if (!existing || new Date(conversation.updatedAt) > new Date(existing.updatedAt)) {
        conversationMap.set(otherParticipant.id, conversation);
      }
    }
  }

  // Convert map values back to an array and sort by updated date
  const deduplicatedConversations = Array.from(conversationMap.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  // --------------------------------------------------------------------------

  const filteredConversations = deduplicatedConversations.filter((conv) => {
    const otherParticipant = conv.participants.find((p) => p.id !== user?.id);
    return otherParticipant?.username.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const formatTime = (timestamp: string) => {
    try {
      return formatDistanceToNow(new Date(timestamp), { addSuffix: true });
    } catch {
      return '';
    }
  };

  return (
    <div className="flex flex-col h-full bg-white border-r border-gray-200">
      {/* Header - FIX: Display current user name */}
      <div className="p-4 border-b border-teal-200 bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">
            Chat App
          </h2>
          <button
            onClick={handleLogout}
            className="text-white hover:text-red-300 transition-colors duration-200 p-2 rounded-full hover:bg-white/10"
            aria-label="Logout"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm mt-1 opacity-90">
          Welcome, <span className="font-semibold">{user?.username || 'Guest'}</span>
        </p>
      </div>

      {/* Search and New Chat */}
      <div className="p-4 flex items-center gap-3 border-b border-gray-100 bg-gray-50/50">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search chats..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition"
          />
        </div>
        <button
          onClick={() => setShowNewChatModal(true)}
          className="bg-teal-500 hover:bg-teal-600 text-white p-2 rounded-full shadow-lg transition-all duration-200 active:scale-95 flex-shrink-0"
          aria-label="Start New Chat"
        >
          <Plus className="w-6 h-6" />
        </button>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto bg-gray-50">
        {filteredConversations.length === 0 && !searchQuery ? (
          <div className="flex flex-col items-center justify-center h-full text-teal-600 p-8">
            <MessageCircle className="w-16 h-16 mb-4 opacity-50 animate-pulse" />
            <div className="text-center">
              <p className="mb-2 font-semibold">No conversations yet</p>
              <p className="text-sm mb-4 text-teal-500">Click the + button to start a new chat!</p>
            </div>
          </div>
        ) : filteredConversations.length === 0 && searchQuery ? (
          <div className="flex flex-col items-center justify-center h-full text-teal-600 p-8">
            <Search className="w-16 h-16 mb-4 opacity-50" />
            <p className="text-center">No conversations found matching "{searchQuery}"</p>
          </div>
        ) : (
          filteredConversations.map((conversation) => {
            const otherParticipant = conversation.participants.find(
              (p) => p.id !== user?.id
            );
            const isActive = conversation.id === activeConversation;

            return (
              <div
                key={conversation.id} // Use the specific conversation ID as key
                onClick={() => {
                  dispatch(setActiveConversation(conversation.id));
                  onSelectChat?.();
                }}
                className={`p-4 border-b border-gray-100 cursor-pointer transition-all duration-150 ${
                  isActive
                    ? 'bg-teal-100 border-l-4 border-teal-500 shadow-inner'
                    : 'hover:bg-gray-50'
                }`}
              >
                <div className="flex items-start">
                  <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0 shadow-md mr-3">
                    {otherParticipant?.username.charAt(0).toUpperCase() || '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-semibold text-gray-900 truncate">
                        {otherParticipant?.username || 'Unknown'}
                      </h3>
                      {conversation.lastMessage && (
                        <span className="text-xs text-gray-500 flex-shrink-0 ml-2">
                          {formatTime(conversation.lastMessage.timestamp)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <p className={`text-sm ${conversation.unreadCount > 0 ? 'font-semibold text-gray-800' : 'text-gray-600'} truncate`}>
                        {conversation.lastMessage?.content || 'No messages yet'}
                      </p>
                      {conversation.unreadCount > 0 && (
                        <span className="bg-gradient-to-r from-teal-600 to-cyan-600 text-white text-xs font-semibold px-2 py-1 rounded-full flex-shrink-0 ml-2 shadow-md animate-pulse">
                          {conversation.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* New Chat Modal */}
      <NewChatModal
        isOpen={showNewChatModal}
        onClose={() => setShowNewChatModal(false)}
        onSelectChat={onSelectChat}
      />
    </div>
  );
};