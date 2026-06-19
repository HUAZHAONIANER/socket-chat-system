import React, { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext.jsx';
import { useNavigate } from 'react-router-dom';

const AuthPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: ''
  });
  const { register, login, loading, error } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (isLogin) {
        await login({ username: formData.username, password: formData.password });
      } else {
        await register({ username: formData.username, email: formData.email, password: formData.password });
      }
      navigate('/chat');
    } catch {
      // Error already handled by AuthContext
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card animate-fade-in">
        <div className="auth-header">
          <div className="logo-wrapper">
            <div className="logo">💬</div>
          </div>
          <h1 className="auth-title">YC Chat</h1>
          <p className="auth-subtitle">NetWork Application</p>
        </div>

        <div className="auth-tabs">
          <button
            className={`tab-btn ${isLogin ? 'active' : ''}`}
            onClick={() => setIsLogin(true)}
          >
            登录
          </button>
          <button
            className={`tab-btn ${!isLogin ? 'active' : ''}`}
            onClick={() => setIsLogin(false)}
          >
            注册
          </button>
        </div>

        {error && (
          <div className="error-message animate-fade-in">
            <span className="error-icon">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="username" className="form-label">用户名</label>
            <input
              type="text"
              id="username"
              name="username"
              value={formData.username}
              onChange={handleChange}
              required
              className="input"
              placeholder="请输入用户名"
            />
          </div>

          {!isLogin && (
            <div className="form-group">
              <label htmlFor="email" className="form-label">邮箱</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                className="input"
                placeholder="请输入邮箱地址"
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="password" className="form-label">密码</label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              className="input"
              placeholder="请输入密码"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-lg auth-submit-btn"
          >
            {loading ? (
              <span className="loading-indicator">
                <span className="spinner"></span>
                处理中...
              </span>
            ) : (
              isLogin ? '登录' : '注册'
            )}
          </button>
        </form>

        <div className="auth-footer">
          <p className="switch-text">
            {isLogin ? '还没有账号？' : '已有账号？'}
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="switch-btn"
            >
              {isLogin ? '立即注册' : '立即登录'}
            </button>
          </p>
        </div>
      </div>

      <style>{`
        .auth-container {
          min-height: 100vh;
          display: flex;
          justify-content: center;
          align-items: center;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          padding: 20px;
          position: relative;
          overflow: hidden;
        }

        .auth-container::before {
          content: '';
          position: absolute;
          top: -50%;
          left: -50%;
          width: 200%;
          height: 200%;
          background: radial-gradient(circle, rgba(255,255,255,0.05) 0%, transparent 50%);
          animation: pulse 8s infinite;
        }

        .auth-card {
          background: white;
          border-radius: 24px;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
          padding: 40px;
          width: 100%;
          max-width: 420px;
          position: relative;
          z-index: 1;
        }

        .auth-header {
          text-align: center;
          margin-bottom: 32px;
        }

        .logo-wrapper {
          display: flex;
          justify-content: center;
          margin-bottom: 16px;
        }

        .logo {
          width: 70px;
          height: 70px;
          border-radius: 20px;
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 32px;
          box-shadow: 0 10px 30px rgba(99, 102, 241, 0.3);
        }

        .auth-title {
          font-size: 28px;
          font-weight: 700;
          color: #1e293b;
          margin: 0 0 8px 0;
        }

        .auth-subtitle {
          font-size: 14px;
          color: #64748b;
          margin: 0;
        }

        .auth-tabs {
          display: flex;
          background-color: #f1f5f9;
          border-radius: 12px;
          padding: 4px;
          margin-bottom: 24px;
        }

        .tab-btn {
          flex: 1;
          padding: 12px 20px;
          border: none;
          border-radius: 10px;
          background: transparent;
          font-size: 14px;
          font-weight: 600;
          color: #64748b;
          cursor: pointer;
          transition: all 0.25s ease;
        }

        .tab-btn.active {
          background: white;
          color: #6366f1;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
        }

        .tab-btn:hover:not(.active) {
          color: #1e293b;
        }

        .error-message {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 16px;
          background-color: #fee2e2;
          border-radius: 12px;
          color: #dc2626;
          font-size: 14px;
          margin-bottom: 16px;
        }

        .error-icon {
          font-size: 16px;
        }

        .auth-form {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .form-group {
          display: flex;
          flex-direction: column;
        }

        .form-label {
          font-size: 13px;
          font-weight: 600;
          color: #475569;
          margin-bottom: 8px;
        }

        .input {
          width: 100%;
          padding: 14px 16px;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          font-size: 14px;
          transition: all 0.25s ease;
          outline: none;
          background-color: #f8fafc;
        }

        .input:focus {
          border-color: #6366f1;
          background-color: white;
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
        }

        .input::placeholder {
          color: #94a3b8;
        }

        .auth-submit-btn {
          margin-top: 8px;
        }

        .loading-indicator {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        .auth-footer {
          margin-top: 24px;
          text-align: center;
        }

        .switch-text {
          font-size: 14px;
          color: #64748b;
          margin: 0;
        }

        .switch-btn {
          background: none;
          border: none;
          color: #6366f1;
          font-weight: 600;
          cursor: pointer;
          margin-left: 4px;
          transition: color 0.2s ease;
        }

        .switch-btn:hover {
          color: #4f46e5;
        }

        @media (max-width: 480px) {
          .auth-card {
            padding: 24px;
          }

          .auth-title {
            font-size: 24px;
          }
        }
      `}</style>
    </div>
  );
};

export default AuthPage;
