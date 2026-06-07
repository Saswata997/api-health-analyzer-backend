import http from "node:http";
import https from "node:https";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import { ErrorCodes } from "../../shared/errors/error-codes";
import type { UrlValidator } from "../security/url-validator.service";

export type RedirectAnalyzerResult = {
  redirectCount: number;
  redirectChain: string[];
};

type RedirectProbeResult = {
  statusCode?: number;
  location?: string;
};

const redirectStatusCodes = new Set([301, 302, 303, 307, 308]);
const maxRedirects = 10;

export class RedirectAnalyzer {
  constructor(private readonly urlValidator: UrlValidator) {}

  async analyze(url: URL): Promise<RedirectAnalyzerResult> {
    const redirectChain: string[] = [];
    let currentUrl = url;

    for (let redirectCount = 0; redirectCount < maxRedirects; redirectCount += 1) {
      const probe = await this.probe(currentUrl);

      if (!probe.statusCode || !redirectStatusCodes.has(probe.statusCode) || !probe.location) {
        return {
          redirectCount: redirectChain.length,
          redirectChain
        };
      }

      const nextUrl = await this.resolveRedirectUrl(currentUrl, probe.location);
      redirectChain.push(nextUrl.toString());
      currentUrl = nextUrl;
    }

    throw new AppError("Maximum redirect depth exceeded", 400, ErrorCodes.UNSUPPORTED_URL);
  }

  private async resolveRedirectUrl(currentUrl: URL, location: string): Promise<URL> {
    try {
      const redirectUrl = new URL(location, currentUrl);
      return this.urlValidator.validate(redirectUrl.toString());
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError("Redirect location was invalid", 400, ErrorCodes.UNSUPPORTED_URL);
    }
  }

  private async probe(url: URL): Promise<RedirectProbeResult> {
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
            resolve({
              statusCode: response.statusCode,
              location: response.headers.location
            });
          });
        }
      );

      request.on("timeout", () => {
        request.destroy(new Error("Redirect request timed out"));
      });

      request.on("error", reject);
      request.end();
    });
  }
}
