import { promises as dns } from "node:dns";
import type { DnsResult } from "../../shared/types/health-check.types";

export class DnsLookupService {
  async lookup(hostname: string): Promise<DnsResult> {
    const startedAt = performance.now();

    try {
      const addresses = await dns.lookup(hostname, { all: true });

      return {
        hostname,
        resolvedIps: addresses.map((address) => address.address),
        lookupTimeMs: Math.round(performance.now() - startedAt)
      };
    } catch (error) {
      return {
        hostname,
        resolvedIps: [],
        lookupTimeMs: Math.round(performance.now() - startedAt),
        error: error instanceof Error ? error.message : "DNS lookup failed"
      };
    }
  }
}
