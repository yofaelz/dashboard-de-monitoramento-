import jwt, { type JwtPayload } from 'jsonwebtoken';
import { config } from '../config.js';

export const authCookieName = 'monitoring_token';

export type AuthUser = {
  id: string;
  email: string;
};

export function createAuthToken(user: AuthUser): string {
  return jwt.sign({ email: user.email }, config.JWT_SECRET, {
    subject: user.id,
    expiresIn: '7d',
  });
}

export function verifyAuthToken(token: string): AuthUser {
  const payload = jwt.verify(token, config.JWT_SECRET) as JwtPayload;
  if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') {
    throw new Error('Invalid authentication token.');
  }

  return { id: payload.sub, email: payload.email };
}
