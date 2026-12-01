import pLimit from 'p-limit';
import { config } from '../config.js';
import { prisma } from '../database.js';
import { emitToUser } from '../realtime/socket.js';
import { sendIncidentAlert } from '../alerts/send-alert.js';
import { checkUrl, type CheckResult } from './check-url.js';

const checkConcurrency = 5;

type MonitoredService = {
  id: string;
  name: string;
  url: string;
  userId: string;
  status: 'pending' | 'online' | 'offline';
};

const activeChecks = new Map<string, Promise<void>>();
let lastMetricsCleanupAt = 0;

function checkService(service: MonitoredService): Promise<void> {
  const activeCheck = activeChecks.get(service.id);
  if (activeCheck) {
    return activeCheck;
  }

  const check = performServiceCheck(service).finally(() => {
    if (activeChecks.get(service.id) === check) {
      activeChecks.delete(service.id);
    }
  });
  activeChecks.set(service.id, check);
  return check;
}

async function performServiceCheck(service: MonitoredService) {
  let result: CheckResult;
  try {
    result = await checkUrl(service.url, config.CHECK_TIMEOUT_MS);
  } catch (error) {
    result = {
      available: false,
      responseTimeMs: 1,
      httpStatus: null,
      error:
        error instanceof Error
          ? error.message.slice(0, 500)
          : 'Health check failed.',
    };
  }

  const checkedAt = new Date();
  const newStatus = result.available ? 'online' : 'offline';

  const createdIncident = await prisma.$transaction(async (transaction) => {
    await transaction.metric.create({
      data: {
        serviceId: service.id,
        responseTimeMs: result.responseTimeMs,
        httpStatus: result.httpStatus,
        available: result.available,
        error: result.error,
        checkedAt,
      },
    });

    await transaction.service.update({
      where: { id: service.id },
      data: { status: newStatus, lastCheckedAt: checkedAt },
    });

    let incident: { id: string; startedAt: Date } | null = null;
    if (!result.available && service.status !== 'offline') {
      incident = await transaction.incident.create({
        data: {
          serviceId: service.id,
          httpStatus: result.httpStatus,
          message: result.error ?? 'Service is unavailable.',
          startedAt: checkedAt,
        },
        select: { id: true, startedAt: true },
      });
    } else if (result.available && service.status === 'offline') {
      await transaction.incident.updateMany({
        where: { serviceId: service.id, resolvedAt: null },
        data: { resolvedAt: checkedAt },
      });
    }

    return incident;
  });

  emitToUser(service.userId, {
    event: 'service:update',
    payload: {
      id: service.id,
      name: service.name,
      status: newStatus,
      responseTimeMs: result.responseTimeMs,
      lastCheckedAt: checkedAt.toISOString(),
    },
  });

  if (createdIncident) {
    emitToUser(service.userId, {
      event: 'incident:new',
      payload: {
        id: createdIncident.id,
        serviceId: service.id,
        serviceName: service.name,
        message: result.error ?? 'Service is unavailable.',
        startedAt: createdIncident.startedAt.toISOString(),
      },
    });
    await sendIncidentAlert({
      subject: `[PulseWatch] ${service.name} está indisponível`,
      text: `${service.name} está indisponível.\nURL: ${service.url}\nStatus HTTP: ${result.httpStatus ?? 'sem resposta'}\nHorário: ${createdIncident.startedAt.toISOString()}`,
    });
  } else if (result.available && service.status === 'offline') {
    await sendIncidentAlert({
      subject: `[PulseWatch] ${service.name} voltou a ficar online`,
      text: `${service.name} voltou a ficar online.\nURL: ${service.url}\nTempo de resposta: ${result.responseTimeMs} ms\nHorário: ${checkedAt.toISOString()}`,
    });
  }
}

let cycleRunning = false;

export async function runCheckCycle() {
  if (cycleRunning) {
    return;
  }

  cycleRunning = true;
  try {
    if (Date.now() - lastMetricsCleanupAt >= 24 * 60 * 60 * 1000) {
      const cleanupBefore = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
      const deleted = await prisma.metric.deleteMany({
        where: { checkedAt: { lt: cleanupBefore } },
      });
      lastMetricsCleanupAt = Date.now();
      if (deleted.count > 0) {
        console.info(`Removed ${deleted.count} metrics older than 31 days.`);
      }
    }

    const services = await prisma.service.findMany({
      select: {
        id: true,
        name: true,
        url: true,
        userId: true,
        status: true,
      },
    });
    const limit = pLimit(checkConcurrency);
    await Promise.all(
      services.map((service) =>
        limit(() =>
          checkService(service).catch((error: unknown) => {
            console.error(
              `Health check failed for service ${service.id}:`,
              error,
            );
          }),
        ),
      ),
    );
  } catch (error) {
    console.error('Unable to run monitoring cycle:', error);
  } finally {
    cycleRunning = false;
  }
}

export function startScheduler() {
  void runCheckCycle();
  const interval = setInterval(() => {
    void runCheckCycle();
  }, config.CHECK_INTERVAL_MS);
  interval.unref();
  return () => clearInterval(interval);
}

export async function checkServiceNow(serviceId: string) {
  const service = await prisma.service.findUnique({
    where: { id: serviceId },
    select: {
      id: true,
      name: true,
      url: true,
      userId: true,
      status: true,
    },
  });
  if (service) {
    await checkService(service);
  }
}
