import { describe, expect, it } from 'vitest';
import {
  isPublicIp,
  UnsafeMonitorUrlError,
  validatePublicMonitorTarget,
} from './monitor-url.js';

describe('monitor URL validation', () => {
  it('accepts a public HTTPS target when DNS resolves only to public IPs', async () => {
    const { url } = await validatePublicMonitorTarget(
      'https://status.example.com/health',
      async () => [{ address: '93.184.216.34', family: 4 }],
    );

    expect(url.hostname).toBe('status.example.com');
  });

  it.each([
    'file:///etc/passwd',
    'http://user:password@example.com/',
    'http://localhost/',
    'http://127.0.0.1/',
    'http://[::1]/',
    'http://example.com:5432/',
    'https://example.com/#fragment',
  ])('rejects unsafe target %s', async (url) => {
    await expect(
      validatePublicMonitorTarget(url, async () => [
        { address: '93.184.216.34', family: 4 },
      ]),
    ).rejects.toBeInstanceOf(UnsafeMonitorUrlError);
  });

  it('rejects a public hostname if any DNS result is private', async () => {
    await expect(
      validatePublicMonitorTarget('https://rebound.example.com', async () => [
        { address: '93.184.216.34', family: 4 },
        { address: '10.0.0.8', family: 4 },
      ]),
    ).rejects.toBeInstanceOf(UnsafeMonitorUrlError);
  });

  it('classifies common private and reserved addresses as non-public', () => {
    expect(isPublicIp('127.0.0.1')).toBe(false);
    expect(isPublicIp('10.2.3.4')).toBe(false);
    expect(isPublicIp('169.254.169.254')).toBe(false);
    expect(isPublicIp('::1')).toBe(false);
    expect(isPublicIp('2606:4700:4700::1111')).toBe(true);
  });
});
