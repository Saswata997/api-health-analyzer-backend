import http from "node:http";
import https from "node:https";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import type { UrlValidator } from "../security/url-validator.service";

export type LatencyResult = {
  min: number;
  max: number;
  avg: number;
};

export class LatencyAnalyzer {
  private readonly sampleSize = 5;
  private readonly minRequiredSamples = 2; // Require at least 2 successful samples

  constructor(private readonly urlValidator: UrlValidator) {}

  async analyze(url: URL): Promise<LatencyResult> {
    const samples: number[] = [];

    // Try to collect samples, but don't fail if some requests fail
    for (let index = 0; index < this.sampleSize; index += 1) {
      try {
        samples.push(await this.measureRequest(url));
      } catch (error) {
        logger.warn({ attempt: index + 1, url: url.href, error }, "Latency measurement failed, continuing with other samples");
      }
    }

    // Ensure we have minimum samples for meaningful results
    if (samples.length < this.minRequiredSamples) {
      throw new Error(`Could not collect minimum ${this.minRequiredSamples} latency samples (got ${samples.length})`);
    }

    const min = Math.min(...samples);
    const max = Math.max(...samples);
    const avg = Math.round(samples.reduce((total, sample) => total + sample, 0) / samples.length);

    return { min, max, avg };
  }

  private async measureRequest(url: URL): Promise<number> {
    const startedAt = performance.now();
    const client = url.protocol === "https:" ? https : http;

    return new Promise((resolve, reject) => {
      const request = client.request(
        url,
        {
          method: "GET",
          lookup: this.urlValidator.createSafeLookup(),
          timeout: env.REQUEST_TIMEOUT_MS
        },
        (response) => {
          response.resume();
          response.on("end", () => {
            resolve(Math.round(performance.now() - startedAt));
          });
        }
      );

      request.on("timeout", () => {
        request.destroy(new Error("Latency request timed out"));
      });

      request.on("error", reject);
      request.end();
    });
  }
}
