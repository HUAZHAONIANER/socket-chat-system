# 基于 Socket 的聊天系统

一个基于 WebSocket 的实时聊天系统，支持私聊、群聊、好友管理以及五子棋游戏。

## 技术栈

### 后端
- **Node.js** + **Express** — 服务端框架
- **Socket.io** — 实时通信
- **MongoDB** + **Mongoose** — 数据存储
- **JWT** — 身份认证
- **bcrypt** — 密码加密

### 前端
- **React 19** — UI 框架
- **Vite** — 构建工具
- **React Router** — 路由管理
- **Socket.io-client** — 客户端实时通信
- **Axios** — HTTP 请求

## 功能

- 用户注册与登录（JWT 认证）
- 实时一对一私聊
- 群组聊天
- 好友添加与管理
- 在线状态显示
- **五子棋游戏** — 支持两名在线玩家对弈

## 快速开始

### 1. 克隆项目

```bash
git clone <repo-url>
cd 基于Socket的聊天系统
```

### 2. 启动后端

```bash
cd backend
npm install
cp ../.env.example .env   # 根据需要修改环境变量
node index.js
```

后端默认运行在 `http://localhost:5001`。

### 3. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端开发服务器默认运行在 `http://localhost:5173`。

### 4. 配置 MongoDB

确保本地有 MongoDB 实例在运行（默认连接 `mongodb://localhost:27017/chat-app`），也可以在 `.env` 中修改 `MONGO_URI`。
