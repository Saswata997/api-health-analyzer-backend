import http from "node:http";
import https from "node:https";
import { env } from "../../config/env";
import type { HeaderFinding } from "../../shared/types/health-check.types";
import type { UrlValidator } from "../security/url-validator.service";

type RequiredCacheHeader = {
  key: string;
  label: string;
  recommendation: string;
};

export type CacheAnalysisResult = {
  cacheScore: number;
  recommendations: string[];
};

const cacheHeaders: RequiredCacheHeader[] = [
  {
    key: "cache-control",
    label: "Cache-Control",
    recommendation: "Add Cache-Control to define browser and intermediary caching behavior"
  },
  {
    key: "etag",
    label: "ETag",
    recommendation: "Add ETag to support efficient conditional requests"
  },
  {
    key: "expires",
    label: "Expires",
    recommendation: "Add Expires when a fixed cache expiry is useful for this endpoint"
  },
  {
    key: "last-modified",
    label: "Last-Modified",
    recommendation: "Add Last-Modified to help clients validate cached responses"
  }
];

export class CacheHeaderAnalyzer {
  constructor(private readonly urlValidator: UrlValidator) {}

  analyze(headers: Record<string, string>): HeaderFinding[];
  analyze(url: URL): Promise<CacheAnalysisResult>;
  analyze(input: Record<string, string> | URL): HeaderFinding[] | Promise<CacheAnalysisResult> {
    if (input instanceof URL) {
      return this.analyzeUrl(input);
    }

    return this.analyzeHeaders(input);
  }

  private analyzeHeaders(headers: Record<string, string>): HeaderFinding[] {
    return cacheHeaders.map((header) => ({
      headerName: header.key,
      present: Boolean(headers[header.key]),
      value: headers[header.key],
      severity: headers[header.key] ? "info" : "low",
      recommendation: headers[header.key] ? undefined : header.recommendation
    }));
  }

  private async analyzeUrl(url: URL): Promise<CacheAnalysisResult> {
    const headers = await this.fetchHeaders(url);
    const missingHeaders = cacheHeaders.filter((header) => !headers[header.key]);
    const presentHeaderCount = cacheHeaders.length - missingHeaders.length;
    const cacheScore = Math.round((presentHeaderCount / cacheHeaders.length) * 100);

    return {
      cacheScore,
      recommendations: missingHeaders.map((header) => header.recommendation)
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
        request.destroy(new Error("Cache header request timed out"));
      });

      request.on("error", reject);
      request.end();
    });
  }
}

const normalizeHeaders = (headers: http.IncomingHttpHeaders): Record<string, string> => {
  return Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), Array.isArray(value) ? value.join(", ") : value ?? ""])
  );
};
