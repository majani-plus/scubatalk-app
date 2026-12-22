import { formatConnectionReport } from '../network';

test('formats a connection report as plain text', () => {
  expect(
    formatConnectionReport(
      {
        host: 'scubaboard.com',
        preferIpv4: true,
        at: '2026-12-22T09:00:00.000Z',
        attempts: [
          { family: 'IPv4', address: '85.215.43.64', tcp: true, tcpMs: 21, tls: true, ms: 80 },
          { family: 'IPv6', address: '2a02:247a:233:1800:1::1', tcp: false, tls: false, ms: 8000, error: 'timed out' },
        ],
      },
      'ios 26.5',
    ),
  ).toBe(
    [
      'ScubaTalk connection test, 2026-12-22T09:00:00.000Z (ios 26.5)',
      'scubaboard.com, Prefer IPv4 on',
      'IPv4 85.215.43.64: TCP ok 21 ms, TLS ok 80 ms',
      'IPv6 2a02:247a:233:1800:1::1: TCP failed 8000 ms (timed out)',
    ].join('\n'),
  );
});

test('says so when DNS found nothing', () => {
  expect(formatConnectionReport({ host: 'scubaboard.com', preferIpv4: false, at: 'x', attempts: [] })).toBe(
    'ScubaTalk connection test, x\nscubaboard.com, Prefer IPv4 off\nNo addresses found',
  );
});
