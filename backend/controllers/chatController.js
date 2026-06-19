const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const FriendRequest = require('../models/FriendRequest');
const memoryStore = require('../store/memoryStore');

let useMemoryStore = false;
let io = null;
let onlineUsers = null;

exports.setIO = (socketIO) => {
  io = socketIO;
};

exports.setOnlineUsers = (users) => {
  onlineUsers = users;
};

try {
  User.findOne({ username: '__test__' }).then(() => {
    useMemoryStore = false;
  }).catch(() => {
    useMemoryStore = true;
  });
} catch (error) {
  useMemoryStore = true;
}

const findUserById = async (userId) => {
  if (useMemoryStore) {
    return await memoryStore.findUserById(userId);
  } else {
    return await User.findById(userId);
  }
};

const findConversationById = async (conversationId) => {
  if (useMemoryStore) {
    return await memoryStore.findConversationById(conversationId);
  } else {
    return await Conversation.findById(conversationId);
  }
};

const updateConversation = async (conversationId, updates) => {
  if (useMemoryStore) {
    return await memoryStore.updateConversation(conversationId, updates);
  } else {
    return await Conversation.findByIdAndUpdate(conversationId, updates, { new: true });
  }
};

// Create new conversation
exports.createConversation = async (req, res) => {
  try {
    const { type, participants, name, avatar } = req.body;
    const userId = req.user.id;
    
    if (type === 'private' && participants.length === 1) {
      // Check if conversation already exists
      let existingConversation;
      if (useMemoryStore) {
        existingConversation = Array.from(memoryStore.conversations.values()).find(
          conv => conv.type === 'private' && conv.participants.includes(userId) && conv.participants.includes(participants[0])
        );
      } else {
        existingConversation = await Conversation.findOne({
          type: 'private',
          participants: { $all: [userId, participants[0]] }
        });
      }
      
      if (existingConversation) {
        // Populate participant details
        if (!useMemoryStore) {
          await existingConversation.populate('participants', 'username avatar status');
        }
        return res.status(200).json({ success: true, conversation: existingConversation });
      }
    }
    
    const conversationData = {
      type,
      participants: [...participants, userId],
      name: name || '',
      avatar: avatar || ''
    };
    
    let conversation;
    if (useMemoryStore) {
      conversation = await memoryStore.createConversation(conversationData);
    } else {
      conversation = await Conversation.create(conversationData);
      await conversation.populate('participants', 'username avatar status');
    }
    
    res.status(201).json({ success: true, conversation });
  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

// Get user's conversations
exports.getConversations = async (req, res) => {
  try {
    const userId = req.user.id;
    
    let conversations;
    if (useMemoryStore) {
      conversations = await memoryStore.getUserConversations(userId);
    } else {
      conversations = await Conversation.find({ participants: userId })
        .populate('participants', 'username avatar status')
        .sort({ updatedAt: -1 });
    }
    
    res.status(200).json({ success: true, conversations });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

// Get messages for a conversation
exports.getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user.id;
    
    // Check if user is part of the conversation
    const conversation = await findConversationById(conversationId);
    
    if (!conversation || !conversation.participants.includes(userId)) {
      return res.status(403).json({ message: 'You are not part of this conversation' });
    }
    
    let messages;
    if (useMemoryStore) {
      messages = await memoryStore.getConversationMessages(conversationId);
    } else {
      messages = await Message.find({ conversationId })
        .populate('sender', 'username avatar')
        .sort({ timestamp: 1 });
    }
    
    res.status(200).json({ success: true, messages });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

// Send message
exports.sendMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { content, recipient } = req.body;
    const userId = req.user.id;
    
    // Check if user is part of the conversation
    const conversation = await findConversationById(conversationId);
    
    if (!conversation || !conversation.participants.includes(userId)) {
      return res.status(403).json({ message: 'You are not part of this conversation' });
    }
    
    // Create message
    let message;
    if (useMemoryStore) {
      message = await memoryStore.createMessage({
        conversationId,
        sender: userId,
        content,
        recipient
      });
    } else {
      message = await Message.create({
        conversationId,
        sender: userId,
        content,
        recipient
      });
      await message.populate('sender', 'username avatar');
    }
    
    // Update conversation last message
    await updateConversation(conversationId, {
      lastMessage: {
        content: message.content,
        sender: message.sender,
        timestamp: message.timestamp
      }
    });
    
    res.status(201).json({ success: true, message });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

// Search users
exports.searchUsers = async (req, res) => {
  try {
    const { query } = req.query;
    const currentUserId = req.user.id;
    
    if (!query || query.length < 2) {
      return res.status(400).json({ message: 'Query must be at least 2 characters' });
    }
    
    let users;
    if (useMemoryStore) {
      users = Array.from(memoryStore.users.values()).filter(
        user => user.username.toLowerCase().includes(query.toLowerCase()) ||
                user.email.toLowerCase().includes(query.toLowerCase())
      );
    } else {
      users = await User.find({
        $and: [
          { _id: { $ne: currentUserId } },
          {
            $or: [
              { username: { $regex: query, $options: 'i' } },
              { email: { $regex: query, $options: 'i' } }
            ]
          }
        ]
      });
    }
    
    // Remove password from users
    users = users.map(user => {
      if (typeof user === 'object' && user._id) {
        return {
          _id: user._id,
          username: user.username,
          email: user.email,
          avatar: user.avatar,
          status: user.status
        };
      }
      return user;
    });
    
    res.status(200).json({ success: true, users });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

// Get user info
exports.getUserInfo = async (req, res) => {
  try {
    const { id } = req.params;
    
    const user = await findUserById(id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.status(200).json({
      success: true,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        status: user.status,
        lastSeen: user.lastSeen
      }
    });
  } catch (error) {
    console.error('Get user info error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.sendFriendRequest = async (req, res) => {
  try {
    const { recipientId } = req.body;
    const userId = req.user.id;
    
    if (userId === recipientId) {
      return res.status(400).json({ message: 'You cannot send a friend request to yourself' });
    }
    
    // Check if recipient exists
    const recipient = await findUserById(recipientId);
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient not found' });
    }
    
    // Get sender info for notification
    const sender = await findUserById(userId);
    
    // Check if friend request already exists
    let existingRequest;
    if (useMemoryStore) {
      existingRequest = Array.from(memoryStore.friendRequests.values()).find(
        req => req.sender === userId && req.recipient === recipientId && req.status === 'pending'
      );
    } else {
      existingRequest = await FriendRequest.findOne({
        sender: userId,
        recipient: recipientId,
        status: 'pending'
      });
    }
    
    if (existingRequest) {
      return res.status(400).json({ message: 'Friend request already sent' });
    }
    
    // Check if already friends
    let isFriend = false;
    if (useMemoryStore) {
      const user = await findUserById(userId);
      isFriend = user.friends.includes(recipientId);
    } else {
      const user = await User.findById(userId).populate('friends');
      isFriend = user.friends.some(friend => friend._id.toString() === recipientId);
    }
    
    if (isFriend) {
      return res.status(400).json({ message: 'You are already friends' });
    }
    
    // Create friend request
    let friendRequest;
    if (useMemoryStore) {
      friendRequest = await memoryStore.createFriendRequest({
        sender: userId,
        recipient: recipientId
      });
    } else {
      friendRequest = await FriendRequest.create({
        sender: userId,
        recipient: recipientId,
        status: 'pending'
      });
    }
    
    // Send socket notification to recipient via Socket.IO
    // This is handled by the socket event handler in index.js
    // The frontend will emit 'sendFriendRequest' socket event after receiving API response
    
    res.status(201).json({ success: true, friendRequest });
  } catch (error) {
    console.error('Send friend request error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.getFriendRequests = async (req, res) => {
  try {
    const userId = req.user.id;
    
    let friendRequests;
    if (useMemoryStore) {
      friendRequests = await memoryStore.findFriendRequestsByRecipient(userId);
    } else {
      friendRequests = await FriendRequest.find({ recipient: userId, status: 'pending' })
        .populate('sender', 'username avatar status')
        .sort({ createdAt: -1 });
    }
    
    // Format friend requests with sender details
    const formattedRequests = await Promise.all(friendRequests.map(async (req) => {
      if (useMemoryStore) {
        const sender = await findUserById(req.sender);
        return {
          ...req,
          sender: sender ? { _id: sender._id, username: sender.username, avatar: sender.avatar, status: sender.status } : null
        };
      }
      return req;
    }));
    
    res.status(200).json({ success: true, friendRequests: formattedRequests });
  } catch (error) {
    console.error('Get friend requests error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.handleFriendRequest = async (req, res) => {
  try {
    const { requestId, action } = req.body; // action: 'accept' or 'reject'
    const userId = req.user.id;
    
    // Find friend request
    let friendRequest;
    if (useMemoryStore) {
      friendRequest = await memoryStore.findFriendRequestById(requestId);
    } else {
      friendRequest = await FriendRequest.findById(requestId);
    }
    
    if (!friendRequest) {
      return res.status(404).json({ message: 'Friend request not found' });
    }
    
    const recipientId = String(friendRequest.recipient);
    if (recipientId !== userId) {
      return res.status(403).json({ message: 'You are not the recipient of this request' });
    }
    
    if (friendRequest.status !== 'pending') {
      return res.status(400).json({ message: 'Friend request already processed' });
    }
    
    // Update friend request status
    const status = action === 'accept' ? 'accepted' : 'rejected';
    if (useMemoryStore) {
      await memoryStore.updateFriendRequest(requestId, { status });
    } else {
      await FriendRequest.findByIdAndUpdate(requestId, { status });
    }
    
    // If accepted, add to friends list
    if (action === 'accept') {
      if (useMemoryStore) {
        await memoryStore.addFriend(userId, friendRequest.sender);
        await memoryStore.addFriend(friendRequest.sender, userId);
      } else {
        // Add to both users' friends list
        await User.findByIdAndUpdate(userId, { $push: { friends: friendRequest.sender } });
        await User.findByIdAndUpdate(friendRequest.sender, { $push: { friends: userId } });
      }
    }
    
    // Send socket notification to sender
    if (io) {
      const recipient = await findUserById(userId);
      const senderSocketId = onlineUsers.get(friendRequest.sender);
      if (senderSocketId) {
        io.to(senderSocketId).emit(action === 'accept' ? 'friendRequestAccepted' : 'friendRequestRejected', {
          senderId: friendRequest.sender,
          recipientId: userId,
          recipientName: recipient?.username || 'User'
        });
      }
    }
    
    res.status(200).json({ success: true, message: `Friend request ${action}ed` });
  } catch (error) {
    console.error('Handle friend request error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.getFriends = async (req, res) => {
  try {
    const userId = req.user.id;
    
    let friends;
    if (useMemoryStore) {
      friends = await memoryStore.getFriends(userId);
    } else {
      const user = await User.findById(userId).populate('friends', 'username avatar status lastSeen');
      friends = user.friends;
    }
    
    res.status(200).json({ success: true, friends });
  } catch (error) {
    console.error('Get friends error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.removeFriend = async (req, res) => {
  try {
    const { friendId } = req.params;
    const userId = req.user.id;
    
    // Check if friend exists
    const friend = await findUserById(friendId);
    if (!friend) {
      return res.status(404).json({ message: 'Friend not found' });
    }
    
    // Remove friend from both users' friends list
    if (useMemoryStore) {
      // In memory store, we'll just remove the friend from both users' friends array
      const user = await memoryStore.findUserById(userId);
      if (user) {
        user.friends = user.friends.filter(id => id !== friendId);
        memoryStore.users.set(userId, user);
      }
      const friendUser = await memoryStore.findUserById(friendId);
      if (friendUser) {
        friendUser.friends = friendUser.friends.filter(id => id !== userId);
        memoryStore.users.set(friendId, friendUser);
      }
    } else {
      // In MongoDB, use $pull to remove from array
      await User.findByIdAndUpdate(userId, { $pull: { friends: friendId } });
      await User.findByIdAndUpdate(friendId, { $pull: { friends: userId } });
    }
    
    res.status(200).json({ success: true, message: 'Friend removed successfully' });
  } catch (error) {
    console.error('Remove friend error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user.id;
    
    // Find message
    let message;
    if (useMemoryStore) {
      message = await memoryStore.findMessageById(messageId);
    } else {
      message = await Message.findById(messageId);
    }
    
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }
    
    // Check if user is the sender
    const senderId = typeof message.sender === 'object' ? message.sender._id : message.sender;
    if (senderId !== userId) {
      return res.status(403).json({ message: 'You can only delete your own messages' });
    }
    
    // Delete message
    if (useMemoryStore) {
      // In memory store, we'll just remove the message
      memoryStore.messages.delete(messageId);
    } else {
      await Message.findByIdAndDelete(messageId);
    }
    
    res.status(200).json({ success: true, message: 'Message deleted successfully' });
  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.clearConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user.id;
    
    // Find conversation
    const conversation = await findConversationById(conversationId);
    
    if (!conversation || !conversation.participants.includes(userId)) {
      return res.status(403).json({ message: 'You are not part of this conversation' });
    }
    
    // Delete all messages in conversation
    if (useMemoryStore) {
      const messageIds = memoryStore.references.get(conversationId) || [];
      for (const messageId of messageIds) {
        memoryStore.messages.delete(messageId);
      }
      memoryStore.references.delete(conversationId);
    } else {
      await Message.deleteMany({ conversationId });
    }
    
    // Update conversation last message
    await updateConversation(conversationId, {
      lastMessage: {
        content: 'Messages cleared',
        sender: null,
        timestamp: new Date()
      }
    });
    
    res.status(200).json({ success: true, message: 'Conversation messages cleared successfully' });
  } catch (error) {
    console.error('Clear conversation messages error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};