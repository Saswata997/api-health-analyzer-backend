import http from "node:http";
import https from "node:https";
import { env } from "../../config/env";
import type { RateLimitResult } from "../../shared/types/health-check.types";
import type { UrlValidator } from "../security/url-validator.service";

export type RateLimitAnalysisResult = {
  detected: boolean;
  limit?: number;
  remaining?: number;
};

const rateLimitHeaders = [
  "ratelimit-limit",
  "ratelimit-remaining",
  "ratelimit-reset",
  "x-ratelimit-limit",
  "x-ratelimit-remaining",
  "x-ratelimit-reset",
  "retry-after"
] as const;

export class RateLimitAnalyzer {
  constructor(private readonly urlValidator: UrlValidator) {}

  analyze(headers: Record<string, string>): RateLimitResult;
  analyze(url: URL): Promise<RateLimitAnalysisResult>;
  analyze(input: Record<string, string> | URL): RateLimitResult | Promise<RateLimitAnalysisResult> {
    if (input instanceof URL) {
      return this.analyzeUrl(input);
    }

    return this.analyzeHeaders(input);
  }

  private analyzeHeaders(headers: Record<string, string>): RateLimitResult {
    const sourceHeaders = Object.fromEntries(
      rateLimitHeaders.filter((header) => headers[header]).map((header) => [header, headers[header]])
    );

    const limit = headers["ratelimit-limit"] ?? headers["x-ratelimit-limit"];
    const remaining = headers["ratelimit-remaining"] ?? headers["x-ratelimit-remaining"];
    const reset = headers["ratelimit-reset"] ?? headers["x-ratelimit-reset"];

    return {
      detected: Object.keys(sourceHeaders).length > 0,
      limit: limit ? Number(limit) : undefined,
      remaining: remaining ? Number(remaining) : undefined,
      resetAt: reset ? parseResetHeader(reset) : undefined,
      sourceHeaders
    };
  }

  private async analyzeUrl(url: URL): Promise<RateLimitAnalysisResult> {
    const headers = await this.fetchHeaders(url);
    const result = this.analyzeHeaders(headers);

    return {
      detected: result.detected || Boolean(headers["retry-after"]),
      limit: result.limit,
      remaining: result.remaining
    };
  }

  private async fetchHeaders(url: URL): Promise<Record<string, string>> {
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
            resolve(normalizeHeaders(response.headers));
          });
        }
      );

      request.on("timeout", () => {
        request.destroy(new Error("Rate limit request timed out"));
      });

      request.on("error", reject);
      request.end();
    });
  }
}

const parseResetHeader = (value: string): Date | undefined => {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return undefined;
  }

  return new Date(numericValue > 10_000_000_000 ? numericValue : numericValue * 1000);
};

const normalizeHeaders = (headers: http.IncomingHttpHeaders): Record<string, string> => {
  return Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), Array.isArray(value) ? value.join(", ") : value ?? ""])
  );
};
