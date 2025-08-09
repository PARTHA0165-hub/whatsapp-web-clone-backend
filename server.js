require('dotenv').config();
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const http = require('http');
const { connectDB } = require('./utils/db');
const chatRoutes = require('./routes/chatRoutes');
const Message = require('./models/messageModel');

const app = express();
const server = http.createServer(app);
const { Server } = require('socket.io');
const io = new Server(server, {
  cors: { origin: "*" }
});

app.use(morgan('tiny'));
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB(process.env.MONGO_URI);

    app.use('/api', chatRoutes);

    app.get('/', (req, res) => res.send('WhatsApp Web Clone Backend is running'));

    // Whenever a new message is saved, emit it
    Message.watch().on('change', async (change) => {
      if (change.operationType === 'insert' || change.operationType === 'update') {
        const doc = await Message.findById(change.documentKey._id);
        io.emit('message_update', doc);
      }
    });

    server.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
  } catch (err) {
    console.error('Failed to start server', err);
    process.exit(1);
  }
}

start();
