import { describe, expect, it } from "vitest";
import { claimScan, LIMITS, scanGate, type Counters } from "./limits";

const memory = (): Counters => {
  const values = new Map<string, number>();
  return {
    get: async (k) => values.get(k) ?? 0,
    incr: async (k) => {
      values.set(k, (values.get(k) ?? 0) + 1);
      return values.get(k)!;
    },
  };
};
const today = new Date("2026-12-13T10:00:00Z");

describe("Scan limits", () => {
  it("allows 10 Scans per device per day, then closes until tomorrow", async () => {
    const counters = memory();
    for (let i = 0; i < LIMITS.device; i++) expect((await claimScan(counters, "1.1.1.1", "phone", today)).open).toBe(true);
    expect(await claimScan(counters, "1.1.1.1", "phone", today)).toMatchObject({ open: false, reason: "device" });
    expect(await scanGate(counters, "1.1.1.1", "phone", today)).toMatchObject({ open: false, reason: "device" });
    expect((await scanGate(counters, "1.1.1.1", "phone", new Date("2026-12-14T10:00:00Z"))).open).toBe(true);
    expect((await scanGate(counters, "1.1.1.1", "laptop", today)).open).toBe(true);
  });

  it("limits a shared network to 30 Scans across its devices", async () => {
    const counters = memory();
    for (let i = 0; i < LIMITS.ip; i++) expect((await claimScan(counters, "2.2.2.2", `device-${i}`, today)).open).toBe(true);
    expect(await claimScan(counters, "2.2.2.2", "new-device", today)).toMatchObject({ open: false, reason: "ip" });
  });

  it("closes Scanning for everyone once the global daily cap is reached", async () => {
    const counters = memory();
    for (let i = 0; i < LIMITS.global; i++) await claimScan(counters, `ip-${i}`, `device-${i}`, today);
    expect(await scanGate(counters, "fresh-ip", "fresh-device", today)).toMatchObject({ open: false, reason: "global" });
  });
});
