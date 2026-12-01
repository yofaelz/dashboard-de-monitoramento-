import type { NextFunction, Request, Response } from 'express';
import { authCookieName, verifyAuthToken } from './token.js';

export function requireAuth(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  const token = request.cookies?.[authCookieName];
  if (!token) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    request.user = verifyAuthToken(token);
    next();
  } catch {
    response.clearCookie(authCookieName);
    response.status(401).json({ error: 'Authentication required.' });
  }
}
