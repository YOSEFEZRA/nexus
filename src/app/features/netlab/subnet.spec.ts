import { calculateSubnet, parseIpv4 } from './subnet';

describe('calculateSubnet', () => {
  it('calculates a /24 network', () => {
    expect(calculateSubnet('192.168.1.10', 24)).toEqual({
      network: '192.168.1.0',
      broadcast: '192.168.1.255',
      firstHost: '192.168.1.1',
      lastHost: '192.168.1.254',
      netmask: '255.255.255.0',
      totalHosts: 256,
      usableHosts: 254,
    });
  });

  it('calculates a /26 subnet', () => {
    const result = calculateSubnet('10.0.0.100', 26);
    expect(result?.network).toBe('10.0.0.64');
    expect(result?.broadcast).toBe('10.0.0.127');
    expect(result?.usableHosts).toBe(62);
  });

  it('rejects invalid input', () => {
    expect(calculateSubnet('999.1.1.1', 24)).toBeNull();
    expect(calculateSubnet('192.168.1.1', 33)).toBeNull();
    expect(parseIpv4('not-an-ip')).toBeNull();
  });
});
