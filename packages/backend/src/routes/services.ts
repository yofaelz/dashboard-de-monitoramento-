import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth/require-auth.js';
import { config } from '../config.js';
import { prisma } from '../database.js';
import { checkServiceNow } from '../monitoring/scheduler.js';
import { assertPublicMonitorUrl } from '../security/monitor-url.js';

const router = Router();
const serviceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  url: z.string().trim().url().max(2048),
});
const idSchema = z.string().uuid();

router.use(requireAuth);

router.get('/', async (request, response) => {
  const userId = request.user?.id;
  if (!userId) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const services = await prisma.service.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    include: {
      metrics: {
        orderBy: { checkedAt: 'desc' },
        take: 1,
        select: { responseTimeMs: true },
      },
    },
  });

  response.json({
    services: services.map(({ metrics, ...service }) => ({
      ...service,
      responseTimeMs: metrics[0]?.responseTimeMs ?? null,
    })),
  });
});

router.post('/', async (request, response) => {
  const userId = request.user?.id;
  if (!userId) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const input = serviceSchema.parse(request.body);
  await assertPublicMonitorUrl(input.url);
  const serviceCount = await prisma.service.count({ where: { userId } });
  if (serviceCount >= config.MAX_SERVICES_PER_USER) {
    response.status(409).json({
      error: `A conta pode monitorar até ${config.MAX_SERVICES_PER_USER} serviços.`,
    });
    return;
  }

  const service = await prisma.service.create({
    data: {
      userId,
      name: input.name,
      url: input.url,
    },
  });

  void checkServiceNow(service.id).catch((error: unknown) => {
    console.error(
      `Initial health check failed for service ${service.id}:`,
      error,
    );
  });

  response.status(201).json({ service });
});

router.delete('/:id', async (request, response) => {
  const userId = request.user?.id;
  if (!userId) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const serviceId = idSchema.parse(request.params.id);
  const result = await prisma.service.deleteMany({
    where: { id: serviceId, userId },
  });

  if (result.count === 0) {
    response.status(404).json({ error: 'Service not found.' });
    return;
  }
  response.status(204).end();
});

export default router;
