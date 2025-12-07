



import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Middleware
app.use(cors({ origin: 'http://localhost:3000', credentials: true }));
app.use(express.json());

// JWT Secret (in production, use environment variable)
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// In-memory storage (replace with database in production)
const users = [];
const conversations = [];
const messages = [];

// Helper function to generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      email: user.email,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = decoded;
    next();
  });
};

// Get current user from token
const getCurrentUser = (req) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
};

// ==================== AUTHENTICATION ROUTES ====================

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // Validation
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    // Check if user already exists
    const existingUser = users.find((u) => u.email === email || u.username === username);
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email or username' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = {
      id: uuidv4(),
      username,
      email,
      password: hashedPassword,
      createdAt: new Date().toISOString(),
    };

    users.push(user);

    // Generate token
    const token = generateToken(user);

    res.status(201).json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // Find user
    const user = users.find((u) => u.email === email);
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Generate token
    const token = generateToken(user);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// ==================== USER ROUTES ====================

// Get all users (for starting new chats)
app.get('/api/users', authenticateToken, (req, res) => {
  try {
    const userId = req.user.id;
    
    // Return all users except the current user
    const allUsers = users
      .filter((u) => u.id !== userId)
      .map((u) => ({
        id: u.id,
        username: u.username,
        email: u.email,
      }));
    
    console.log(`Returning ${allUsers.length} users for user ${userId} (total users: ${users.length})`);
    res.json(allUsers);
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Error fetching users' });
  }
});

// ==================== CONVERSATION ROUTES ====================

// Get all conversations for current user
app.get('/api/conversations', authenticateToken, (req, res) => {
  try {
    const userId = req.user.id;

    // Get conversations where user is a participant
    const userConversations = conversations
      .filter((conv) => conv.participants.some((p) => p.id === userId))
      .map((conv) => {
        // Get last message
        const convMessages = messages.filter((m) => m.conversationId === conv.id);
        const lastMessage = convMessages.length > 0 
          ? convMessages.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0]
          : null;

        // Count unread messages
        const unreadCount = convMessages.filter(
          (m) => m.receiverId === userId && !m.read
        ).length;

        return {
          ...conv,
          lastMessage,
          unreadCount,
          updatedAt: lastMessage ? lastMessage.timestamp : conv.createdAt,
        };
      })
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    res.json(userConversations);
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ message: 'Error fetching conversations' });
  }
});

// Get messages for a conversation
app.get('/api/conversations/:conversationId/messages', authenticateToken, (req, res) => {
  try {
    const { conversationId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const userId = req.user.id;

    // Verify user is part of conversation
    const conversation = conversations.find((c) => c.id === conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    if (!conversation.participants.some((p) => p.id === userId)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get messages
    const convMessages = messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // Mark messages as read when user opens conversation
    const unreadMessages = convMessages.filter(
      (m) => m.receiverId === userId && !m.read
    );
    
    if (unreadMessages.length > 0) {
      unreadMessages.forEach((msg) => {
        msg.read = true;
      });
      
      // Emit read receipt via socket only to users in conversation
      const messageIds = unreadMessages.map((m) => m.id);
      const otherParticipant = conversation.participants.find((p) => p.id !== userId);
      // Removed io.to(userId) emit here as user already knows they read the message
      if (otherParticipant) {
        io.to(otherParticipant.id).emit('messageRead', {
          conversationId,
          messageIds,
        });
      }
    }

    // Pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;
    const paginatedMessages = convMessages.slice(startIndex, endIndex);

    res.json(paginatedMessages.reverse()); // Return oldest first
  } catch (error) {
    console.error('Get messages error:', error);
    // res.status(500).json({ message: 'Error fetching messages' });
  }
});

// Mark messages as read
app.post('/api/conversations/:conversationId/read', authenticateToken, (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user.id;

    // Verify user is part of conversation
    const conversation = conversations.find((c) => c.id === conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    if (!conversation.participants.some((p) => p.id === userId)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Mark all unread messages as read
    const unreadMessages = messages.filter(
      (m) => m.conversationId === conversationId && m.receiverId === userId && !m.read
    );

    const messageIds = unreadMessages.map((msg) => {
      msg.read = true;
      return msg.id;
    });

    // Emit read receipt via socket only to other user in conversation
    if (messageIds.length > 0) {
      const otherParticipant = conversation.participants.find((p) => p.id !== userId);
      if (otherParticipant) {
        io.to(otherParticipant.id).emit('messageRead', {
          conversationId,
          messageIds,
        });
      }
    }

    res.json({ success: true, readCount: messageIds.length });
  } catch (error) {
    console.error('Mark messages as read error:', error);
    res.status(500).json({ message: 'Error marking messages as read' });
  }
});

// ==================== MESSAGE ROUTES ====================

// Send a message (REST fallback/alternative)
app.post('/api/messages', authenticateToken, (req, res) => {
  try {
    const { receiverId, content } = req.body;
    const senderId = req.user.id;

    if (!receiverId || !content) {
      return res.status(400).json({ message: 'Receiver ID and content are required' });
    }

    // Check if receiver exists
    const receiver = users.find((u) => u.id === receiverId);
    if (!receiver) {
      return res.status(404).json({ message: 'Receiver not found' });
    }

    // Find or create conversation
    let conversation = conversations.find(
      (conv) =>
        conv.participants.length === 2 &&
        conv.participants.some((p) => p.id === senderId) &&
        conv.participants.some((p) => p.id === receiverId)
    );

    if (!conversation) {
      const sender = users.find((u) => u.id === senderId);
      conversation = {
        id: uuidv4(),
        participants: [
          { id: sender.id, username: sender.username, email: sender.email },
          { id: receiver.id, username: receiver.username, email: receiver.email },
        ],
        createdAt: new Date().toISOString(),
      };
      conversations.push(conversation);
    }

    // Create message
    const message = {
      id: uuidv4(),
      conversationId: conversation.id,
      senderId,
      receiverId,
      content: content.trim(),
      timestamp: new Date().toISOString(),
      read: false,
    };

    messages.push(message);

    // Emit to WebSocket clients (only to sender and receiver)
    io.to(senderId).emit('newMessage', message);
    io.to(receiverId).emit('newMessage', message);

    res.status(201).json(message);
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ message: 'Error sending message' });
  }
});

// ==================== WEBSOCKET CONNECTION ====================

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error('Authentication error'));
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return next(new Error('Authentication error'));
    }
    socket.userId = decoded.id;
    next();
  });
});

