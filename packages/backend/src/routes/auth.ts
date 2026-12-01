import { Router, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { compare, hash } from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../database.js';
import { authCookieName, createAuthToken } from '../auth/token.js';
import { requireAuth } from '../auth/require-auth.js';
import { config } from '../config.js';

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z
    .email()
    .max(254)
    .transform((email) => email.toLowerCase()),
  password: z.string().min(12).max(128),
});
const loginSchema = z.object({
  email: z
    .email()
    .max(254)
    .transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
});

function setAuthCookie(response: Response, token: string) {
  response.cookie(authCookieName, token, {
    httpOnly: true,
    secure: config.NODE_ENV === 'production',
    sameSite: config.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post('/register', loginLimiter, async (request, response) => {
  const input = registerSchema.parse(request.body);
  const passwordHash = await hash(input.password, 12);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
    },
    select: { id: true, name: true, email: true },
  });

  setAuthCookie(response, createAuthToken(user));
  response.status(201).json({ user });
});

router.post('/login', loginLimiter, async (request, response) => {
  const input = loginSchema.parse(request.body);
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user || !(await compare(input.password, user.passwordHash))) {
    response.status(401).json({ error: 'Email ou senha inválidos.' });
    return;
  }

  setAuthCookie(response, createAuthToken(user));
  response.json({
    user: { id: user.id, name: user.name, email: user.email },
  });
});

router.post('/logout', (_request, response) => {
  response.clearCookie(authCookieName, {
    httpOnly: true,
    secure: config.NODE_ENV === 'production',
    sameSite: config.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
  });
  response.status(204).end();
});

router.get('/me', requireAuth, async (request, response) => {
  const userId = request.user?.id;
  if (!userId) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true },
  });
  if (!user) {
    response.clearCookie(authCookieName);
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  response.json({ user });
});

export default router;
