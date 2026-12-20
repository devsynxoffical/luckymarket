import http from 'node:http';
import { createApp } from './app';
import { prisma } from './config/database';
import { env } from './config/env';
import { defaultFirebaseMessagingProvider } from './config/firebase';
import { startSubscriptionScheduler } from './jobs/subscription_scheduler';
import { createChatSocketServer } from './sockets/chat.socket';

async function bootstrap() {
  const app = createApp();
  const server = http.createServer(app);
  const io = createChatSocketServer(server);
  const stopScheduler = startSubscriptionScheduler(
    prisma,
    60 * 60 * 1000,
    defaultFirebaseMessagingProvider,
  );

  server.listen(env.PORT, () => {
    console.log(
      `[lakki-market-backend] listening on port ${env.PORT} (${env.NODE_ENV})`,
    );
  });

  const shutdown = async (signal: string) => {
    console.log(`[lakki-market-backend] ${signal} received, shutting down...`);
    stopScheduler();
    io.close();
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
