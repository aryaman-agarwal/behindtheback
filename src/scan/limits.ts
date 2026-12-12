/** Daily Scan limits (slice 8): per device, per IP, and a global cap that bounds Gemini spend. */
export const LIMITS = {
  device: 10,
  ip: 30,
  global: Number(process.env.SCAN_DAILY_CAP ?? 300),
};

export type Gate =
  | { open: true }
  | { open: false; reason: "device" | "ip" | "global"; message: string };

/** Just the counter operations the limits need, so tests can use an in-memory fake. */
export interface Counters {
  get(key: string): Promise<number>;
  incr(key: string, ttlSeconds: number): Promise<number>;
}

const MESSAGES = {
  device: "You've had your 10 Scans for today. Come back tomorrow for more.",
  ip: "This network has used its Scans for today. Come back tomorrow for more.",
  global: "We've hit today's Scan limit. Come back tomorrow, and look around the Showcase in the meantime.",
} as const;

const day = (now: Date) => now.toISOString().slice(0, 10);
const keys = (ip: string, device: string, now: Date) => ({
  global: `limit:global:${day(now)}`,
  ip: `limit:ip:${ip}:${day(now)}`,
  device: `limit:device:${device}:${day(now)}`,
});
const TTL = 60 * 60 * 26;

/** Can this device start a Scan right now? Read-only, for showing the right screen before any photos are taken. */
export async function scanGate(counters: Counters, ip: string, device: string, now = new Date()): Promise<Gate> {
  const k = keys(ip, device, now);
  const [global, byIp, byDevice] = await Promise.all([counters.get(k.global), counters.get(k.ip), counters.get(k.device)]);
  return verdict(global, byIp, byDevice);
}

/** Count a Scan against every limit, and say whether it may go ahead. */
export async function claimScan(counters: Counters, ip: string, device: string, now = new Date()): Promise<Gate> {
  const k = keys(ip, device, now);
  const [byDevice, byIp, global] = await Promise.all([
    counters.incr(k.device, TTL),
    counters.incr(k.ip, TTL),
    counters.incr(k.global, TTL),
  ]);
  return verdict(global, byIp, byDevice, 1);
}

function verdict(global: number, byIp: number, byDevice: number, claimed = 0): Gate {
  // After a claim the counts include this Scan, so the limit itself is still allowed.
  const over = (count: number, limit: number) => count - claimed >= limit;
  if (over(global, LIMITS.global)) return { open: false, reason: "global", message: MESSAGES.global };
  if (over(byDevice, LIMITS.device)) return { open: false, reason: "device", message: MESSAGES.device };
  if (over(byIp, LIMITS.ip)) return { open: false, reason: "ip", message: MESSAGES.ip };
  return { open: true };
}
