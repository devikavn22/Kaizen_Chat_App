import { useState } from 'react';
import { ChatList } from './ChatList';
import { ChatWindow } from './ChatWindow';
import { useAppSelector, useAppDispatch } from '../hooks/redux';
import { setActiveConversation } from '../store/chatSlice';
import { ArrowLeft } from 'lucide-react';

export const ChatLayout = () => {
  const activeConversation = useAppSelector((state) => state.chat.activeConversation);
  const dispatch = useAppDispatch();
  const [showChat, setShowChat] = useState(false);

  const handleBackToList = () => {
    setShowChat(false);
    dispatch(setActiveConversation(null));
  };

  return (
    <div className="flex h-screen bg-gradient-to-br from-teal-50 via-cyan-50 to-teal-50">
      {/* Chat List - Hidden on mobile when chat is open */}
      <div
        className={`${
          showChat && activeConversation ? 'hidden' : 'flex'
        } md:flex w-full md:w-1/3 lg:w-1/4 border-r border-teal-200 shadow-lg`}
      >
        <ChatList onSelectChat={() => setShowChat(true)} />
      </div>
      
      {/* Chat Window - Full screen on mobile when active */}
      <div
        className={`${
          showChat && activeConversation ? 'flex' : 'hidden'
        } md:flex flex-1 flex-col transition-all duration-300`}
      >
        {/* Mobile back button */}
        {activeConversation && (
          <button
            onClick={handleBackToList}
            className="md:hidden p-3 bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-lg hover:from-teal-700 hover:to-cyan-700 transition-all duration-200"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <ChatWindow />
      </div>
    </div>
  );
};

