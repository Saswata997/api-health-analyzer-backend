import http from "node:http";
import https from "node:https";
import { env } from "../../config/env";
import type { HeaderFinding } from "../../shared/types/health-check.types";
import type { UrlValidator } from "../security/url-validator.service";

type RequiredSecurityHeader = {
  key: string;
  label: string;
  recommendation: string;
};

export type SecurityHeaderAnalysisResult = {
  score: number;
  missingHeaders: string[];
  recommendations: string[];
};

const requiredSecurityHeaders: RequiredSecurityHeader[] = [
  {
    key: "strict-transport-security",
    label: "HSTS",
    recommendation: "Add Strict-Transport-Security to enforce HTTPS connections"
  },
  {
    key: "content-security-policy",
    label: "CSP",
    recommendation: "Add Content-Security-Policy to reduce script injection risk"
  },
  {
    key: "x-frame-options",
    label: "X-Frame-Options",
    recommendation: "Add X-Frame-Options to protect against clickjacking"
  },
  {
    key: "x-content-type-options",
    label: "X-Content-Type-Options",
    recommendation: "Add X-Content-Type-Options: nosniff to prevent MIME sniffing"
  }
];

export class SecurityHeaderAnalyzer {
  constructor(private readonly urlValidator: UrlValidator) {}

  analyze(headers: Record<string, string>): HeaderFinding[];
  analyze(url: URL): Promise<SecurityHeaderAnalysisResult>;
  analyze(input: Record<string, string> | URL): HeaderFinding[] | Promise<SecurityHeaderAnalysisResult> {
    if (input instanceof URL) {
      return this.analyzeUrl(input);
    }

    return this.analyzeHeaders(input);
  }

  private analyzeHeaders(headers: Record<string, string>): HeaderFinding[] {
    return requiredSecurityHeaders.map((header) => ({
      headerName: header.key,
      present: Boolean(headers[header.key]),
      value: headers[header.key],
      severity: headers[header.key] ? "info" : "medium",
      recommendation: headers[header.key] ? undefined : header.recommendation
    }));
  }

  private async analyzeUrl(url: URL): Promise<SecurityHeaderAnalysisResult> {
    const headers = await this.fetchHeaders(url);
    const missingHeaders = requiredSecurityHeaders
      .filter((header) => !headers[header.key])
      .map((header) => header.label);
    const recommendations = requiredSecurityHeaders
      .filter((header) => !headers[header.key])
      .map((header) => header.recommendation);
    const presentHeaderCount = requiredSecurityHeaders.length - missingHeaders.length;
    const score = Math.round((presentHeaderCount / requiredSecurityHeaders.length) * 100);

    return {
      score,
      missingHeaders,
      recommendations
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
        request.destroy(new Error("Security header request timed out"));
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
