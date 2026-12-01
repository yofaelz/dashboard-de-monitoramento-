import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';

type ResolvedAddress = {
  address: string;
  family: number;
};

type AddressLookup = (hostname: string) => Promise<ResolvedAddress[]>;
type ValidatedMonitorTarget = {
  url: URL;
  addresses: ResolvedAddress[];
};

const blockedHostSuffixes = [
  '.localhost',
  '.local',
  '.internal',
  '.test',
  '.invalid',
];

export class UnsafeMonitorUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeMonitorUrlError';
  }
}

export function isPublicIp(address: string): boolean {
  try {
    return ipaddr.parse(address).range() === 'unicast';
  } catch {
    return false;
  }
}

async function resolveAllAddresses(
  hostname: string,
): Promise<ResolvedAddress[]> {
  if (isIP(hostname)) {
    return [{ address: hostname, family: isIP(hostname) }];
  }

  return lookup(hostname, { all: true, verbatim: true });
}

export async function validatePublicMonitorTarget(
  rawUrl: string,
  addressLookup: AddressLookup = resolveAllAddresses,
): Promise<ValidatedMonitorTarget> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new UnsafeMonitorUrlError('Enter a valid service URL.');
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new UnsafeMonitorUrlError(
      'Only HTTP and HTTPS service URLs are allowed.',
    );
  }

  if (url.username || url.password || url.hash) {
    throw new UnsafeMonitorUrlError(
      'Service URLs cannot contain credentials or fragments.',
    );
  }

  if (url.port && !['80', '443', '8080', '8443'].includes(url.port)) {
    throw new UnsafeMonitorUrlError(
      'Service URLs must use port 80, 443, 8080 or 8443.',
    );
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname === 'metadata.google.internal' ||
    blockedHostSuffixes.some((suffix) => hostname.endsWith(suffix))
  ) {
    throw new UnsafeMonitorUrlError(
      'Private and local network targets are blocked.',
    );
  }

  const addresses = isIP(hostname)
    ? [{ address: hostname, family: isIP(hostname) }]
    : await addressLookup(hostname).catch(() => {
        throw new UnsafeMonitorUrlError(
          'The service hostname could not be resolved.',
        );
      });

  if (
    addresses.length === 0 ||
    addresses.some(({ address }) => !isPublicIp(address))
  ) {
    throw new UnsafeMonitorUrlError(
      'Private and local network targets are blocked.',
    );
  }

  return { url, addresses };
}

export async function assertPublicMonitorUrl(rawUrl: string): Promise<URL> {
  const { url } = await validatePublicMonitorTarget(rawUrl);
  return url;
}

export async function resolvePublicMonitorAddress(
  hostname: string,
): Promise<ResolvedAddress> {
  const addresses = await resolveAllAddresses(hostname);
  if (
    addresses.length === 0 ||
    addresses.some(({ address }) => !isPublicIp(address))
  ) {
    throw new UnsafeMonitorUrlError(
      'Private and local network targets are blocked.',
    );
  }
  return addresses[0]!;
}
