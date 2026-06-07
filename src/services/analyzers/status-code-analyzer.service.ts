import http from "node:http";
import https from "node:https";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import type { UrlValidator } from "../security/url-validator.service";

export type StatusCodeCategory = "Healthy" | "Redirect" | "Client Error" | "Server Error" | "Unknown";

export type StatusCodeResult = {
  statusCode: number;
  category: StatusCodeCategory;
  success: boolean;
};

export class StatusCodeAnalyzer {
  constructor(private readonly urlValidator: UrlValidator) {}

  async analyze(url: URL): Promise<StatusCodeResult> {
    const statusCode = await this.fetchStatusCode(url);

    return {
      statusCode,
      category: categorizeStatusCode(statusCode),
      success: statusCode >= 200 && statusCode < 300
    };
  }

  private async fetchStatusCode(url: URL): Promise<number> {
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
            if (!response.statusCode) {
              reject(new Error("Response did not include a status code"));
              return;
            }

            resolve(response.statusCode);
          });
        }
      );

      request.on("timeout", () => {
        request.destroy(new Error("Status code request timed out"));
      });

      request.on("error", reject);
      request.end();
    });
  }
}

const categorizeStatusCode = (statusCode: number): StatusCodeCategory => {
  if (statusCode >= 200 && statusCode < 300) {
    return "Healthy";
  }

  if (statusCode >= 300 && statusCode < 400) {
    return "Redirect";
  }

  if (statusCode >= 400 && statusCode < 500) {
    return "Client Error";
  }

  if (statusCode >= 500 && statusCode < 600) {
    return "Server Error";
  }

  logger.warn({ statusCode }, "Unexpected status code received");
  return "Unknown";
};
