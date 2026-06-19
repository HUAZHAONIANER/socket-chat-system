const User = require('../models/User');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const memoryStore = require('../store/memoryStore');

let useMemoryStore = false;

try {
  User.findOne({ username: '__test__' }).then(() => {
    useMemoryStore = false;
  }).catch(() => {
    useMemoryStore = true;
    console.log('MongoDB not available, using memory store');
  });
} catch (err) {
  useMemoryStore = true;
  console.log('MongoDB not available, using memory store');
}

const findUserByUsername = async (username) => {
  if (useMemoryStore) {
    return await memoryStore.findUserByUsername(username);
  }
  return await User.findOne({ username });
};

const findUserByEmail = async (email) => {
  if (useMemoryStore) {
    return await memoryStore.findUserByEmail(email);
  }
  return await User.findOne({ email });
};

const findUserById = async (id) => {
  if (useMemoryStore) {
    return await memoryStore.findUserById(id);
  }
  return await User.findById(id);
};

const createUser = async (userData) => {
  if (useMemoryStore) {
    return await memoryStore.createUser(userData);
  }
  const newUser = new User(userData);
  return await newUser.save();
};

const updateUser = async (id, updates) => {
  if (useMemoryStore) {
    return await memoryStore.updateUser(id, updates);
  }
  return await User.findByIdAndUpdate(id, updates, { new: true });
};

exports.register = async (req, res) => {
  try {
    const { username, email, password } = req.body;
    
    const existingUsername = await findUserByUsername(username);
    if (existingUsername) {
      return res.status(400).json({ message: 'Username already exists' });
    }
    
    const existingEmail = await findUserByEmail(email);
    if (existingEmail) {
      return res.status(400).json({ message: 'Email already exists' });
    }
    
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    const user = await createUser({
      username,
      email,
      password: hashedPassword,
      avatar: '',
      status: 'offline'
    });
    
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );
    
    res.status(201).json({
      success: true,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        status: user.status
      },
      token
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;
    
    const user = await findUserByUsername(username);
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    
    await updateUser(user._id, { status: 'online', lastSeen: new Date() });
    
    // Get updated user
    const updatedUser = await findUserById(user._id);
    
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );
    
    res.status(200).json({
      success: true,
      user: {
        id: updatedUser._id,
        username: updatedUser.username,
        email: updatedUser.email,
        avatar: updatedUser.avatar,
        status: updatedUser.status
      },
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.verifyToken = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await findUserById(decoded.id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        status: user.status
      }
    });
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(401).json({ message: 'Invalid token' });
  }
};

exports.logout = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    await updateUser(decoded.id, { status: 'offline', lastSeen: new Date() });
    
    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};