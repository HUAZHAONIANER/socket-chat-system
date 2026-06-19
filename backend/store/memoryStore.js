class MemoryStore {
  constructor() {
    this.users = new Map();
    this.conversations = new Map();
    this.messages = new Map();
    this.friendRequests = new Map();
    this.references = new Map();
  }

  // User methods
  async createUser(userData) {
    const id = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const user = {
      _id: id,
      ...userData,
      status: 'offline',
      friends: [],
      lastSeen: new Date(),
      createdAt: new Date()
    };
    this.users.set(id, user);
    return user;
  }

  async findUserByUsername(username) {
    for (const user of this.users.values()) {
      if (user.username === username) return user;
    }
    return null;
  }

  async findUserByEmail(email) {
    for (const user of this.users.values()) {
      if (user.email === email) return user;
    }
    return null;
  }

  async findUserById(id) {
    return this.users.get(id) || null;
  }

  async updateUser(id, updates) {
    const user = this.users.get(id);
    if (!user) return null;
    const updatedUser = { ...user, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  // Conversation methods
  async createConversation(conversationData) {
    const id = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const conversation = {
      _id: id,
      ...conversationData,
      lastMessage: {
        content: '',
        sender: null,
        timestamp: new Date()
      },
      createdAt: new Date()
    };
    this.conversations.set(id, conversation);
    return conversation;
  }

  async findConversationsByUserId(userId) {
    const result = [];
    for (const conv of this.conversations.values()) {
      if (conv.participants.includes(userId)) {
        result.push(conv);
      }
    }
    return result.sort((a, b) => 
      new Date(b.lastMessage.timestamp) - new Date(a.lastMessage.timestamp)
    );
  }

  async findConversationById(id) {
    return this.conversations.get(id) || null;
  }

  async findPrivateConversation(userId1, userId2) {
    for (const conv of this.conversations.values()) {
      if (conv.type === 'private') {
        const participants = conv.participants;
        if (participants.includes(userId1) && participants.includes(userId2)) {
          return conv;
        }
      }
    }
    return null;
  }

  async updateConversation(id, updates) {
    const conversation = this.conversations.get(id);
    if (!conversation) return null;
    const updatedConversation = { ...conversation, ...updates };
    this.conversations.set(id, updatedConversation);
    return updatedConversation;
  }

  // Message methods
  async createMessage(messageData) {
    const id = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const message = {
      _id: id,
      ...messageData,
      status: 'sent',
      timestamp: new Date(),
      readBy: []
    };
    this.messages.set(id, message);
    
    // Store reference by conversation
    if (!this.references.has(messageData.conversationId)) {
      this.references.set(messageData.conversationId, []);
    }
    this.references.get(messageData.conversationId).push(id);
    
    return message;
  }

  async findMessagesByConversationId(conversationId, limit = 50, offset = 0) {
    const messageIds = this.references.get(conversationId) || [];
    const messages = [];
    
    for (const id of messageIds) {
      const msg = this.messages.get(id);
      if (msg) messages.push(msg);
    }
    
    return messages
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
      .slice(offset, offset + limit);
  }

  async findMessageById(id) {
    return this.messages.get(id) || null;
  }

  async updateMessage(id, updates) {
    const message = this.messages.get(id);
    if (!message) return null;
    const updatedMessage = { ...message, ...updates };
    this.messages.set(id, updatedMessage);
    return updatedMessage;
  }

  // Friend request methods
  async createFriendRequest(requestData) {
    const id = `fr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const request = {
      _id: id,
      ...requestData,
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.friendRequests.set(id, request);
    return request;
  }

  async findFriendRequestsByRecipient(recipientId) {
    const requests = [];
    for (const req of this.friendRequests.values()) {
      if (req.recipient === recipientId && req.status === 'pending') {
        requests.push(req);
      }
    }
    return requests.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async findFriendRequestById(id) {
    return this.friendRequests.get(id) || null;
  }

  async updateFriendRequest(id, updates) {
    const request = this.friendRequests.get(id);
    if (!request) return null;
    const updatedRequest = { ...request, ...updates, updatedAt: new Date() };
    this.friendRequests.set(id, updatedRequest);
    return updatedRequest;
  }

  async addFriend(userId, friendId) {
    const user = this.users.get(userId);
    if (!user) return null;
    if (!user.friends.includes(friendId)) {
      user.friends.push(friendId);
      this.users.set(userId, user);
    }
    return user;
  }

  async getFriends(userId) {
    const user = this.users.get(userId);
    if (!user) return [];
    const friends = [];
    for (const friendId of user.friends) {
      const friend = this.users.get(friendId);
      if (friend) {
        friends.push(friend);
      }
    }
    return friends;
  }

  // Utility methods
  generateId(prefix = '') {
    return `${prefix}${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  clear() {
    this.users.clear();
    this.conversations.clear();
    this.messages.clear();
    this.friendRequests.clear();
    this.references.clear();
  }
}

module.exports = new MemoryStore();