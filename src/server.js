const app = require('./app');
const config = require('./config/vars');
const connectDB = require('./config/db');
const { redisClient } = require('./config/redis');

let server;

const startServer = async () => {
  // 1. Connect to MongoDB
  await connectDB();

  // 2. Connect to Redis Client
  try {
    await redisClient.connect();
  } catch (error) {
    console.error(`Fatal Redis connection error: ${error.message}`);
    process.exit(1);
  }

  // 3. Start HTTP Listener
  server = app.listen(config.port, () => {
    console.log(`=========================================`);
    console.log(`  Server running in [${config.env}] mode`);
    console.log(`  Listening on http://localhost:${config.port}`);
    console.log(`=========================================`);
  });
};

// Graceful termination helper
const exitHandler = () => {
  if (server) {
    server.close(() => {
      console.log('Server closed');
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
};

const unexpectedErrorHandler = (error) => {
  console.error('Unexpected error detected:', error);
  exitHandler();
};

process.on('uncaughtException', unexpectedErrorHandler);
process.on('unhandledRejection', unexpectedErrorHandler);

process.on('SIGTERM', () => {
  console.log('SIGTERM signal received');
  if (server) {
    server.close();
  }
});

startServer();
