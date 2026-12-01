import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth/require-auth.js';
import { prisma } from '../database.js';

const router = Router();
const metricsQuery = z.object({
  hours: z.coerce.number().int().min(1).max(720).default(24),
});

router.use(requireAuth);

router.get('/', async (request, response) => {
  const userId = request.user?.id;
  if (!userId) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const { hours } = metricsQuery.parse(request.query);
  const metrics = await prisma.metric.findMany({
    where: {
      service: { userId },
      checkedAt: { gte: new Date(Date.now() - hours * 60 * 60 * 1000) },
    },
    orderBy: { checkedAt: 'asc' },
    take: 10_000,
    select: {
      id: true,
      serviceId: true,
      responseTimeMs: true,
      httpStatus: true,
      available: true,
      error: true,
      checkedAt: true,
      service: { select: { name: true } },
    },
  });

  response.json({
    metrics: metrics.map(({ service, ...metric }) => ({
      ...metric,
      serviceName: service.name,
    })),
  });
});

router.get('/summary', async (request, response) => {
  const userId = request.user?.id;
  if (!userId) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [
    services,
    measurements,
    availableMeasurements,
    responseTimes,
    activeIncidents,
  ] = await Promise.all([
    prisma.service.findMany({
      where: { userId },
      select: { status: true },
    }),
    prisma.metric.count({
      where: { service: { userId }, checkedAt: { gte: since } },
    }),
    prisma.metric.count({
      where: {
        service: { userId },
        checkedAt: { gte: since },
        available: true,
      },
    }),
    prisma.metric.aggregate({
      where: {
        service: { userId },
        checkedAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
        available: true,
      },
      _avg: { responseTimeMs: true },
    }),
    prisma.incident.count({
      where: { service: { userId }, resolvedAt: null },
    }),
  ]);

  response.json({
    serviceCount: services.length,
    onlineCount: services.filter((service) => service.status === 'online')
      .length,
    offlineCount: services.filter((service) => service.status === 'offline')
      .length,
    pendingCount: services.filter((service) => service.status === 'pending')
      .length,
    averageResponseTimeMs:
      responseTimes._avg.responseTimeMs === null
        ? null
        : Math.round(responseTimes._avg.responseTimeMs),
    uptimePercent:
      measurements === 0
        ? null
        : Number(((availableMeasurements / measurements) * 100).toFixed(2)),
    activeIncidents,
  });
});

export default router;
