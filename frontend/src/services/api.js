import axios from 'axios';

const getHostAddress = () => {
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;
    return `${protocol}//${hostname}:5001/api`;
  }
  return 'http://localhost:5001/api';
};

const API_URL = getHostAddress();

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 10000
});

export const authAPI = {
  register: async (userData) => {
    return api.post('/auth/register', userData);
  },
  login: async (userData) => {
    return api.post('/auth/login', userData);
  },
  verify: () => {
    const token = localStorage.getItem('token');
    return api.get('/auth/verify', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  logout: () => {
    const token = localStorage.getItem('token');
    return api.post('/auth/logout', {}, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  }
};

export const chatAPI = {
  createConversation: (data) => {
    const token = localStorage.getItem('token');
    return api.post('/conversations', data, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  getConversations: () => {
    const token = localStorage.getItem('token');
    return api.get('/conversations', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  getMessages: (conversationId, params) => {
    const token = localStorage.getItem('token');
    return api.get(`/conversations/${conversationId}/messages`, {
      headers: {
        Authorization: `Bearer ${token}`
      },
      params
    });
  },
  sendMessage: (conversationId, messageData) => {
    const token = localStorage.getItem('token');
    return api.post(`/conversations/${conversationId}/messages`, messageData, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  searchUsers: (query) => {
    const token = localStorage.getItem('token');
    return api.get(`/users/search?query=${encodeURIComponent(query)}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  getUserInfo: (userId) => {
    const token = localStorage.getItem('token');
    return api.get(`/users/${userId}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  sendFriendRequest: (recipientId) => {
    const token = localStorage.getItem('token');
    return api.post('/friend-requests', { recipientId }, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  getFriendRequests: () => {
    const token = localStorage.getItem('token');
    return api.get('/friend-requests', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  handleFriendRequest: (requestId, action) => {
    const token = localStorage.getItem('token');
    return api.post('/friend-requests/handle', { requestId, action }, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  getFriends: () => {
    const token = localStorage.getItem('token');
    return api.get('/friends', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  removeFriend: (friendId) => {
    const token = localStorage.getItem('token');
    return api.delete(`/friends/${friendId}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  deleteMessage: (messageId) => {
    const token = localStorage.getItem('token');
    return api.delete(`/messages/${messageId}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  },
  clearConversationMessages: (conversationId) => {
    const token = localStorage.getItem('token');
    return api.delete(`/conversations/${conversationId}/messages`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  }
};

export default api;
