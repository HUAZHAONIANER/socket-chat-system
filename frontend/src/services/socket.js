import { io } from 'socket.io-client';

const getSocketUrl = () => {
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;
    return `${protocol}//${hostname}:5001`;
  }
  return 'http://localhost:5001';
};

const SOCKET_URL = getSocketUrl();

let socket = null;
let isConnecting = false;

export const initSocket = (userId) => {
  if (socket) {
    return socket;
  }
  
  if (isConnecting) {
    return null;
  }
  
  isConnecting = true;
  
  socket = io(SOCKET_URL, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 10000
  });

  socket.on('connect', () => {
    console.log('Socket connected:', socket.id);
    isConnecting = false;
    if (userId) {
      socket.emit('join', userId);
    }
  });

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error);
    isConnecting = false;
  });

  socket.on('disconnect', (reason) => {
    console.log('Socket disconnected:', reason);
    if (reason === 'io server disconnect') {
      socket.connect();
    }
  });

  socket.on('connect_timeout', () => {
    console.error('Socket connection timeout');
    isConnecting = false;
  });

  return socket;
};

export const getSocket = () => {
  if (!socket) {
    throw new Error('Socket not initialized. Call initSocket() first.');
  }
  return socket;
};

export const ensureSocket = () => {
  if (!socket) {
    const userId = localStorage.getItem('userId');
    if (userId) {
      initSocket(userId);
    } else {
      throw new Error('Socket not initialized and no user ID available');
    }
  }
  return socket;
};

const emitSocketEvent = (eventName, data) => {
  try {
    const socket = ensureSocket();
    socket.emit(eventName, data);
    return true;
  } catch (error) {
    console.error(`Error emitting ${eventName}:`, error.message);
    return false;
  }
};

export const sendMessage = (messageData) => {
  if (!messageData || !messageData.content || !messageData.conversationId) {
    console.error('Invalid message data');
    return false;
  }
  return emitSocketEvent('sendMessage', messageData);
};

export const sendTypingStatus = (data) => {
  if (!data || !data.conversationId) {
    console.error('Invalid typing status data');
    return false;
  }
  return emitSocketEvent('typing', data);
};

export const markMessageAsRead = (data) => {
  if (!data || !data.conversationId) {
    console.error('Invalid read message data');
    return false;
  }
  return emitSocketEvent('readMessage', data);
};

export const sendFriendRequestSocket = (data) => {
  if (!data || !data.recipientId || !data.senderId) {
    console.error('Invalid friend request data');
    return false;
  }
  return emitSocketEvent('sendFriendRequest', data);
};

export const friendRequestAcceptedSocket = (data) => {
  if (!data || !data.requestId) {
    console.error('Invalid friend request accept data');
    return false;
  }
  return emitSocketEvent('friendRequestAccepted', data);
};

export const friendRequestRejectedSocket = (data) => {
  if (!data || !data.requestId) {
    console.error('Invalid friend request reject data');
    return false;
  }
  return emitSocketEvent('friendRequestRejected', data);
};

export const challengeGomoku = (data) => {
  if (!data || !data.challengerId || !data.challengedId) {
    console.error('Invalid gomoku challenge data');
    return false;
  }
  return emitSocketEvent('challengeGomoku', data);
};

export const acceptGomoku = (data) => {
  if (!data || !data.challengerId || !data.acceptorId) {
    console.error('Invalid gomoku accept data');
    return false;
  }
  return emitSocketEvent('acceptGomoku', data);
};

export const rejectGomoku = (data) => {
  if (!data || !data.challengerId || !data.rejectorId) {
    console.error('Invalid gomoku reject data');
    return false;
  }
  return emitSocketEvent('rejectGomoku', data);
};

export const gomokuMove = (data) => {
  if (!data || !data.gameId || data.row === undefined || data.col === undefined) {
    console.error('Invalid gomoku move data');
    return false;
  }
  return emitSocketEvent('gomokuMove', data);
};

export const quitGomoku = (data) => {
  if (!data || !data.gameId || !data.playerId) {
    console.error('Invalid gomoku quit data');
    return false;
  }
  return emitSocketEvent('quitGomoku', data);
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    isConnecting = false;
  }
};

export const isSocketConnected = () => {
  return socket && socket.connected;
};
