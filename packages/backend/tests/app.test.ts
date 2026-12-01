import { randomUUID } from 'node:crypto';
import { hash } from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/database.js';

const app = createApp();
const emailPrefix = `integration-${randomUUID()}`;
const primaryEmail = `${emailPrefix}@example.test`;
let primaryUserId: string;
let sessionCookie: string;

describe('HTTP API', () => {
  beforeAll(async () => {
    await prisma.$connect();
    const response = await request(app).post('/api/auth/register').send({
      name: 'Integration User',
      email: primaryEmail,
      password: 'a-secure-test-password',
    });

    expect(response.status).toBe(201);
    primaryUserId = response.body.user.id;
    const cookies = response.headers['set-cookie'] as string[];
    sessionCookie = cookies[0]!.split(';')[0]!;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: emailPrefix } },
    });
    await prisma.$disconnect();
  });

  it('exposes health and protects user data', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: 'ok', database: 'connected' });

    const privateServices = await request(app).get('/api/services');
    expect(privateServices.status).toBe(401);
  });

  it('rejects local network targets before creating a service', async () => {
    const response = await request(app)
      .post('/api/services')
      .set('Cookie', sessionCookie)
      .send({ name: 'Localhost', url: 'http://127.0.0.1/' });

    expect(response.status).toBe(400);
    expect(response.body.error).toContain('Private and local');
  });

  it('isolates services between accounts and reports an empty uptime history', async () => {
    await prisma.service.create({
      data: {
        userId: primaryUserId,
        name: 'Owned service',
        url: 'https://owned.example.com/health',
      },
    });
    const otherUser = await prisma.user.create({
      data: {
        name: 'Another User',
        email: `${emailPrefix}-other@example.test`,
        passwordHash: await hash('another-test-password', 4),
      },
    });
    await prisma.service.create({
      data: {
        userId: otherUser.id,
        name: 'Private service',
        url: 'https://private.example.com/health',
      },
    });

    const services = await request(app)
      .get('/api/services')
      .set('Cookie', sessionCookie);
    expect(services.status).toBe(200);
    expect(services.body.services).toHaveLength(1);
    expect(services.body.services[0].name).toBe('Owned service');

    const summary = await request(app)
      .get('/api/metrics/summary')
      .set('Cookie', sessionCookie);
    expect(summary.status).toBe(200);
    expect(summary.body.uptimePercent).toBeNull();
    expect(summary.body.serviceCount).toBe(1);
  });

  it('clears the session cookie on logout', async () => {
    const response = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', sessionCookie);

    expect(response.status).toBe(204);
    expect(response.headers['set-cookie']?.[0]).toContain(
      'Expires=Thu, 01 Jan 1970',
    );
  });
});
