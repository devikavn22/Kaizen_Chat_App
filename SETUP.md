# Quick Setup Guide

## Step 1: Install Dependencies
```bash
npm install
```

## Step 2: Configure Environment (Optional)
Create a `.env` file if your backend uses different URLs:
```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

## Step 3: Start Development Server
```bash
npm run dev
```

The app will start at `http://localhost:3000`

## Step 4: Test the Application

1. **Register a new account** at `/register`
2. **Login** at `/login`
3. **Start chatting** - The chat interface will be available at `/chat`

## Backend Requirements

Make sure your backend server is running and provides:

### API Endpoints:
- `POST /api/auth/login` - Returns `{ token: string, user: User }`
- `POST /api/auth/register` - Returns `{ token: string, user: User }`
- `GET /api/conversations` - Returns `Conversation[]`
- `GET /api/conversations/:id/messages?page=1&limit=50` - Returns `Message[]`
- `POST /api/messages` - Body: `{ receiverId: string, content: string }` - Returns `Message`

### WebSocket Events:
- **Client emits**: `sendMessage` with `{ receiverId, content, conversationId }`
- **Server emits**: 
  - `newMessage` with `Message` object
  - `messageRead` with `{ conversationId, messageIds }`

### JWT Token:
- Token should be included in `Authorization: Bearer <token>` header
- Token should contain user info: `{ id, username, email, exp }`

## Troubleshooting

- **Socket connection errors**: Check if WebSocket server is running and CORS is configured
- **API errors**: Verify backend URL in `.env` file
- **Token errors**: Check if JWT token format matches expected structure


