import { describe, expect, it } from 'vitest';
import { isLocalOrigin, isLoopbackAddress, isTrustedLocalSocket } from './local-pairing';

describe('local-pairing trust verification', () => {
  it('recognizes IPv4, IPv6, and IPv4-mapped loopback addresses only', () => {
    expect(isLoopbackAddress('127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('::1')).toBe(true);
    expect(isLoopbackAddress('::ffff:127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('192.168.1.42')).toBe(false);
    expect(isLoopbackAddress('::ffff:192.168.1.42')).toBe(false);
    expect(isLoopbackAddress(undefined)).toBe(false);
  });

  it('accepts only http/https localhost or loopback origins', () => {
    expect(isLocalOrigin('http://localhost:5173')).toBe(true);
    expect(isLocalOrigin('http://127.0.0.1:3000')).toBe(true);
    expect(isLocalOrigin('https://[::1]:3000')).toBe(true);
    expect(isLocalOrigin('https://evil.example')).toBe(false);
    expect(isLocalOrigin('https://192.168.1.10:3000')).toBe(false);
    expect(isLocalOrigin('file://localhost')).toBe(false);
    expect(isLocalOrigin(undefined)).toBe(false);
  });

  it('trusts local desktop browser sockets and rejects remote, cross-origin, or proxied sockets', () => {
    expect(isTrustedLocalSocket({
      socket: { remoteAddress: '127.0.0.1' } as never,
      headers: { origin: 'http://localhost:5173' },
    })).toBe(true);

    expect(isTrustedLocalSocket({
      socket: { remoteAddress: '::ffff:127.0.0.1' } as never,
      headers: { origin: 'https://127.0.0.1:3000', 'x-forwarded-for': '127.0.0.1' },
    })).toBe(true);

    // Cross-site WebSocket hijacking attempt from external page
    expect(isTrustedLocalSocket({
      socket: { remoteAddress: '127.0.0.1' } as never,
      headers: { origin: 'https://attacker.com' },
    })).toBe(false);

    // Missing Origin header
    expect(isTrustedLocalSocket({
      socket: { remoteAddress: '127.0.0.1' } as never,
      headers: {},
    })).toBe(false);

    // LAN phone or remote device
    expect(isTrustedLocalSocket({
      socket: { remoteAddress: '192.168.1.88' } as never,
      headers: { origin: 'https://192.168.1.10:3000' },
    })).toBe(false);

    // Reverse proxy forwarding a remote client through localhost
    expect(isTrustedLocalSocket({
      socket: { remoteAddress: '127.0.0.1' } as never,
      headers: { origin: 'http://localhost:3000', 'x-forwarded-for': '203.0.113.9, 127.0.0.1' },
    })).toBe(false);

    expect(isTrustedLocalSocket({
      socket: { remoteAddress: '127.0.0.1' } as never,
      headers: { origin: 'http://localhost:3000', forwarded: 'for=203.0.113.9' },
    })).toBe(false);

    expect(isTrustedLocalSocket(undefined)).toBe(false);
  });
});
