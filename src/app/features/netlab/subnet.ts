export interface SubnetResult {
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  netmask: string;
  totalHosts: number;
  usableHosts: number;
}

/** ממיר כתובת IPv4 למספר 32־ביט, או מחזיר null אם הכתובת לא תקינה. */
export function parseIpv4(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = value * 256 + octet;
  }
  return value >>> 0;
}

export function ipv4ToString(value: number): string {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 0xff).join('.');
}

/**
 * מחשב פרטי רשת מ־IP ו־CIDR (0–32).
 * מחזיר null על קלט לא תקין.
 * הערה: ב־/31 וב־/32 אין טווח מארחים רגיל; first/last מוחזרים ככתובת עצמה/הרשת.
 */
export function calculateSubnet(ip: string, cidr: number): SubnetResult | null {
  const ipValue = parseIpv4(ip);
  if (ipValue === null || !Number.isInteger(cidr) || cidr < 0 || cidr > 32) return null;

  const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  const network = (ipValue & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const totalHosts = 2 ** (32 - cidr);
  const usableHosts = cidr >= 31 ? totalHosts : totalHosts - 2;

  return {
    network: ipv4ToString(network),
    broadcast: ipv4ToString(broadcast),
    firstHost: ipv4ToString(cidr >= 31 ? network : network + 1),
    lastHost: ipv4ToString(cidr >= 31 ? broadcast : broadcast - 1),
    netmask: ipv4ToString(mask),
    totalHosts,
    usableHosts,
  };
}
