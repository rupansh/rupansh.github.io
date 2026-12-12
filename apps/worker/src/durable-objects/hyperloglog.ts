export const HLL_PRECISION = 12;
export const HLL_REGISTERS = 1 << HLL_PRECISION; // 4096 bytes (4 KiB fixed storage)
const HLL_INDEX_MASK = BigInt(HLL_REGISTERS - 1);
const HLL_VALUE_BITS = 64 - HLL_PRECISION; // 52 bits
const HLL_VALUE_MASK = (1n << BigInt(HLL_VALUE_BITS)) - 1n;
const ALPHA_M = 0.7213 / (1 + 1.079 / HLL_REGISTERS);

const TEXT_ENCODER = new TextEncoder();

export function createRegisters(): Uint8Array {
  return new Uint8Array(HLL_REGISTERS);
}

/**
 * Inserts a 64-bit uniformly distributed hash into the HyperLogLog register array.
 * Returns true only when a register value strictly increases.
 */
export function addHash64(registers: Uint8Array, hash: bigint): boolean {
  const index = Number((hash >> BigInt(HLL_VALUE_BITS)) & HLL_INDEX_MASK);
  const w = hash & HLL_VALUE_MASK;

  // Count leading zeros across the remaining 52 bits (20 high + 32 low).
  const hi = Number((w >> 32n) & 0xfffffn);
  const leadingZeros = hi !== 0 ? Math.clz32(hi) - 12 : 20 + Math.clz32(Number(w & 0xffffffffn));
  const rho = leadingZeros + 1; // range 1..53

  if (rho > (registers[index] ?? 0)) {
    registers[index] = rho;
    return true;
  }
  return false;
}

/**
 * Estimates unique cardinality using HyperLogLog with LinearCounting small-range correction.
 * Standard error ~1.62% at large scale and near-exact for small counts.
 */
export function estimateCardinality(registers: Uint8Array): number {
  let harmonicSum = 0;
  let zeroRegisters = 0;

  for (let i = 0; i < HLL_REGISTERS; i++) {
    const val = registers[i] ?? 0;
    if (val === 0) {
      zeroRegisters++;
      harmonicSum += 1;
    } else {
      harmonicSum += 2 ** -val;
    }
  }

  const rawEstimate = (ALPHA_M * HLL_REGISTERS * HLL_REGISTERS) / harmonicSum;

  if (rawEstimate <= 2.5 * HLL_REGISTERS && zeroRegisters > 0) {
    return Math.round(HLL_REGISTERS * Math.log(HLL_REGISTERS / zeroRegisters));
  }

  return Math.round(rawEstimate);
}

export async function hashVisitorKey(salt: Uint8Array, key: string): Promise<bigint> {
  const keyBytes = TEXT_ENCODER.encode(key);
  const payload = new Uint8Array(salt.byteLength + keyBytes.byteLength);
  payload.set(salt, 0);
  payload.set(keyBytes, salt.byteLength);

  const digest = await crypto.subtle.digest("SHA-256", payload);
  return new DataView(digest).getBigUint64(0, false);
}

/**
 * Normalizes IPv6 addresses to their /64 prefix so SLAAC temporary address
 * rotation on a single client does not inflate the unique visitor count.
 */
export function normalizeIp(rawIp: string): string {
  const ip = rawIp.trim().split("%")[0] ?? "";
  if (!ip.includes(":")) {
    return ip;
  }

  // Handle IPv4-mapped IPv6 like ::ffff:203.0.113.10
  const lastColon = ip.lastIndexOf(":");
  if (ip.slice(lastColon + 1).includes(".")) {
    const v4 = ip.slice(lastColon + 1);
    if (ip.toLowerCase().startsWith("::ffff:")) {
      return v4;
    }
  }

  const [headPart = "", tailPart] = ip.split("::");
  const head = headPart ? headPart.split(":") : [];
  const tail = tailPart ? tailPart.split(":") : [];
  const missing = tailPart !== undefined ? Math.max(0, 8 - head.length - tail.length) : 0;
  const full = [...head, ...Array<string>(missing).fill("0"), ...tail];

  return full
    .slice(0, 4)
    .map((group) => group.toLowerCase().padStart(4, "0"))
    .join(":");
}

export function extractVisitorFingerprint(request: Request): string {
  const ip = request.headers.get("CF-Connecting-IP");
  const ua = (request.headers.get("User-Agent") ?? "").trim().slice(0, 200);

  if (ip) {
    return `ip:${normalizeIp(ip)}|ua:${ua}`;
  }

  const fallbackId = request.headers.get("X-Visitor-Id")?.trim().slice(0, 128);
  if (fallbackId) {
    return `id:${fallbackId}`;
  }

  return `local|ua:${ua}`;
}
