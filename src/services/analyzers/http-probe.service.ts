import http from "node:http";
import https from "node:https";
import type { Endpoint } from "../../shared/types/endpoint.types";
import type { UrlValidator } from "../security/url-validator.service";

export type HttpProbeResult = {
  statusCode?: number;
  responseTimeMs: number;
  headers: Record<string, string>;
  error?: string;
};

export class HttpProbeService {
  constructor(private readonly urlValidator: UrlValidator) {}

  async probe(endpoint: Endpoint): Promise<HttpProbeResult> {
    const startedAt = performance.now();
    const targetUrl = new URL(endpoint.url);
    const client = targetUrl.protocol === "https:" ? https : http;

    return new Promise((resolve) => {
      const request = client.request(
        targetUrl,
        {
          method: endpoint.method,
          headers: endpoint.headers,
          lookup: this.urlValidator.createSafeLookup(),
          timeout: endpoint.timeoutMs
        },
        (response) => {
          response.resume();
          response.on("end", () => {
            resolve({
              statusCode: response.statusCode,
              responseTimeMs: Math.round(performance.now() - startedAt),
              headers: normalizeHeaders(response.headers)
            });
          });
        }
      );

      request.on("timeout", () => {
        request.destroy(new Error("Request timed out"));
      });

      request.on("error", (error) => {
        resolve({
          responseTimeMs: Math.round(performance.now() - startedAt),
          headers: {},
          error: error.message
        });
      });

      request.end();
    });
  }
}

const normalizeHeaders = (headers: http.IncomingHttpHeaders): Record<string, string> => {
  return Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), Array.isArray(value) ? value.join(", ") : value ?? ""])
  );
};
