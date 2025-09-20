require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { createServer } = require('http');
const { Server } = require('socket.io');
const sessionRoutes = require('./routes/session');
const chatRoutes = require('./routes/chat');
const { initRedis } = require('./services/redisClient');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/sessions', sessionRoutes);
app.use('/api/chat', chatRoutes);

const port = process.env.PORT || 4000;
const server = createServer(app);

// Socket.IO for streaming responses
const io = new Server(server, {
  cors: { origin: '*' }
});

io.on('connection', (socket) => {
  console.log('Socket connected', socket.id);

  socket.on('start_session', async (sessionId) => {
    // join room per session
    socket.join(sessionId);
    console.log('joined session', sessionId);
  });

  // chat message - backend will handle retrieval and call Gemini and stream chunks back
  socket.on('user_message', async (payload) => {
    // payload: { sessionId, message }
    const { sessionId, message } = payload;
    // Use chat handler to process. We'll emit events to the room.
    const chatHandler = require('./routes/chat').handleSocketMessage;
    try {
      await chatHandler({ sessionId, message, io });
    } catch (e) {
      io.to(sessionId).emit('bot_error', { error: e.message });
    }
  });

  socket.on('disconnect', () => {
    console.log('Socket disconnected', socket.id);
  });
});

(async () => {
  await initRedis();
  server.listen(port, () => {
    console.log(`Server listening on ${port}`);
  });
})();
