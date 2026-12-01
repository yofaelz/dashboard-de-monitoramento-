import type { Server as HttpServer } from 'node:http';
import cookie from 'cookie';
import { Server } from 'socket.io';
import { authCookieName, verifyAuthToken } from '../auth/token.js';
import { config } from '../config.js';

type RealtimeEvents = {
  'service:update': (service: {
    id: string;
    name: string;
    status: 'pending' | 'online' | 'offline';
    responseTimeMs: number | null;
    lastCheckedAt: string | null;
  }) => void;
  'incident:new': (incident: {
    id: string;
    serviceId: string;
    serviceName: string;
    message: string;
    startedAt: string;
  }) => void;
};
type ServiceUpdate = Parameters<RealtimeEvents['service:update']>[0];
type IncidentUpdate = Parameters<RealtimeEvents['incident:new']>[0];
type RealtimeMessage =
  | { event: 'service:update'; payload: ServiceUpdate }
  | { event: 'incident:new'; payload: IncidentUpdate };

let realtimeServer: Server<object, RealtimeEvents> | undefined;

export function initializeRealtime(server: HttpServer) {
  realtimeServer = new Server<object, RealtimeEvents>(server, {
    cors: {
      origin: config.FRONTEND_URL,
      credentials: true,
    },
  });

  realtimeServer.use((socket, next) => {
    const cookieHeader = socket.handshake.headers.cookie ?? '';
    const token = cookie.parse(cookieHeader)[authCookieName];
    if (!token) {
      next(new Error('Authentication required.'));
      return;
    }

    try {
      const user = verifyAuthToken(token);
      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error('Authentication required.'));
    }
  });

  realtimeServer.on('connection', (socket) => {
    const userId = socket.data.userId;
    if (userId) {
      void socket.join(`user:${userId}`);
    }
  });

  return realtimeServer;
}

export function emitToUser(userId: string, message: RealtimeMessage) {
  const room = realtimeServer?.to(`user:${userId}`);
  if (!room) {
    return;
  }
  if (message.event === 'service:update') {
    room.emit('service:update', message.payload);
  } else {
    room.emit('incident:new', message.payload);
  }
}
