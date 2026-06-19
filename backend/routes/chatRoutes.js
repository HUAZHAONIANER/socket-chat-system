const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const authenticateToken = require('../middleware/auth');

// Pass io to controller
const setIO = (io) => {
  chatController.setIO(io);
};

// Chat routes
router.post('/conversations', authenticateToken, chatController.createConversation);
router.get('/conversations', authenticateToken, chatController.getConversations);
router.get('/conversations/:conversationId/messages', authenticateToken, chatController.getMessages);
router.post('/conversations/:conversationId/messages', authenticateToken, chatController.sendMessage);
router.get('/users/search', authenticateToken, chatController.searchUsers);
router.get('/users/:id', authenticateToken, chatController.getUserInfo);

// Friend request routes
router.post('/friend-requests', authenticateToken, chatController.sendFriendRequest);
router.get('/friend-requests', authenticateToken, chatController.getFriendRequests);
router.post('/friend-requests/handle', authenticateToken, chatController.handleFriendRequest);
router.get('/friends', authenticateToken, chatController.getFriends);

// Message delete routes
router.delete('/messages/:messageId', authenticateToken, chatController.deleteMessage);
router.delete('/conversations/:conversationId/messages', authenticateToken, chatController.clearConversationMessages);

// Friend routes
router.delete('/friends/:friendId', authenticateToken, chatController.removeFriend);

module.exports = { router, setIO };