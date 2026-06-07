import http from "node:http";
import https from "node:https";
import { env } from "../../config/env";
import type { CompressionResult } from "../../shared/types/health-check.types";
import type { UrlValidator } from "../security/url-validator.service";

type SupportedCompressionType = "gzip" | "br" | "deflate";

export type CompressionAnalysisResult = {
  enabled: boolean;
  type: SupportedCompressionType | null;
};

export class CompressionAnalyzer {
  constructor(private readonly urlValidator: UrlValidator) {}

  analyze(headers: Record<string, string>): CompressionResult;
  analyze(url: URL): Promise<CompressionAnalysisResult>;
  analyze(input: Record<string, string> | URL): CompressionResult | Promise<CompressionAnalysisResult> {
    if (input instanceof URL) {
      return this.analyzeUrl(input);
    }

    return this.analyzeHeaders(input);
  }

  private analyzeHeaders(headers: Record<string, string>): CompressionResult {
    const contentEncoding = headers["content-encoding"];

    return {
      enabled: Boolean(contentEncoding),
      algorithm: contentEncoding,
      contentEncoding
    };
  }

  private async analyzeUrl(url: URL): Promise<CompressionAnalysisResult> {
    const headers = await this.fetchHeaders(url);
    const contentEncoding = headers["content-encoding"]?.toLowerCase();
    const type = detectCompressionType(contentEncoding);

    return {
      enabled: Boolean(type),
      type
    };
  }

  private async fetchHeaders(url: URL): Promise<Record<string, string>> {
    const client = url.protocol === "https:" ? https : http;

    return new Promise((resolve, reject) => {
      const request = client.request(
        url,
        {
          method: "GET",
          headers: {
            "accept-encoding": "gzip, br, deflate"
          },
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
        request.destroy(new Error("Compression request timed out"));
      });

      request.on("error", reject);
      request.end();
    });
  }
}

const detectCompressionType = (contentEncoding?: string): SupportedCompressionType | null => {
  if (!contentEncoding) {
    return null;
  }

  if (contentEncoding.includes("br")) {
    return "br";
  }

  if (contentEncoding.includes("gzip")) {
    return "gzip";
  }

  if (contentEncoding.includes("deflate")) {
    return "deflate";
  }

  return null;
};

const normalizeHeaders = (headers: http.IncomingHttpHeaders): Record<string, string> => {
  return Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), Array.isArray(value) ? value.join(", ") : value ?? ""])
  );
};
