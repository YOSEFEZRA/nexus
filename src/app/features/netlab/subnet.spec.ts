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

import {
  binaryBits,
  checkSubnetPractice,
  explainSubnet,
  randomSubnetPractice,
  toBinaryString,
} from './subnet';

/** RNG דטרמיניסטי לבדיקות. */
function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe('explainSubnet', () => {
  it('מסביר /26 עם ביטי רשת/מארח וגודל בלוק', () => {
    const ex = explainSubnet('10.0.0.100', 26);
    expect(ex).not.toBeNull();
    expect(ex!.hostBits).toBe(6);
    expect(ex!.blockSize).toBe(64);
    expect(ex!.interestingOctet).toBe(4);
    expect(ex!.result.network).toBe('10.0.0.64');
    expect(ex!.result.broadcast).toBe('10.0.0.127');
    expect(ex!.ipBits).toHaveLength(32);
    expect(ex!.ipBits.filter((b) => b.isNetwork)).toHaveLength(26);
    expect(ex!.ipBits.filter((b) => !b.isNetwork)).toHaveLength(6);
    expect(ex!.steps.length).toBeGreaterThanOrEqual(5);
    expect(ex!.steps.join(' ')).toContain('10.0.0.64');
  });

  it('ב־/24 אין אוקטטה מעניינת', () => {
    const ex = explainSubnet('192.168.1.10', 24);
    expect(ex!.interestingOctet).toBeNull();
    expect(ex!.hostBits).toBe(8);
    expect(toBinaryString(0xc0a8010a)).toBe('11000000.10101000.00000001.00001010');
    expect(binaryBits(0xffffffff, 24).every((b) => b.bit === '1')).toBe(true);
  });

  it('מטפל ב־/31 וב־/32 בלי טווח מארחים רגיל', () => {
    expect(explainSubnet('10.0.0.1', 32)!.steps.join(' ')).toContain('מכשיר יחיד');
    expect(explainSubnet('10.0.0.0', 31)!.result.usableHosts).toBe(2);
    expect(explainSubnet('bad', 24)).toBeNull();
  });
});

describe('תרגול Subnetting', () => {
  it('מייצר שאלה תקינה עם תשובות עקביות', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const p = randomSubnetPractice(seededRng(seed));
      const expected = calculateSubnet(p.ip, p.cidr);
      expect(expected).not.toBeNull();
      expect(p.expected.network).toBe(expected!.network);
      expect(p.expected.broadcast).toBe(expected!.broadcast);
      expect(p.expected.usableHosts).toBe(expected!.usableHosts);
    }
  });

  it('בודק תשובות וסופר נכונות', () => {
    const p = randomSubnetPractice(seededRng(7));
    const allRight = checkSubnetPractice(p, {
      network: ` ${p.expected.network} `,
      broadcast: p.expected.broadcast,
      usableHosts: String(p.expected.usableHosts),
    });
    expect(allRight.correctCount).toBe(3);
    const oneRight = checkSubnetPractice(p, {
      network: p.expected.network,
      broadcast: '1.2.3.4',
      usableHosts: '999',
    });
    expect(oneRight).toMatchObject({ networkOk: true, broadcastOk: false, hostsOk: false, correctCount: 1 });
  });
});
