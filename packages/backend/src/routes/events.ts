import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth/require-auth.js';
import { prisma } from '../database.js';

const router = Router();
const eventsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

router.use(requireAuth);

router.get('/', async (request, response) => {
  const userId = request.user?.id;
  if (!userId) {
    response.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const { limit } = eventsQuery.parse(request.query);
  const incidents = await prisma.incident.findMany({
    where: {
      service: { userId },
      startedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    },
    orderBy: { startedAt: 'desc' },
    take: limit,
    select: {
      id: true,
      startedAt: true,
      resolvedAt: true,
      httpStatus: true,
      message: true,
      service: { select: { id: true, name: true } },
    },
  });

  response.json({
    events: incidents.map(({ service, ...incident }) => ({
      ...incident,
      serviceId: service.id,
      serviceName: service.name,
      status: incident.resolvedAt ? 'resolved' : 'incident',
    })),
  });
});

export default router;
