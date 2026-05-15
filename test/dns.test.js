import { jest } from '@jest/globals';

// 1. Mock the dns/promises module BEFORE importing the service
jest.unstable_mockModule('dns/promises', () => ({
  default: {
    resolveMx: jest.fn(),
    setServers: jest.fn()
  }
}));

// Now import the service and the mocked dns
const { getMxRecords } = await import('../src/services/dnsLookup.js');
const dns = (await import('dns/promises')).default;

describe('DNS Lookup Service (Mocked)', () => {
  beforeEach(() => {
    // Clear mock data between tests
    jest.clearAllMocks();
  });

  test('should return successful records when DNS finds them', async () => {
    // Tell the mock what to return for THIS test
    dns.resolveMx.mockResolvedValue([
      { exchange: 'mx1.gmail.com', priority: 10 },
      { exchange: 'mx2.gmail.com', priority: 20 }
    ]);

    const result = await getMxRecords('gmail.com');

    expect(result.success).toBe(true);
    expect(result.records).toEqual(['mx1.gmail.com', 'mx2.gmail.com']);
    expect(result.conclusive).toBe(true);
  });

  test('should return conclusive: true when domain is not found (ENOTFOUND)', async () => {
    const error = new Error('queryMx ENOTFOUND fake.com');
    error.code = 'ENOTFOUND';
    dns.resolveMx.mockRejectedValue(error);

    const result = await getMxRecords('fake.com');

    expect(result.success).toBe(false);
    expect(result.conclusive).toBe(true); // Definitive answer: domain doesn't exist
    expect(result.error).toBe('ENOTFOUND');
  });

  test('should return conclusive: false when DNS server fails (ESERVFAIL)', async () => {
    const error = new Error('queryMx ESERVFAIL');
    error.code = 'ESERVFAIL';
    dns.resolveMx.mockRejectedValue(error);

    const result = await getMxRecords('gmail.com');

    expect(result.success).toBe(false);
    expect(result.conclusive).toBe(false); // Inconclusive: server problem, not domain problem
    expect(result.subresult).toBe('dns_server_error');
  });
});
