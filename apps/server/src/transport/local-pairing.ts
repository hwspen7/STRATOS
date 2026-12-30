import type { IncomingMessage } from 'node:http';

const LOOPBACK_IPV4 = /^127\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

export function isLoopbackAddress(address: string | undefined): boolean {
  if (!address) return false;
  const normalized = address.trim().toLowerCase();
  if (normalized === '::1') return true;
  if (LOOPBACK_IPV4.test(normalized)) return true;
  if (normalized.startsWith('::ffff:')) {
    return LOOPBACK_IPV4.test(normalized.slice(7));
  }
  return false;
}

export function isLocalOrigin(originHeader: string | string[] | undefined): boolean {
  const raw = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '[::1]' || host === '::1' || LOOPBACK_IPV4.test(host);
  } catch {
    return false;
  }
}

export function isTrustedLocalSocket(request: Pick<IncomingMessage, 'headers' | 'socket'> | undefined): boolean {
  if (!request) return false;
  if (!isLoopbackAddress(request.socket?.remoteAddress)) return false;

  const headers = request.headers ?? {};
  if (headers.forwarded) return false;
  const xff = headers['x-forwarded-for'];
  if (xff !== undefined) {
    const values = (Array.isArray(xff) ? xff.join(',') : xff)
      .split(',')
      .map(entry => entry.trim())
      .filter(Boolean);
    if (values.length === 0 || !values.every(isLoopbackAddress)) return false;
  }

  return isLocalOrigin(headers.origin);
}
