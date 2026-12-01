import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { isIP } from 'node:net';
import {
  UnsafeMonitorUrlError,
  validatePublicMonitorTarget,
} from '../security/monitor-url.js';

export type CheckResult = {
  available: boolean;
  responseTimeMs: number;
  httpStatus: number | null;
  error: string | null;
};

export async function checkUrl(
  rawUrl: string,
  timeoutMs: number,
): Promise<CheckResult> {
  const { url, addresses } = await validatePublicMonitorTarget(rawUrl);
  const address = addresses[0];
  if (!address) {
    throw new UnsafeMonitorUrlError(
      'The service hostname has no public address.',
    );
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  const startedAt = performance.now();
  let resolveResult!: (result: CheckResult) => void;
  let rejectResult!: (error: Error) => void;
  const resultPromise = new Promise<CheckResult>((resolve, reject) => {
    resolveResult = resolve;
    rejectResult = reject;
  });

  const request = (url.protocol === 'https:' ? httpsRequest : httpRequest)(
    {
      hostname: address.address,
      family: address.family,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: `${url.pathname}${url.search}`,
      method: 'GET',
      headers: {
        accept: '*/*',
        host: url.host,
        'user-agent': 'PulseWatch-Monitor/1.0',
      },
      ...(url.protocol === 'https:' && !isIP(hostname)
        ? { servername: hostname }
        : {}),
    },
    (response) => {
      const responseTimeMs = Math.max(
        1,
        Math.round(performance.now() - startedAt),
      );
      const httpStatus = response.statusCode ?? null;
      response.destroy();
      resolveResult({
        available: httpStatus !== null && httpStatus >= 200 && httpStatus < 400,
        responseTimeMs,
        httpStatus,
        error:
          httpStatus !== null && httpStatus >= 400
            ? `Service returned HTTP ${httpStatus}.`
            : null,
      });
    },
  );

  request.setTimeout(timeoutMs, () => {
    request.destroy(new Error('Health check timed out.'));
  });
  request.once('error', (error) => {
    rejectResult(error);
  });
  request.end();

  return resultPromise.catch((error: unknown) => ({
    available: false,
    responseTimeMs: Math.max(1, Math.round(performance.now() - startedAt)),
    httpStatus: null,
    error:
      error instanceof Error
        ? error.message.slice(0, 500)
        : 'Health check failed.',
  }));
}
