# Testing Guide - Chat Application

## Quick Start for Testing

To test the chat functionality, you need **at least 2 registered users**.

### Method 1: Register Multiple Accounts (Recommended)

1. **Start the backend server:**
   ```bash
   npm run server
   ```

2. **Start the frontend:**
   ```bash
   npm run dev
   ```

3. **Register First User:**
   - Open `http://localhost:3000`
   - Click "Sign up"
   - Register with: `user1@test.com` / `password123`

4. **Register Second User:**
   - Open `http://localhost:3000` in an **incognito/private window** OR another browser
   - Click "Sign up"
   - Register with: `user2@test.com` / `password123`

5. **Start Chatting:**
   - Go back to the first user's window
   - Click the **+** button in the chat list
   - You should see `user2` in the list
   - Click on `user2` to start chatting!

### Method 2: Using Test Endpoint (For Quick Testing)

You can also create test users via API:

```bash
# Create test user 1
curl -X POST http://localhost:5000/api/test/create-user \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser1","email":"test1@example.com","password":"test123"}'

# Create test user 2
curl -X POST http://localhost:5000/api/test/create-user \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser2","email":"test2@example.com","password":"test123"}'
```

Then login with either account and you'll see the other user in the "New Chat" modal.

## Troubleshooting

### "No users available" Message

**Cause:** You're the only registered user in the system.

**Solution:** 
- Register another account (see Method 1 above)
- Or use the test endpoint to create additional users

### Can't See Other Users

1. **Check backend is running:** Make sure `npm run server` is running
2. **Check browser console:** Open DevTools (F12) and check for errors
3. **Check network tab:** Verify the `/api/users` request is successful
4. **Verify users exist:** Check the backend console logs when you call `/api/users`

### Messages Not Appearing

1. **Check WebSocket connection:** Look for "Socket connected" in console
2. **Verify both users are logged in:** Each user needs to be logged in separately
3. **Check backend logs:** The server should log when messages are sent/received

## Testing Scenarios

### Scenario 1: New User Starting First Chat
1. Register as User A
2. Register as User B (in another window)
3. Login as User A
4. Click + button
5. Select User B
6. Send a message
7. ✅ Conversation should be created and message should appear

### Scenario 2: Existing Conversation
1. User A and User B already have a conversation
2. User A clicks + button
3. Selects User B
4. ✅ Should open existing conversation (not create new one)

### Scenario 3: Real-time Messaging
1. User A and User B both logged in
2. User A sends message to User B
3. ✅ User B should receive message instantly via WebSocket
4. ✅ Toast notification should appear for User B

## Notes

- **In-memory storage:** All data is stored in memory and will be lost when server restarts
- **Multiple browsers:** Use different browsers or incognito windows to test multiple users
- **WebSocket:** Real-time features require WebSocket connection (check browser console)


