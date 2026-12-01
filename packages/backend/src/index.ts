import { createServer } from 'node:http';
import { createApp } from './app.js';
import { config } from './config.js';
import { prisma } from './database.js';
import { initializeRealtime } from './realtime/socket.js';
import { startScheduler } from './monitoring/scheduler.js';

const server = createServer(createApp());
const realtimeServer = initializeRealtime(server);
const stopScheduler = startScheduler();

server.listen(config.PORT, () => {
  console.log(`API listening at http://localhost:${config.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`${signal} received; shutting down.`);
  stopScheduler();
  realtimeServer.close();
  server.close(async (error) => {
    if (error) {
      console.error('HTTP server shutdown failed:', error);
      process.exitCode = 1;
    }
    await prisma.$disconnect();
  });
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
