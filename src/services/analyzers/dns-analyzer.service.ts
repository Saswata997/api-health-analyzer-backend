import { promises as dns } from "node:dns";
import type { LookupAddress } from "node:dns";
import type { UrlValidator } from "../security/url-validator.service";

export type DNSAnalyzerResult = {
  ipAddress: string;
  ipVersion: 4 | 6;
  dnsLookupTime: number;
};

export class DNSAnalyzer {
  constructor(private readonly urlValidator: UrlValidator) {}

  async analyze(url: URL): Promise<DNSAnalyzerResult> {
    const startedAt = performance.now();

    try {
      // Use promise-based DNS lookup with timeout
      const addresses = await Promise.race([
        dns.lookup(url.hostname, { all: true }),
        new Promise<LookupAddress[]>((_, reject) =>
          setTimeout(() => reject(new Error("DNS lookup timed out")), 10_000)
        )
      ]);

      const firstAddress = Array.isArray(addresses) ? addresses[0] : addresses;

      if (!firstAddress) {
        throw new Error("DNS lookup did not return an address");
      }

      return {
        ipAddress: firstAddress.address,
        ipVersion: firstAddress.family as 4 | 6,
        dnsLookupTime: Math.round(performance.now() - startedAt)
      };
    } catch (error) {
      throw error instanceof Error ? error : new Error(String(error));
    }
  }
}
