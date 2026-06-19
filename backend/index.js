const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

// Import models and stores
const memoryStore = require('./store/memoryStore');
const User = require('./models/User');

// Import controllers
const chatController = require('./controllers/chatController');

// Load environment variables
dotenv.config();

// Initialize Express app
const app = express();
const server = http.createServer(app);

// Configure CORS
app.use(cors({
  origin: '*',
  credentials: true
}));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Initialize Socket.IO
const io = socketIO(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Store online users
const onlineUsers = new Map();

// Pass io and onlineUsers to chatController
chatController.setIO(io);
chatController.setOnlineUsers(onlineUsers);

// MongoDB Connection
let useMemoryStore = false;
mongoose.connect(process.env.MONGO_URI).then(() => {
  console.log('MongoDB connected successfully');
  useMemoryStore = false;
}).catch((error) => {
  console.error('MongoDB connection error:', error);
  console.log('Server will continue to run without MongoDB connection');
  useMemoryStore = true;
});

// Update user status
const updateUserStatus = async (userId, status) => {
  try {
    if (useMemoryStore) {
      await memoryStore.updateUser(userId, { status, lastSeen: new Date() });
    } else {
      try {
        await User.findByIdAndUpdate(userId, { status, lastSeen: new Date() });
      } catch (error) {
        console.error('Error updating user status in MongoDB:', error);
        // Fallback to memory store if MongoDB fails
        await memoryStore.updateUser(userId, { status, lastSeen: new Date() });
      }
    }
  } catch (error) {
    console.error('Error updating user status:', error);
  }
};

// Store games state (shared across all connections)
const games = {};

// Socket.IO Event Handling
io.on('connection', (socket) => {
  console.log('New socket connection:', socket.id);

  // Join chat event
  socket.on('join', (userId) => {
    // Store user socket ID
    onlineUsers.set(userId, socket.id);
    socket.join(userId);
    console.log(`User ${userId} joined`);

    // Update user status to online
    updateUserStatus(userId, 'online');

    // Broadcast user online status
    socket.broadcast.emit('userOnline', userId);
  });

  // Send message event
  socket.on('sendMessage', (data) => {
    console.log('Message sent:', data);

    // Emit to recipient if specified
    if (data.recipient) {
      const recipientSocketId = onlineUsers.get(data.recipient);
      if (recipientSocketId) {
        io.to(recipientSocketId).emit('newMessage', data);
      }
    }
  });

  // Typing status event
  socket.on('typing', (data) => {
    console.log('Typing:', data);

    // Send to recipient
    if (data.recipient) {
      const recipientSocketId = onlineUsers.get(data.recipient);
      if (recipientSocketId) {
        io.to(recipientSocketId).emit('typingStatus', data);
      }
    }
  });

  // Read message event
  socket.on('readMessage', (data) => {
    if (data.conversationId && data.sender) {
      const senderSocketId = onlineUsers.get(data.sender);
      if (senderSocketId) {
        io.to(senderSocketId).emit('messageRead', data);
      }
    }
  });

  // Friend request events
  socket.on('sendFriendRequest', (data) => {
    console.log('Friend request sent:', data);

    // Send notification to recipient
    if (data.recipientId) {
      const recipientSocketId = onlineUsers.get(data.recipientId);
      if (recipientSocketId) {
        io.to(recipientSocketId).emit('friendRequestReceived', {
          recipientId: data.recipientId,
          senderId: data.senderId,
          senderName: data.senderName,
          requestId: data.requestId
        });
      }
    }
  });

  socket.on('friendRequestAccepted', (data) => {
    console.log('Friend request accepted:', data);

    // Send notification to sender
    if (data.senderId) {
      const senderSocketId = onlineUsers.get(data.senderId);
      if (senderSocketId) {
        io.to(senderSocketId).emit('friendRequestAccepted', data);
      }
    }
  });

  socket.on('friendRequestRejected', (data) => {
    console.log('Friend request rejected:', data);

    // Send notification to sender
    if (data.senderId) {
      const senderSocketId = onlineUsers.get(data.senderId);
      if (senderSocketId) {
        io.to(senderSocketId).emit('friendRequestRejected', data);
      }
    }
  });

  // Gomoku game events
  socket.on('challengeGomoku', (data) => {
    console.log('Gomoku challenge from', data.challengerId, 'to', data.challengedId);

    const recipientSocketId = onlineUsers.get(data.challengedId);
    if (recipientSocketId) {
      io.to(recipientSocketId).emit('gomokuChallenge', {
        challengerId: data.challengerId,
        challengerName: data.challengerName
      });
    }
  });

  socket.on('acceptGomoku', (data) => {
    console.log('Gomoku challenge accepted by', data.acceptorId, 'from', data.challengerId);

    const gameId = `game_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const board = Array(15).fill(null).map(() => Array(15).fill(null));

    // Notify both players
    const challengerSocketId = onlineUsers.get(data.challengerId);
    const acceptorSocketId = onlineUsers.get(data.acceptorId);

    if (challengerSocketId) {
      io.to(challengerSocketId).emit('gomokuGameStarted', {
        gameId,
        playerId: data.challengerId,
        opponentId: data.acceptorId,
        board,
        isYourTurn: true,
        playerSymbol: 'black'
      });
    }

    if (acceptorSocketId) {
      io.to(acceptorSocketId).emit('gomokuGameStarted', {
        gameId,
        playerId: data.acceptorId,
        opponentId: data.challengerId,
        board,
        isYourTurn: false,
        playerSymbol: 'white'
      });
    }
  });

  socket.on('rejectGomoku', (data) => {
    console.log('Gomoku challenge rejected by', data.rejectorId, 'from', data.challengerId);

    const challengerSocketId = onlineUsers.get(data.challengerId);
    if (challengerSocketId) {
      io.to(challengerSocketId).emit('gomokuChallengeRejected', {
        rejectorId: data.rejectorId
      });
    }
  });

  socket.on('gomokuMove', (data) => {
    const { gameId, playerId, row, col, challengerId, acceptorId } = data;

    if (!games[gameId]) {
      games[gameId] = {
        board: Array(15).fill(null).map(() => Array(15).fill(null)),
        currentPlayer: challengerId,
        challengerId,
        acceptorId
      };
    }

    const game = games[gameId];
    const symbol = playerId === challengerId ? 'black' : 'white';

    if (game.board[row][col] !== null) return;
    if (game.currentPlayer !== playerId) return;

    game.board[row][col] = symbol;

    const checkWin = (board, row, col, symbol) => {
      const directions = [
        [0, 1],   // horizontal
        [1, 0],   // vertical
        [1, 1],   // diagonal
        [1, -1]   // anti-diagonal
      ];

      for (const [dx, dy] of directions) {
        let count = 1;
        
        for (let i = 1; i < 5; i++) {
          const newRow = row + dx * i;
          const newCol = col + dy * i;
          if (newRow >= 0 && newRow < 15 && newCol >= 0 && newCol < 15 && board[newRow][newCol] === symbol) {
            count++;
          } else {
            break;
          }
        }
        
        for (let i = 1; i < 5; i++) {
          const newRow = row - dx * i;
          const newCol = col - dy * i;
          if (newRow >= 0 && newRow < 15 && newCol >= 0 && newCol < 15 && board[newRow][newCol] === symbol) {
            count++;
          } else {
            break;
          }
        }
        
        if (count >= 5) return true;
      }
      return false;
    };

    const isWin = checkWin(game.board, row, col, symbol);
    const isDraw = game.board.every(row => row.every(cell => cell !== null));

    if (isWin) {
      const challengerSocketId = onlineUsers.get(challengerId);
      const acceptorSocketId = onlineUsers.get(acceptorId);

      if (challengerSocketId) {
        io.to(challengerSocketId).emit('gomokuGameEnded', {
          gameId,
          winner: playerId,
          board: game.board,
          isDraw: false,
          isQuit: false
        });
      }

      if (acceptorSocketId) {
        io.to(acceptorSocketId).emit('gomokuGameEnded', {
          gameId,
          winner: playerId,
          board: game.board,
          isDraw: false,
          isQuit: false
        });
      }

      delete games[gameId];
      return;
    }

    if (isDraw) {
      const challengerSocketId = onlineUsers.get(challengerId);
      const acceptorSocketId = onlineUsers.get(acceptorId);

      if (challengerSocketId) {
        io.to(challengerSocketId).emit('gomokuGameEnded', {
          gameId,
          winner: null,
          board: game.board,
          isDraw: true,
          isQuit: false
        });
      }

      if (acceptorSocketId) {
        io.to(acceptorSocketId).emit('gomokuGameEnded', {
          gameId,
          winner: null,
          board: game.board,
          isDraw: true,
          isQuit: false
        });
      }

      delete games[gameId];
      return;
    }

    game.currentPlayer = playerId === challengerId ? acceptorId : challengerId;

    const responseData = {
      gameId,
      playerId,
      row,
      col,
      board: game.board,
      isYourTurn: false
    };

    const opponentId = playerId === challengerId ? acceptorId : challengerId;
    const opponentSocketId = onlineUsers.get(opponentId);
    
    if (opponentSocketId) {
      io.to(opponentSocketId).emit('gomokuMoveMade', {
        ...responseData,
        isYourTurn: true
      });
    }

    const senderSocketId = onlineUsers.get(playerId);
    if (senderSocketId) {
      io.to(senderSocketId).emit('gomokuMoveMade', responseData);
    }
  });

  socket.on('quitGomoku', (data) => {
    const { gameId, playerId, challengerId, acceptorId } = data;
    const opponentId = playerId === challengerId ? acceptorId : challengerId;

    if (opponentId) {
      const opponentSocketId = onlineUsers.get(opponentId);
      if (opponentSocketId) {
        io.to(opponentSocketId).emit('gomokuGameEnded', {
          gameId,
          winner: opponentId,
          board: games[gameId]?.board || Array(15).fill(null).map(() => Array(15).fill(null)),
          isQuit: true,
          isDraw: false
        });
      }
    }

    if (games[gameId]) {
      delete games[gameId];
    }
  });

  // Disconnect event
  socket.on('disconnect', () => {
    console.log('Socket disconnected:', socket.id);

    // Find and remove user from online users
    for (const [userId, socketId] of onlineUsers.entries()) {
      if (socketId === socket.id) {
        onlineUsers.delete(userId);
        // Update user status to offline
        updateUserStatus(userId, 'offline');
        // Broadcast user offline status
        socket.broadcast.emit('userOffline', userId);
        break;
      }
    }
  });
});

// Routes
const authRoutes = require('./routes/authRoutes');
const { router: chatRoutes } = require('./routes/chatRoutes');
app.use('/api/auth', authRoutes);
app.use('/api', chatRoutes);

app.get('/', (req, res) => {
  res.send('Server is running');
});

// Start server
const PORT = process.env.PORT || 5001;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = { app, io };