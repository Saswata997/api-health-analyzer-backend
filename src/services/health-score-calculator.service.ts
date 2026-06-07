import type { CacheAnalysisResult } from "./analyzers/cache-header-analyzer.service";
import type { CompressionAnalysisResult } from "./analyzers/compression-analyzer.service";
import type { LatencyResult } from "./analyzers/latency-analyzer.service";
import type { RateLimitAnalysisResult } from "./analyzers/rate-limit-analyzer.service";
import type { RedirectAnalyzerResult } from "./analyzers/redirect-analyzer.service";
import type { SecurityHeaderAnalysisResult } from "./analyzers/security-header-analyzer.service";
import type { SSLAnalyzerResult } from "./analyzers/ssl-analyzer.service";
import type { StatusCodeResult } from "./analyzers/status-code-analyzer.service";

export type HealthScoreInput = {
  latency: LatencyResult;
  statusCode: StatusCodeResult;
  securityHeaders: SecurityHeaderAnalysisResult;
  ssl: SSLAnalyzerResult | null;
  cache: CacheAnalysisResult;
  compression: CompressionAnalysisResult;
  rateLimit: RateLimitAnalysisResult;
  redirects: RedirectAnalyzerResult;
};

export type HealthScoreResult = {
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
};

const weights = {
  latency: 0.25,
  status: 0.25,
  security: 0.2,
  ssl: 0.1,
  cache: 0.05,
  compression: 0.05,
  rateLimit: 0.05,
  redirects: 0.05
} as const;

export class HealthScoreCalculator {
  calculate(input: HealthScoreInput): HealthScoreResult {
    const score = Math.round(
      latencyScore(input.latency.avg) * weights.latency +
        statusScore(input.statusCode) * weights.status +
        input.securityHeaders.score * weights.security +
        sslScore(input.ssl) * weights.ssl +
        input.cache.cacheScore * weights.cache +
        compressionScore(input.compression) * weights.compression +
        rateLimitScore(input.rateLimit) * weights.rateLimit +
        redirectScore(input.redirects) * weights.redirects
    );

    return {
      score,
      grade: gradeScore(score)
    };
  }
}

const latencyScore = (averageLatencyMs: number): number => {
  if (averageLatencyMs <= 200) {
    return 100;
  }

  if (averageLatencyMs <= 500) {
    return 80;
  }

  if (averageLatencyMs <= 1000) {
    return 60;
  }

  if (averageLatencyMs <= 2000) {
    return 40;
  }

  if (averageLatencyMs <= 5000) {
    return 20;
  }

  return 0;
};

const statusScore = (statusCode: StatusCodeResult): number => {
  if (statusCode.statusCode >= 200 && statusCode.statusCode < 300) {
    return 100;
  }

  if (statusCode.statusCode >= 300 && statusCode.statusCode < 400) {
    return 70;
  }

  if (statusCode.statusCode >= 400 && statusCode.statusCode < 500) {
    return 30;
  }

  return 0;
};

const sslScore = (ssl: SSLAnalyzerResult | null): number => {
  if (!ssl) {
    return 0;
  }

  if (ssl.daysRemaining <= 0) {
    return 0;
  }

  if (ssl.daysRemaining <= 7) {
    return 25;
  }

  if (ssl.daysRemaining <= 30) {
    return 60;
  }

  return 100;
};

const compressionScore = (compression: CompressionAnalysisResult): number => {
  return compression.enabled ? 100 : 0;
};

const rateLimitScore = (rateLimit: RateLimitAnalysisResult): number => {
  return rateLimit.detected ? 100 : 0;
};

const redirectScore = (redirects: RedirectAnalyzerResult): number => {
  if (redirects.redirectCount === 0) {
    return 100;
  }

  if (redirects.redirectCount === 1) {
    return 80;
  }

  if (redirects.redirectCount <= 3) {
    return 60;
  }

  if (redirects.redirectCount <= 5) {
    return 30;
  }

  return 0;
};

const gradeScore = (score: number): HealthScoreResult["grade"] => {
  if (score >= 90) {
    return "A";
  }

  if (score >= 80) {
    return "B";
  }

  if (score >= 70) {
    return "C";
  }

  if (score >= 60) {
    return "D";
  }

  return "F";
};
