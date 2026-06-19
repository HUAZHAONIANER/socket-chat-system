import React, { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { AuthContext } from '../context/AuthContext.jsx';
import { chatAPI } from '../services/api';
import { 
  getSocket, 
  sendMessage, 
  sendTypingStatus, 
  sendFriendRequestSocket, 
  challengeGomoku, 
  acceptGomoku, 
  rejectGomoku 
} from '../services/socket';
import GomokuGame from '../components/GomokuGame';

const ChatPage = () => {
  const { user, logout } = useContext(AuthContext);
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [typingUsers, setTypingUsers] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [friendRequests, setFriendRequests] = useState([]);
  const [showFriendRequests, setShowFriendRequests] = useState(false);
  const [friends, setFriends] = useState([]);
  const [showFriends, setShowFriends] = useState(false);
  
  const [currentGame, setCurrentGame] = useState(null);
  const [gomokuChallenges, setGomokuChallenges] = useState([]);
  
  const messagesEndRef = useRef(null);

  const handleSearch = async (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    
    if (query.length > 1) {
      try {
        const response = await chatAPI.searchUsers(query);
        setSearchResults(response.data.users);
        setShowSearchResults(true);
      } catch (error) {
        console.error('Error searching users:', error);
      }
    } else {
      setShowSearchResults(false);
    }
  };

  const handleCreateConversation = async (userId) => {
    try {
      const response = await chatAPI.createConversation({
        type: 'private',
        participants: [userId],
        name: '',
        avatar: ''
      });
      
      const newConversation = response.data.conversation;
      
      setConversations(prev => {
        const exists = prev.find(conv => conv._id === newConversation._id);
        if (exists) {
          return prev.map(conv => 
            conv._id === newConversation._id ? newConversation : conv
          );
        }
        return [newConversation, ...prev];
      });
      
      setSelectedConversation(newConversation);
      setSearchQuery('');
      setShowSearchResults(false);
    } catch (error) {
      console.error('Error creating conversation:', error);
    }
  };

  const handleSendFriendRequest = async (userId) => {
    try {
      const response = await chatAPI.sendFriendRequest(userId);
      const requestId = response.data.friendRequest._id;
      const recipient = searchResults.find(r => r._id === userId);
      
      sendFriendRequestSocket({ 
        recipientId: userId,
        recipientName: recipient?.username || 'User',
        senderId: user.id,
        senderName: user.username,
        requestId: requestId
      });
      
      setSearchQuery('');
      setShowSearchResults(false);
    } catch (error) {
      console.error('Error sending friend request:', error);
    }
  };

  const handleAcceptFriendRequest = async (requestId) => {
    try {
      await chatAPI.handleFriendRequest(requestId, 'accept');
      const [requestsResponse, friendsResponse] = await Promise.all([
        chatAPI.getFriendRequests(),
        chatAPI.getFriends()
      ]);
      setFriendRequests(requestsResponse.data.friendRequests);
      setFriends(friendsResponse.data.friends);
    } catch (error) {
      console.error('Error accepting friend request:', error);
    }
  };

  const handleRejectFriendRequest = async (requestId) => {
    try {
      await chatAPI.handleFriendRequest(requestId, 'reject');
      const response = await chatAPI.getFriendRequests();
      setFriendRequests(response.data.friendRequests);
    } catch (error) {
      console.error('Error rejecting friend request:', error);
    }
  };

  const handleRemoveFriend = async (friendId) => {
    if (window.confirm('确定要删除这位好友吗？')) {
      try {
        await chatAPI.removeFriend(friendId);
        setFriends(prev => prev.filter(friend => friend._id !== friendId));
      } catch (error) {
        console.error('Error removing friend:', error);
      }
    }
  };

  useEffect(() => {
    const loadConversations = async () => {
      try {
        const response = await chatAPI.getConversations();
        setConversations(response.data.conversations);
      } catch (error) {
        console.error('Error loading conversations:', error);
      }
    };

    if (user) {
      loadConversations();
    }
  }, [user]);

  useEffect(() => {
    const loadFriendRequests = async () => {
      try {
        const response = await chatAPI.getFriendRequests();
        setFriendRequests(response.data.friendRequests);
      } catch (error) {
        console.error('Error loading friend requests:', error);
      }
    };

    if (user) {
      loadFriendRequests();
    }
  }, [user]);

  useEffect(() => {
    const loadFriends = async () => {
      try {
        const response = await chatAPI.getFriends();
        setFriends(response.data.friends);
      } catch (error) {
        console.error('Error loading friends:', error);
      }
    };

    if (user) {
      loadFriends();
    }
  }, [user]);

  useEffect(() => {
    const loadMessages = async () => {
      if (selectedConversation) {
        try {
          const response = await chatAPI.getMessages(selectedConversation._id);
          setMessages(response.data.messages);
        } catch (error) {
          console.error('Error loading messages:', error);
        }
      }
    };

    loadMessages();
  }, [selectedConversation]);

  useEffect(() => {
    if (user) {
      const socket = getSocket();

      socket.on('newMessage', (message) => {
        setMessages(prev => {
          if (prev.some(m => m._id === message._id)) {
            return prev;
          }
          return [...prev, message];
        });
        setConversations(prev => 
          prev.map(conv => 
            conv._id === message.conversationId 
              ? { ...conv, lastMessage: { content: message.content, sender: message.sender, timestamp: message.timestamp } }
              : conv
          )
        );
      });

      socket.on('typingStatus', (data) => {
        if (data.conversationId === selectedConversation?._id) {
          setTypingUsers(prev => ({
            ...prev,
            [data.sender]: data.isTyping
          }));
        }
      });

      socket.on('friendRequestReceived', () => {
        chatAPI.getFriendRequests().then(response => {
          setFriendRequests(response.data.friendRequests);
        }).catch(error => {
          console.error('Error reloading friend requests:', error);
        });
      });

      socket.on('friendRequestAccepted', () => {
        chatAPI.getFriends().then(response => {
          setFriends(response.data.friends);
        }).catch(error => {
          console.error('Error reloading friends:', error);
        });
      });

      socket.on('friendRequestRejected', () => {
        chatAPI.getFriendRequests().then(response => {
          setFriendRequests(response.data.friendRequests);
        }).catch(error => {
          console.error('Error reloading friend requests:', error);
        });
      });

      socket.on('userOnline', () => {
        Promise.all([
          chatAPI.getFriends(),
          chatAPI.getConversations()
        ]).then(([friendsResponse, conversationsResponse]) => {
          setFriends(friendsResponse.data.friends);
          setConversations(conversationsResponse.data.conversations);
        }).catch(error => {
          console.error('Error reloading user status:', error);
        });
      });

      socket.on('userOffline', () => {
        Promise.all([
          chatAPI.getFriends(),
          chatAPI.getConversations()
        ]).then(([friendsResponse, conversationsResponse]) => {
          setFriends(friendsResponse.data.friends);
          setConversations(conversationsResponse.data.conversations);
        }).catch(error => {
          console.error('Error reloading user status:', error);
        });
      });

      socket.on('gomokuChallenge', (data) => {
        setGomokuChallenges(prev => [...prev, {
          challengerId: data.challengerId,
          challengerName: data.challengerName,
          timestamp: Date.now()
        }]);
      });

      socket.on('gomokuGameStarted', (data) => {
        setCurrentGame(data);
      });

      socket.on('gomokuChallengeRejected', () => {});

      return () => {
        socket.off('newMessage');
        socket.off('typingStatus');
        socket.off('friendRequestReceived');
        socket.off('friendRequestAccepted');
        socket.off('friendRequestRejected');
        socket.off('userOnline');
        socket.off('userOffline');
        socket.off('gomokuChallenge');
        socket.off('gomokuGameStarted');
        socket.off('gomokuChallengeRejected');
      };
    }
  }, [user, selectedConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async () => {
    if (inputMessage.trim() && selectedConversation) {
      try {
        const response = await chatAPI.sendMessage(selectedConversation._id, {
          content: inputMessage,
          recipient: selectedConversation.type === 'private' 
            ? selectedConversation.participants.find(p => p._id !== user.id)._id
            : null
        });

        setMessages(prev => [...prev, response.data.message]);
        setInputMessage('');

        sendMessage({
          ...response.data.message,
          recipient: selectedConversation.type === 'private' 
            ? selectedConversation.participants.find(p => p._id !== user.id)._id
            : null
        });

        setConversations(prev => 
          prev.map(conv => 
            conv._id === selectedConversation._id 
              ? { ...conv, lastMessage: { content: inputMessage, sender: user.id, timestamp: new Date() } }
              : conv
          )
        );
      } catch (error) {
        console.error('Error sending message:', error);
      }
    }
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      await chatAPI.deleteMessage(messageId);
      setMessages(prev => prev.filter(msg => msg._id !== messageId));
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  };

  const handleClearConversationMessages = async () => {
    if (selectedConversation && window.confirm('确定要清空此对话的所有消息吗？')) {
      try {
        await chatAPI.clearConversationMessages(selectedConversation._id);
        setMessages([]);
        setConversations(prev => 
          prev.map(conv => 
            conv._id === selectedConversation._id 
              ? { ...conv, lastMessage: { content: '消息已清空', sender: null, timestamp: new Date() } }
              : conv
          )
        );
      } catch (error) {
        console.error('Error clearing conversation messages:', error);
      }
    }
  };

  const handleChallengeGomoku = useCallback((arg1, arg2) => {
    let friendId, friendName;
    
    if (typeof arg1 === 'object' && arg1.participants) {
      const conversation = arg1;
      const otherParticipant = conversation.participants.find(p => p._id !== user.id);
      friendId = otherParticipant._id;
      friendName = otherParticipant.username || otherParticipant.name || 'Unknown';
    } else {
      friendId = arg1;
      friendName = arg2;
    }
    
    challengeGomoku({
      challengerId: user.id,
      challengerName: user.username,
      challengedId: friendId,
      challengedName: friendName
    });
  }, [user]);

  const handleAcceptGomoku = useCallback((challengerId) => {
    acceptGomoku({
      challengerId,
      acceptorId: user.id
    });
    setGomokuChallenges(prev => prev.filter(c => c.challengerId !== challengerId));
  }, [user]);

  const handleRejectGomoku = useCallback((challengerId) => {
    rejectGomoku({
      challengerId,
      rejectorId: user.id
    });
    setGomokuChallenges(prev => prev.filter(c => c.challengerId !== challengerId));
  }, [user]);

  const handleCloseGame = () => {
    setCurrentGame(null);
  };

  useEffect(() => {
    if (selectedConversation) {
      sendTypingStatus({
        conversationId: selectedConversation._id,
        sender: user.id,
        recipient: selectedConversation.type === 'private' 
          ? selectedConversation.participants.find(p => p._id !== user.id)._id
          : null,
        isTyping
      });
    }
  }, [isTyping, selectedConversation, user]);

  const getOtherParticipantName = (conversation) => {
    if (conversation.type === 'private') {
      const otherParticipant = conversation.participants.find(p => p._id !== user.id);
      return otherParticipant ? otherParticipant.username : 'Unknown';
    }
    return conversation.name;
  };

  const getOtherParticipantStatus = (conversation) => {
    if (conversation.type === 'private') {
      const otherParticipant = conversation.participants.find(p => p._id !== user.id);
      return otherParticipant?.status || 'offline';
    }
    return 'offline';
  };

  const isCurrentUserMessage = (message) => {
    if (!user || !message.sender) return false;
    const senderId = typeof message.sender === 'object' ? (message.sender._id || message.sender.id) : message.sender;
    const currentUserId = user.id || user._id;
    return String(senderId) === String(currentUserId);
  };

  return (
    <div className="chat-container">
      <div className="chat-sidebar">
        <div className="sidebar-header">
          <div className="user-info">
            <div className="avatar avatar-md">{user?.username.charAt(0).toUpperCase()}</div>
            <div className="user-details">
              <h3 className="user-name">{user?.username}</h3>
              <div className="user-status">
                <span className={`status-indicator ${user?.status === 'online' ? 'status-online' : 'status-offline'}`}></span>
                <span className="status-text">{user?.status}</span>
              </div>
            </div>
          </div>
          <button className="btn btn-danger btn-sm logout-btn" onClick={logout}>
            登出
          </button>
        </div>

        <div className="search-section">
          <div className="search-wrapper">
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearch}
              placeholder="搜索用户或对话"
              className="search-input"
            />
            <span className="search-icon">🔍</span>
          </div>
          {showSearchResults && searchResults.length > 0 && (
            <div className="search-results">
              {searchResults.map((result, index) => (
                <div key={result._id} className="search-result-item" style={{ animationDelay: `${index * 50}ms` }}>
                  <div className="result-avatar">{result.username.charAt(0).toUpperCase()}</div>
                  <div className="result-info">
                    <h4>{result.username}</h4>
                    <p>{result.email}</p>
                  </div>
                  <div className="result-actions">
                    <button className="btn btn-success btn-sm" onClick={() => handleSendFriendRequest(result._id)}>
                      添加好友
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={() => handleCreateConversation(result._id)}>
                      聊天
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="friends-section">
          <div className="section-header" onClick={() => setShowFriendRequests(!showFriendRequests)}>
            <h4>好友请求</h4>
            {friendRequests.length > 0 && (
              <span className="badge badge-danger">{friendRequests.length}</span>
            )}
          </div>
          
          {showFriendRequests && (
            <div className="friend-requests-list">
              {friendRequests.length > 0 ? (
                friendRequests.map((request, index) => (
                  <div key={request._id} className="friend-request-card" style={{ animationDelay: `${index * 50}ms` }}>
                    <div className="request-avatar">{request.sender.username.charAt(0).toUpperCase()}</div>
                    <div className="request-info">
                      <h5>{request.sender.username}</h5>
                      <p>发送了好友请求</p>
                    </div>
                    <div className="request-actions">
                      <button className="btn btn-success btn-sm" onClick={() => handleAcceptFriendRequest(request._id, request.sender._id)}>
                        同意
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleRejectFriendRequest(request._id, request.sender._id)}>
                        拒绝
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  <span>📭</span>
                  <p>暂无好友请求</p>
                </div>
              )}
            </div>
          )}

          {gomokuChallenges.length > 0 && (
            <div className="gomoku-challenges">
              <h4 className="challenges-title">五子棋挑战</h4>
              {gomokuChallenges.map((challenge, index) => (
                <div key={`${challenge.challengerId}-${challenge.timestamp}`} className="challenge-card" style={{ animationDelay: `${index * 50}ms` }}>
                  <div className="challenge-avatar">{challenge.challengerName.charAt(0).toUpperCase()}</div>
                  <div className="challenge-info">
                    <h5>{challenge.challengerName}</h5>
                    <p>想玩五子棋</p>
                  </div>
                  <div className="challenge-actions">
                    <button className="btn btn-success btn-sm" onClick={() => handleAcceptGomoku(challenge.challengerId)}>
                      同意
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleRejectGomoku(challenge.challengerId)}>
                      拒绝
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="section-header" onClick={() => setShowFriends(!showFriends)}>
            <h4>好友</h4>
            <span className="badge badge-primary">{friends.length}</span>
          </div>
          
          {showFriends && (
            <div className="friends-list">
              {friends.length > 0 ? (
                friends.map((friend, index) => (
                  <div key={friend._id} className="friend-item" style={{ animationDelay: `${index * 50}ms` }}>
                    <div 
                      className="friend-main" 
                      onClick={() => handleCreateConversation(friend._id)}
                    >
                      <div className="friend-avatar">{friend.username.charAt(0).toUpperCase()}</div>
                      <div className="friend-info">
                        <h5>{friend.username}</h5>
                        <div className="friend-status-row">
                          <span className={`status-indicator ${friend.status === 'online' ? 'status-online' : 'status-offline'}`}></span>
                          <span className="friend-status">{friend.status}</span>
                        </div>
                      </div>
                    </div>
                    <div className="friend-actions">
                      <button className="btn btn-warning btn-sm" onClick={() => handleChallengeGomoku(friend._id, friend.username)}>
                        五子棋
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleRemoveFriend(friend._id)}>
                        删除
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  <span>👥</span>
                  <p>暂无好友</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="conversations-section">
          <h4 className="conversations-title">消息</h4>
          {conversations.length > 0 ? (
            conversations.map((conversation, index) => (
              <div 
                key={conversation._id} 
                className={`conversation-item ${selectedConversation?._id === conversation._id ? 'active' : ''}`}
                onClick={() => setSelectedConversation(conversation)}
                style={{ animationDelay: `${index * 30}ms` }}
              >
                <div className="conv-avatar">{getOtherParticipantName(conversation).charAt(0).toUpperCase()}</div>
                <div className="conv-info">
                  <h4>{getOtherParticipantName(conversation)}</h4>
                  <p className="conv-last-message">
                    {conversation.lastMessage?.content || '暂无消息'}
                  </p>
                </div>
                <div className="conv-time">
                  {conversation.lastMessage?.timestamp ? new Date(conversation.lastMessage.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                </div>
                <span className={`status-indicator conv-status ${getOtherParticipantStatus(conversation) === 'online' ? 'status-online' : 'status-offline'}`}></span>
              </div>
            ))
          ) : (
            <div className="empty-state conversations-empty">
              <span>💬</span>
              <p>暂无对话</p>
              <p className="empty-hint">搜索用户开始聊天</p>
            </div>
          )}
        </div>
      </div>

      {currentGame ? (
        <div className="game-area">
          <GomokuGame gameData={currentGame} onClose={handleCloseGame} />
        </div>
      ) : selectedConversation ? (
        <div className="chat-area">
          <div className="chat-header">
            <div className="chat-participant">
              <div className="avatar avatar-md">{getOtherParticipantName(selectedConversation).charAt(0).toUpperCase()}</div>
              <div className="participant-info">
                <h3>{getOtherParticipantName(selectedConversation)}</h3>
                {selectedConversation.type === 'private' && (
                  <div className="participant-status">
                    <span className={`status-indicator ${getOtherParticipantStatus(selectedConversation) === 'online' ? 'status-online' : 'status-offline'}`}></span>
                    <span>{getOtherParticipantStatus(selectedConversation)}</span>
                  </div>
                )}
              </div>
            </div>
            <div className="chat-actions">
              <button className="btn btn-success btn-sm" onClick={() => handleChallengeGomoku(selectedConversation)}>
                ♟️ 五子棋
              </button>
              <button className="btn btn-danger btn-sm" onClick={handleClearConversationMessages}>
                清空消息
              </button>
            </div>
          </div>

          <div className="messages-container">
            {messages.map((message, index) => (
              <div 
                key={message._id} 
                className={`message-wrapper ${isCurrentUserMessage(message) ? 'message-sent' : 'message-received'}`}
                style={{ animationDelay: `${index * 30}ms` }}
              >
                <div className={`message-bubble ${isCurrentUserMessage(message) ? 'message-bubble-sent' : 'message-bubble-received'}`}>
                  <p className="message-content">{message.content}</p>
                  <div className="message-footer">
                    <span className="message-time">{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {isCurrentUserMessage(message) && (
                      <button className="delete-message-btn" onClick={() => handleDeleteMessage(message._id)}>
                        删除
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            
            {Object.values(typingUsers).some(typing => typing) && (
              <div className="typing-indicator">
                <div className="typing-dots">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
                <span className="typing-text">正在输入...</span>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          <div className="message-input-area">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              onFocus={() => setIsTyping(true)}
              onBlur={() => setIsTyping(false)}
              placeholder="输入消息..."
              className="message-input"
              disabled={!selectedConversation}
            />
            <button 
              className="btn btn-primary send-btn" 
              onClick={handleSendMessage}
              disabled={!inputMessage.trim() || !selectedConversation}
            >
              发送
            </button>
          </div>
        </div>
      ) : (
        <div className="empty-chat-area">
          <div className="empty-chat-content">
            <span className="empty-icon">💬</span>
            <h2>选择一个对话开始聊天</h2>
            <p>从左侧选择好友或搜索新用户开始对话</p>
          </div>
        </div>
      )}

      <style>{`
        .chat-container {
          display: flex;
          height: 100vh;
          background-color: #f1f5f9;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        .chat-sidebar {
          width: 320px;
          background-color: white;
          display: flex;
          flex-direction: column;
          box-shadow: 2px 0 10px rgba(0, 0, 0, 0.05);
        }

        .sidebar-header {
          padding: 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid #e2e8f0;
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
        }

        .user-info {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.2);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 14px;
        }

        .avatar-md {
          width: 44px;
          height: 44px;
          font-size: 16px;
        }

        .user-details {
          display: flex;
          flex-direction: column;
        }

        .user-name {
          color: white;
          font-size: 15px;
          font-weight: 600;
          margin: 0;
        }

        .user-status {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .status-indicator {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          border: 2px solid rgba(255, 255, 255, 0.5);
        }

        .status-online {
          background-color: #10b981;
        }

        .status-offline {
          background-color: #94a3b8;
        }

        .status-text {
          color: rgba(255, 255, 255, 0.8);
          font-size: 12px;
        }

        .logout-btn {
          background-color: rgba(255, 255, 255, 0.2);
          border: none;
          color: white;
          padding: 8px 16px;
          border-radius: 20px;
          font-size: 12px;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .logout-btn:hover {
          background-color: rgba(255, 255, 255, 0.3);
        }

        .search-section {
          padding: 12px;
          border-bottom: 1px solid #e2e8f0;
          position: relative;
        }

        .search-wrapper {
          position: relative;
        }

        .search-input {
          width: 100%;
          padding: 10px 40px 10px 16px;
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          font-size: 13px;
          background-color: #f8fafc;
          transition: all 0.2s ease;
          outline: none;
        }

        .search-input:focus {
          border-color: #6366f1;
          background-color: white;
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
        }

        .search-icon {
          position: absolute;
          right: 12px;
          top: 50%;
          transform: translateY(-50%);
          font-size: 14px;
        }

        .search-results {
          position: absolute;
          top: 100%;
          left: 12px;
          right: 12px;
          background-color: white;
          border-radius: 12px;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
          overflow: hidden;
          z-index: 100;
          margin-top: 4px;
        }

        .search-result-item {
          display: flex;
          align-items: center;
          padding: 12px;
          border-bottom: 1px solid #f1f5f9;
          animation: fadeIn 0.3s ease forwards;
          opacity: 0;
        }

        .search-result-item:last-child {
          border-bottom: none;
        }

        .search-result-item:hover {
          background-color: #f8fafc;
        }

        .result-avatar {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 13px;
          margin-right: 12px;
        }

        .result-info {
          flex: 1;
        }

        .result-info h4 {
          margin: 0 0 4px 0;
          font-size: 14px;
          color: #1e293b;
        }

        .result-info p {
          margin: 0;
          font-size: 12px;
          color: #64748b;
        }

        .result-actions {
          display: flex;
          gap: 6px;
        }

        .btn {
          padding: 6px 12px;
          border: none;
          border-radius: 12px;
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .btn-primary {
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
          color: white;
        }

        .btn-primary:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
        }

        .btn-success {
          background-color: #10b981;
          color: white;
        }

        .btn-success:hover:not(:disabled) {
          background-color: #059669;
          transform: translateY(-1px);
        }

        .btn-danger {
          background-color: #ef4444;
          color: white;
        }

        .btn-danger:hover:not(:disabled) {
          background-color: #dc2626;
          transform: translateY(-1px);
        }

        .btn-warning {
          background-color: #f59e0b;
          color: white;
        }

        .btn-warning:hover:not(:disabled) {
          background-color: #d97706;
          transform: translateY(-1px);
        }

        .btn-sm {
          padding: 5px 10px;
          font-size: 11px;
        }

        .btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          transform: none;
        }

        .friends-section {
          border-bottom: 1px solid #e2e8f0;
        }

        .section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 16px;
          cursor: pointer;
          transition: background-color 0.2s ease;
        }

        .section-header:hover {
          background-color: #f8fafc;
        }

        .section-header h4 {
          margin: 0;
          font-size: 14px;
          font-weight: 600;
          color: #1e293b;
        }

        .badge {
          padding: 2px 8px;
          border-radius: 10px;
          font-size: 11px;
          font-weight: 600;
        }

        .badge-danger {
          background-color: #ef4444;
          color: white;
        }

        .badge-primary {
          background-color: #6366f1;
          color: white;
        }

        .friend-requests-list {
          padding: 0 12px 12px;
        }

        .friend-request-card {
          display: flex;
          align-items: center;
          padding: 12px;
          background-color: #fef3c7;
          border-radius: 12px;
          margin-bottom: 8px;
          animation: fadeIn 0.3s ease forwards;
          opacity: 0;
        }

        .request-avatar {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: linear-gradient(135deg, #f59e0b, #d97706);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 13px;
          margin-right: 12px;
        }

        .request-info {
          flex: 1;
        }

        .request-info h5 {
          margin: 0 0 4px 0;
          font-size: 13px;
          color: #1e293b;
        }

        .request-info p {
          margin: 0;
          font-size: 11px;
          color: #64748b;
        }

        .request-actions {
          display: flex;
          gap: 6px;
        }

        .gomoku-challenges {
          padding: 12px;
          background-color: #fffbeb;
          border-top: 1px solid #e2e8f0;
          border-bottom: 1px solid #e2e8f0;
        }

        .challenges-title {
          margin: 0 0 12px 0;
          font-size: 13px;
          font-weight: 600;
          color: #92400e;
        }

        .challenge-card {
          display: flex;
          align-items: center;
          padding: 10px;
          background-color: white;
          border-radius: 10px;
          margin-bottom: 8px;
          animation: fadeIn 0.3s ease forwards;
          opacity: 0;
        }

        .challenge-avatar {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: linear-gradient(135deg, #f59e0b, #d97706);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 12px;
          margin-right: 10px;
        }

        .challenge-info h5 {
          margin: 0 0 2px 0;
          font-size: 12px;
          color: #1e293b;
        }

        .challenge-info p {
          margin: 0;
          font-size: 10px;
          color: #64748b;
        }

        .challenge-actions {
          display: flex;
          gap: 4px;
        }

        .friends-list {
          padding: 0 12px 12px;
        }

        .friend-item {
          display: flex;
          align-items: center;
          padding: 10px;
          background-color: #f8fafc;
          border-radius: 10px;
          margin-bottom: 6px;
          animation: fadeIn 0.3s ease forwards;
          opacity: 0;
        }

        .friend-main {
          display: flex;
          align-items: center;
          flex: 1;
          cursor: pointer;
        }

        .friend-avatar {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 13px;
          margin-right: 10px;
        }

        .friend-info h5 {
          margin: 0 0 3px 0;
          font-size: 13px;
          color: #1e293b;
        }

        .friend-status-row {
          display: flex;
          align-items: center;
          gap: 4px;
        }

        .friend-status {
          font-size: 11px;
          color: #64748b;
        }

        .friend-actions {
          display: flex;
          gap: 4px;
        }

        .empty-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 20px;
          color: #94a3b8;
        }

        .empty-state span {
          font-size: 24px;
          margin-bottom: 8px;
        }

        .empty-state p {
          margin: 0;
          font-size: 12px;
        }

        .conversations-section {
          flex: 1;
          overflow-y: auto;
          padding: 12px;
        }

        .conversations-title {
          margin: 0 0 12px 0;
          font-size: 13px;
          font-weight: 600;
          color: #64748b;
          padding-left: 4px;
        }

        .conversation-item {
          display: flex;
          align-items: center;
          padding: 12px;
          border-radius: 10px;
          cursor: pointer;
          transition: all 0.2s ease;
          animation: fadeIn 0.2s ease forwards;
          opacity: 0;
        }

        .conversation-item:hover {
          background-color: #f8fafc;
        }

        .conversation-item.active {
          background-color: #e0e7ff;
        }

        .conv-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 14px;
          margin-right: 12px;
        }

        .conv-info {
          flex: 1;
          min-width: 0;
        }

        .conv-info h4 {
          margin: 0 0 4px 0;
          font-size: 14px;
          color: #1e293b;
        }

        .conv-last-message {
          margin: 0;
          font-size: 12px;
          color: #64748b;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .conv-time {
          font-size: 11px;
          color: #94a3b8;
          margin-right: 8px;
        }

        .conv-status {
          border-width: 2px;
          border-color: #e0e7ff;
        }

        .conversations-empty {
          padding: 40px 20px;
        }

        .empty-hint {
          font-size: 11px !important;
          margin-top: 4px !important;
        }

        .game-area {
          flex: 1;
          display: flex;
          justify-content: center;
          align-items: center;
          background-color: #f8fafc;
        }

        .chat-area {
          flex: 1;
          display: flex;
          flex-direction: column;
          background-color: #e8eaf6;
        }

        .chat-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 20px;
          background-color: white;
          border-bottom: 1px solid #e2e8f0;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
        }

        .chat-participant {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .participant-info h3 {
          margin: 0 0 4px 0;
          font-size: 15px;
          color: #1e293b;
        }

        .participant-status {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .participant-status span {
          font-size: 12px;
          color: #64748b;
        }

        .chat-actions {
          display: flex;
          gap: 8px;
        }

        .messages-container {
          flex: 1;
          padding: 20px;
          overflow-y: auto;
          background-image: url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M11 18c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm48 25c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm-43-7c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm63 31c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM34 90c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm56-76c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM12 86c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm28-65c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm23-11c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-6 60c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm29 22c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM32 63c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm57-13c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-9-21c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM60 91c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM35 41c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM12 60c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2z' fill='%23d9d9d9' fill-opacity='0.2' fill-rule='evenodd'/%3E%3C/svg%3E");
        }

        .message-wrapper {
          display: flex;
          margin-bottom: 12px;
          animation: fadeIn 0.3s ease forwards;
          opacity: 0;
        }

        .message-sent {
          justify-content: flex-end;
        }

        .message-received {
          justify-content: flex-start;
        }

        .message-bubble {
          max-width: 70%;
          padding: 12px 16px;
          border-radius: 20px;
          line-height: 1.5;
        }

        .message-bubble-sent {
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
          color: white;
          border-bottom-right-radius: 6px;
        }

        .message-bubble-received {
          background-color: white;
          color: #1e293b;
          border-bottom-left-radius: 6px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
        }

        .message-content {
          margin: 0 0 8px 0;
          font-size: 14px;
        }

        .message-footer {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          gap: 8px;
        }

        .message-time {
          font-size: 11px;
          opacity: 0.7;
        }

        .delete-message-btn {
          padding: 2px 8px;
          background-color: rgba(255, 255, 255, 0.2);
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 10px;
          cursor: pointer;
          transition: background-color 0.2s ease;
        }

        .delete-message-btn:hover {
          background-color: rgba(255, 255, 255, 0.3);
        }

        .typing-indicator {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 16px;
          background-color: white;
          border-radius: 20px;
          border-bottom-left-radius: 6px;
          max-width: 120px;
        }

        .typing-dots {
          display: flex;
          gap: 4px;
        }

        .typing-dots span {
          width: 6px;
          height: 6px;
          background-color: #6366f1;
          border-radius: 50%;
          animation: typingBounce 1.4s infinite ease-in-out;
        }

        .typing-dots span:nth-child(1) { animation-delay: 0s; }
        .typing-dots span:nth-child(2) { animation-delay: 0.2s; }
        .typing-dots span:nth-child(3) { animation-delay: 0.4s; }

        @keyframes typingBounce {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.5; }
          40% { transform: scale(1); opacity: 1; }
        }

        .typing-text {
          font-size: 12px;
          color: #64748b;
        }

        .message-input-area {
          display: flex;
          gap: 12px;
          padding: 16px 20px;
          background-color: white;
          border-top: 1px solid #e2e8f0;
          box-shadow: 0 -1px 3px rgba(0, 0, 0, 0.05);
        }

        .message-input {
          flex: 1;
          padding: 14px 20px;
          border: 1px solid #e2e8f0;
          border-radius: 25px;
          font-size: 14px;
          transition: all 0.2s ease;
          outline: none;
        }

        .message-input:focus {
          border-color: #6366f1;
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
        }

        .message-input:disabled {
          background-color: #f8fafc;
          cursor: not-allowed;
        }

        .send-btn {
          padding: 14px 28px;
          border-radius: 25px;
          font-size: 14px;
          font-weight: 500;
        }

        .empty-chat-area {
          flex: 1;
          display: flex;
          justify-content: center;
          align-items: center;
          background-color: #f8fafc;
        }

        .empty-chat-content {
          text-align: center;
          color: #94a3b8;
        }

        .empty-icon {
          font-size: 64px;
          display: block;
          margin-bottom: 16px;
          opacity: 0.5;
        }

        .empty-chat-content h2 {
          margin: 0 0 8px 0;
          font-size: 20px;
          color: #64748b;
          font-weight: 500;
        }

        .empty-chat-content p {
          margin: 0;
          font-size: 14px;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 768px) {
          .chat-sidebar {
            width: 280px;
          }

          .message-bubble {
            max-width: 85%;
          }
        }
      `}</style>
    </div>
  );
};

export default ChatPage;
