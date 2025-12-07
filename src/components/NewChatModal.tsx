import { useState, useEffect } from 'react';
import { useAppSelector, useAppDispatch } from '../hooks/redux';
import { setActiveConversation, addConversation, setConversations, setPendingReceiverId } from '../store/chatSlice';
import { store } from '../store';
import { chatAPI } from '../utils/api';
import { User, Conversation } from '../types';
import { X, Search, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';

interface NewChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectChat?: () => void;
}

export const NewChatModal = ({ isOpen, onClose, onSelectChat }: NewChatModalProps) => {
  const [users, setUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const currentUser = useAppSelector((state) => state.auth.user);
  const conversations = useAppSelector((state) => state.chat.conversations);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (isOpen) {
      loadUsers();
    }
  }, [isOpen]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await chatAPI.getUsers();
      console.log('Loaded users:', data);
      setUsers(data);
      if (data.length === 0) {
        toast.error('No other users found. Register another account to start chatting!', {
          duration: 5000,
        });
      }
    } catch (error: any) {
      console.error('Error loading users:', error);
      toast.error(error.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectUser = async (selectedUser: User) => {
    try {
      // Check if conversation already exists
      const existingConversation = conversations.find(
        (conv) =>
          conv.participants.length === 2 &&
          conv.participants.some((p) => p.id === currentUser?.id) &&
          conv.participants.some((p) => p.id === selectedUser.id)
      );

      if (existingConversation) {
        // Switch to existing conversation
        dispatch(setActiveConversation(existingConversation.id));
        onSelectChat?.();
        onClose();
      } else {
        // Create a new conversation by sending a message
        // First, create a temporary conversation object with proper participant info
        const newConversation: Conversation = {
          id: `temp-${Date.now()}-${selectedUser.id}`, // Include receiver ID in temp ID for easier lookup
          participants: [
            { id: currentUser!.id, username: currentUser!.username, email: currentUser!.email },
            { id: selectedUser.id, username: selectedUser.username, email: selectedUser.email },
          ],
          unreadCount: 0,
          updatedAt: new Date().toISOString(),
        };

        // Make sure conversation is added before setting it as active
        dispatch(addConversation(newConversation));
        // Store receiver ID for easy retrieval
        dispatch(setPendingReceiverId(selectedUser.id));
        
        // Small delay to ensure Redux state is updated
        setTimeout(() => {
          dispatch(setActiveConversation(newConversation.id));
          onSelectChat?.();
          onClose();
        }, 50);
        
        // Reload conversations to get the real one from server (but don't override temp yet)
        setTimeout(() => {
          chatAPI.getConversations().then((data) => {
            // Only update if we don't have a real conversation yet
            const currentActive = store.getState().chat.activeConversation;
            if (currentActive?.startsWith('temp-')) {
              // Find the new conversation
              const realConv = data.find(
                (conv) =>
                  conv.participants.some((p) => p.id === currentUser?.id) &&
                  conv.participants.some((p) => p.id === selectedUser.id)
              );
              if (realConv) {
                dispatch(setConversations(data));
                dispatch(setActiveConversation(realConv.id));
              }
            }
          });
        }, 1000);
      }
    } catch (error: any) {
      toast.error('Failed to start conversation');
    }
  };

  const filteredUsers = users.filter((user) =>
    user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-teal-200 flex items-center justify-between bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-t-2xl shadow-lg">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5" />
            <h2 className="text-xl font-bold">New Chat</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-all duration-200 hover:scale-110 active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center gap-2 bg-gray-100 rounded-lg px-3 py-2">
            <Search className="w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none flex-1"
              autoFocus
            />
          </div>
        </div>

        {/* Users List */}
        <div className="flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-gray-500 px-4">
              <UserPlus className="w-12 h-12 mb-4 opacity-50" />
              {searchQuery ? (
                <>
                  <p className="font-semibold mb-1">No users found</p>
                  <p className="text-sm text-center">Try a different search term</p>
                </>
              ) : (
                <>
                  <p className="font-semibold mb-2">No other users available</p>
                  <p className="text-sm text-center mb-4">
                    To start chatting, you need at least one other registered user.
                  </p>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left w-full">
                    <p className="text-sm font-semibold text-blue-900 mb-2">How to test:</p>
                    <ol className="text-xs text-blue-800 space-y-1 list-decimal list-inside">
                      <li>Open this app in another browser or incognito window</li>
                      <li>Register a new account with a different email</li>
                      <li>Come back here and click the + button again</li>
                      <li>You'll see the new user and can start chatting!</li>
                    </ol>
                  </div>
                </>
              )}
            </div>
          ) : (
            filteredUsers.map((user) => (
              <div
                key={user.id}
                onClick={() => handleSelectUser(user)}
                className="p-3 rounded-lg hover:bg-teal-50 cursor-pointer transition-all duration-200 hover:scale-[1.02] active:scale-95 flex items-center gap-3 border border-transparent hover:border-teal-200"
              >
                <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0 shadow-md">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 truncate">{user.username}</h3>
                  <p className="text-sm text-gray-500 truncate">{user.email}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

