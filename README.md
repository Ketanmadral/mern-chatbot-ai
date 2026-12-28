# Optimus AI — MERN Stack Chatbot (MVC)

A full-stack AI chatbot built with the **MERN** stack (MongoDB, Express, React, Node.js), structured using the **MVC** pattern, powered by Google's Gemini SDK, with a single root `node_modules`.

## Folder Structure

```text
optimus-chatbot/
├── client/                     # React View layer (Frontend)
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── styles.css
│       └── services/
│           └── api.js          # API client for /api/chat & /api/conversations
├── server/                     # Node.js + Express + MongoDB (Backend MVC)
│   ├── config/
│   │   └── db.js               # Mongoose connection
│   ├── models/
│   │   └── Conversation.js     # MongoDB schema & model
│   ├── controllers/
│   │   └── chatController.js   # Business logic & Gemini integration
│   ├── routes/
│   │   └── chatRoutes.js       # Express API routes
│   └── server.js               # App entry point
├── .env.example
├── package.json                # Single root package.json
├── vite.config.js              # Root Vite config (builds to dist/)
└── node_modules/               # Single root node_modules
```

## Get Started

1. Install Node.js 20+ (and optionally MongoDB for database persistence).
2. Copy `.env.example` to `.env` and add your Gemini API key (and `MONGODB_URI` if using MongoDB).
3. Install dependencies once at the root and run both apps:

   ```bash
   npm install
   npm run dev
   ```

4. Open [http://localhost:5173](http://localhost:5173).

If MongoDB is running, conversations are persisted in MongoDB automatically. If MongoDB is not available, the server logs a warning and the app continues working with browser `localStorage` as a fallback.

## Features

- Dark / light theme toggle in the top-right corner (persisted in `localStorage`).
- Voice search button beside the send arrow using the Web Speech API.
- Optimus AI branding with robot icon.
- Express MVC API (`/api/health`, `/api/conversations`, `/api/chat`, `DELETE /api/conversations/:id`).
- Single root `node_modules` for both client and server.