io.on('connection', (socket) => {
  console.log('User connected:', socket.userId);
  
  // Join the user to their own room for direct messaging
  socket.join(socket.userId);

  socket.on('sendMessage', (data) => {
    const { receiverId, content, conversationId } = data;
    const senderId = socket.userId;

    if (!receiverId || !content) return;

    // Find or create conversation
    let conversation = conversations.find((c) => c.id === conversationId);
    if (!conversation) {
      const sender = users.find((u) => u.id === senderId);
      const receiver = users.find((u) => u.id === receiverId);
      if (sender && receiver) {
        // Use conversationId from data if provided, otherwise generate new
        conversation = {
          id: conversationId || uuidv4(), 
          participants: [
            { id: sender.id, username: sender.username, email: sender.email },
            { id: receiver.id, username: receiver.username, email: receiver.email },
          ],
          createdAt: new Date().toISOString(),
        };
        // Only push new conversation if one was created
        if (!conversations.find((c) => c.id === conversation.id)) {
            conversations.push(conversation);
        }
      } else {
        console.error('Sender or receiver not found for socket message.');
        return;
      }
    }

    // Create message
    const message = {
      id: uuidv4(),
      conversationId: conversation.id,
      senderId,
      receiverId,
      content: content.trim(),
      timestamp: new Date().toISOString(),
      read: false,
    };

    // Check if message already exists to prevent duplicates
    const existingMessage = messages.find((m) => 
      m.conversationId === conversation.id && 
      m.senderId === senderId && 
      m.content === content.trim() &&
      // Check if sent within the last 2 seconds to prevent duplicates
      Math.abs(new Date(m.timestamp).getTime() - new Date().getTime()) < 2000 
    );
    
    if (existingMessage) {
      // FIX: Emit only to sender and receiver's rooms, NOT globally (io.emit)
      io.to(senderId).emit('newMessage', existingMessage);
      io.to(receiverId).emit('newMessage', existingMessage);
      return;
    }
    
    messages.push(message);

    // Emit only to sender and receiver's rooms
    io.to(senderId).emit('newMessage', message);
    io.to(receiverId).emit('newMessage', message);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.userId);
  });
});

// ==================== SERVER START ====================

// ==================== TEST/DEMO ROUTES (Remove in production) ====================

// Create a test user (for demo purposes only)
app.post('/api/test/create-user', (req, res) => {
  try {
    const { username, email, password } = req.body;
    
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Username, email, and password are required' });
    }

    // Check if user already exists
    const existingUser = users.find((u) => u.email === email || u.username === username);
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Create user (password will be hashed in real registration)
    const user = {
      id: uuidv4(),
      username,
      email,
      password: password, // In production, hash this
      createdAt: new Date().toISOString(),
    };

    users.push(user);
    console.log(`Test user created: ${username} (${email})`);

    res.status(201).json({
      message: 'Test user created successfully',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Create test user error:', error);
    res.status(500).json({ message: 'Error creating test user' });
  }
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(` Server running on http://localhost:${PORT}`);
  console.log(` WebSocket server ready`);
  console.log(`\nAvailable endpoints:`);
  console.log(` 	POST /api/auth/register`);
  console.log(` 	POST /api/auth/login`);
  console.log(` 	GET 	/api/users`);
  console.log(` 	GET 	/api/conversations`);
  console.log(` 	GET 	/api/conversations/:id/messages`);
  console.log(` 	POST /api/messages`);
  console.log(` 	POST /api/test/create-user (demo only)`);
  console.log(`\n Tip: Register at least 2 users to test chatting!`);
});