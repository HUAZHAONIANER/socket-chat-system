import React, { createContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import { initSocket, disconnectSocket } from '../services/socket';

/* eslint-disable react-refresh/only-export-components */
export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  // Check if user is logged in
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = localStorage.getItem('token');
        if (token) {
          const response = await authAPI.verify();
          setUser(response.data.user);
          // Initialize socket connection
          initSocket(response.data.user.id);
        }
      } catch (err) {
        console.error('Auth check error:', err);
        localStorage.removeItem('token');
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();

    // Listen for localStorage changes (e.g., when user logs in/out in another tab)
    const handleStorageChange = (event) => {
      if (event.key === 'token') {
        checkAuth();
      }
    };

    // Set up periodic token verification to ensure session is still valid
    const tokenCheckInterval = setInterval(checkAuth, 300000); // Check every 5 minutes

    window.addEventListener('storage', handleStorageChange);

    return () => {
      // Cleanup
      clearInterval(tokenCheckInterval);
      window.removeEventListener('storage', handleStorageChange);
      // Cleanup socket connection on unmount
      disconnectSocket();
    };
  }, []);

  // Register user
  const register = async (userData) => {
    try {
      setLoading(true);
      setError(null);
      const response = await authAPI.register(userData);
      localStorage.setItem('token', response.data.token);
      setUser(response.data.user);
      // Initialize socket connection
      initSocket(response.data.user.id);
      return response.data;
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Login user
  const login = async (userData) => {
    try {
      setLoading(true);
      setError(null);
      const response = await authAPI.login(userData);
      localStorage.setItem('token', response.data.token);
      setUser(response.data.user);
      // Initialize socket connection
      initSocket(response.data.user.id);
      return response.data;
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Logout user
  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      localStorage.removeItem('token');
      setUser(null);
      disconnectSocket();
      navigate('/');
    }
  };

  const value = {
    user,
    loading,
    error,
    register,
    login,
    logout
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};