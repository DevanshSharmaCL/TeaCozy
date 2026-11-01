require('dotenv').config();
const http = require('http');
const app = require('./src/app');
const ConnectDB = require('./src/db/db');
const initSocket = require('./src/socket/Socket');

const PORT = process.env.PORT || 3000;

const server = http.createServer(app);
initSocket(server);

const StartServer = async () => {
  try {
    await ConnectDB();

    server.listen(PORT, () => {
      console.log('Server has started on port', PORT);
    });
  } catch (err) {
    console.error('Failed to start:', err.message);
    process.exit(1);
  }
};

StartServer();