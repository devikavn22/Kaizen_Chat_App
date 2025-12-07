# Chat Application - React Frontend

A modern, real-time chat application built with React, TypeScript, Vite, and WebSocket support.

## Features

- ✅ **Authentication**: Login and Registration with JWT token management
- ✅ **Real-time Messaging**: WebSocket integration for instant message delivery
- ✅ **Chat List**: View all conversations with last message preview and timestamps
- ✅ **Chat Window**: Send and receive messages with real-time updates
- ✅ **Lazy Loading**: Pagination for loading older messages
- ✅ **Notifications**: In-app toast notifications for new messages
- ✅ **Responsive Design**: Modern UI with Tailwind CSS, fully responsive
- ✅ **State Management**: Redux Toolkit for efficient state management

## Tech Stack

- **React 18** with TypeScript
- **Vite** - Build tool and dev server
- **React Router** - Client-side routing
- **Redux Toolkit** - State management
- **Socket.IO Client** - WebSocket communication
- **Axios** - HTTP client
- **JWT Decode** - Token management
- **React Hot Toast** - Toast notifications
- **Tailwind CSS** - Styling
- **Lucide React** - Icons
- **date-fns** - Date formatting

## Installation

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the root directory:
```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

3. Start the development server:
```bash
npm run dev
```

The app will be available at `http://localhost:3000`

## Project Structure

```
src/
├── components/          # React components
│   ├── Login.tsx       # Login page
│   ├── Register.tsx    # Registration page
│   ├── ChatList.tsx    # Conversations list
│   ├── ChatWindow.tsx  # Chat interface
│   ├── ChatLayout.tsx  # Main chat layout
│   └── ProtectedRoute.tsx # Route protection
├── store/              # Redux store
│   ├── index.ts        # Store configuration
│   ├── authSlice.ts    # Authentication slice
│   └── chatSlice.ts    # Chat slice
├── hooks/              # Custom hooks
│   └── redux.ts        # Typed Redux hooks
├── utils/              # Utilities
│   ├── api.ts         # API client
│   └── socket.ts      # WebSocket client
├── types/             # TypeScript types
│   └── index.ts
├── App.tsx            # Main app component
└── main.tsx           # Entry point
```

## API Endpoints Expected

The frontend expects the following backend API endpoints:

### Authentication
- `POST /api/auth/login` - Login
- `POST /api/auth/register` - Register

### Conversations
- `GET /api/conversations` - Get all conversations
- `GET /api/conversations/:id/messages?page=1&limit=50` - Get messages

### Messages
- `POST /api/messages` - Send a message

### WebSocket Events
- `newMessage` - Receive new message
- `messageRead` - Message read confirmation
- `sendMessage` - Send message via socket

## Features in Detail

### Authentication
- JWT token stored in localStorage
- Automatic token expiration check
- Protected routes
- Auto-redirect on authentication

### Real-time Updates
- WebSocket connection established on login
- Real-time message delivery
- Conversation list updates automatically
- Toast notifications for new messages

### Chat Features
- Message pagination (lazy loading)
- Unread message count
- Last message preview
- Timestamp formatting
- Search conversations

### UI/UX
- Clean, modern design
- Responsive layout (mobile-friendly)
- Loading states
- Error handling with toast notifications
- Smooth animations and transitions

## Build for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## Environment Variables

- `VITE_API_URL` - Backend API base URL (default: http://localhost:5000/api)
- `VITE_SOCKET_URL` - WebSocket server URL (default: http://localhost:5000)

## Notes

- Make sure your backend server is running and accessible
- The WebSocket connection requires authentication token
- All API requests automatically include the JWT token in headers
- Token expiration is checked automatically

## Demo

1. Start the backend server
2. Run `npm install` and `npm run dev`
3. Register a new account or login
4. Start chatting!

