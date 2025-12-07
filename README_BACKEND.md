# Backend Server Setup

## Overview

The backend server (`server.js`) is a Node.js/Express server with Socket.IO for real-time messaging.

## Features

- ✅ User registration and login with JWT authentication
- ✅ Password hashing with bcrypt
- ✅ RESTful API endpoints for conversations and messages
- ✅ WebSocket support for real-time messaging
- ✅ In-memory storage (replace with database in production)

## Installation

1. Install backend dependencies:
```bash
npm install
```

## Running the Server

### Option 1: Direct Node.js
```bash
npm run server
```

### Option 2: With Nodemon (auto-restart on changes)
```bash
npm run dev:server
```

The server will start on `http://localhost:5000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
  - Body: `{ username, email, password }`
  - Returns: `{ token, user }`

- `POST /api/auth/login` - Login user
  - Body: `{ email, password }`
  - Returns: `{ token, user }`

### Conversations
- `GET /api/conversations` - Get all conversations (requires auth)
  - Headers: `Authorization: Bearer <token>`
  - Returns: Array of conversations with last message and unread count

- `GET /api/conversations/:id/messages` - Get messages (requires auth)
  - Query params: `?page=1&limit=50`
  - Returns: Array of messages

### Messages
- `POST /api/messages` - Send a message (requires auth)
  - Body: `{ receiverId, content }`
  - Returns: Created message object

## WebSocket Events

### Client → Server
- `sendMessage` - Send a message via socket
  - Data: `{ receiverId, content, conversationId }`

### Server → Client
- `newMessage` - Receive a new message
  - Data: Message object

## Data Storage

Currently uses in-memory storage (arrays). For production, replace with:
- MongoDB with Mongoose
- PostgreSQL with Sequelize/Prisma
- MySQL with Sequelize

## Environment Variables

Create a `.env` file (optional):
```env
PORT=5000
JWT_SECRET=your-super-secret-key-change-this-in-production
```

## Security Notes

⚠️ **Important for Production:**
1. Change `JWT_SECRET` to a strong, random secret
2. Use environment variables for sensitive data
3. Replace in-memory storage with a proper database
4. Add rate limiting
5. Add input validation and sanitization
6. Use HTTPS in production
7. Add proper error handling and logging

## Testing

You can test the API using:
- Postman
- curl
- The frontend application

Example registration:
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","email":"test@example.com","password":"password123"}'
```


