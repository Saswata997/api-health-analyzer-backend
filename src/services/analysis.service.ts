import type { CacheAnalysisResult, CacheHeaderAnalyzer } from "./analyzers/cache-header-analyzer.service";
import type { CompressionAnalysisResult, CompressionAnalyzer } from "./analyzers/compression-analyzer.service";
import type { DNSAnalyzer, DNSAnalyzerResult } from "./analyzers/dns-analyzer.service";
import type { LatencyAnalyzer, LatencyResult } from "./analyzers/latency-analyzer.service";
import type { RateLimitAnalysisResult, RateLimitAnalyzer } from "./analyzers/rate-limit-analyzer.service";
import type { RedirectAnalyzer, RedirectAnalyzerResult } from "./analyzers/redirect-analyzer.service";
import type { SecurityHeaderAnalysisResult, SecurityHeaderAnalyzer } from "./analyzers/security-header-analyzer.service";
import type { SSLAnalyzer, SSLAnalyzerResult } from "./analyzers/ssl-analyzer.service";
import type { StatusCodeAnalyzer, StatusCodeResult } from "./analyzers/status-code-analyzer.service";
import type { HealthScoreCalculator, HealthScoreResult } from "./health-score-calculator.service";
import type { UrlValidator } from "./security/url-validator.service";

type AnalysisServiceDependencies = {
  urlValidator: UrlValidator;
  latencyAnalyzer: LatencyAnalyzer;
  statusCodeAnalyzer: StatusCodeAnalyzer;
  dnsAnalyzer: DNSAnalyzer;
  sslAnalyzer: SSLAnalyzer;
  securityHeaderAnalyzer: SecurityHeaderAnalyzer;
  cacheHeaderAnalyzer: CacheHeaderAnalyzer;
  compressionAnalyzer: CompressionAnalyzer;
  rateLimitAnalyzer: RateLimitAnalyzer;
  redirectAnalyzer: RedirectAnalyzer;
  healthScoreCalculator: HealthScoreCalculator;
};

export type AnalysisResult = {
  meta: {
    url: string;
    analyzedAt: string;
  };
  healthScore: HealthScoreResult;
  latency: LatencyResult;
  status: StatusCodeResult;
  dns: DNSAnalyzerResult;
  ssl: SSLAnalyzerResult | null;
  security: SecurityHeaderAnalysisResult;
  cache: CacheAnalysisResult;
  compression: CompressionAnalysisResult;
  rateLimiting: RateLimitAnalysisResult;
  redirects: RedirectAnalyzerResult;
};

export class AnalysisService {
  constructor(private readonly dependencies: AnalysisServiceDependencies) {}

  async analyze(urlValue: string): Promise<AnalysisResult> {
    const validatedUrl = await this.dependencies.urlValidator.validate(urlValue);
    const sslAnalysis =
      validatedUrl.protocol === "https:" ? this.dependencies.sslAnalyzer.analyze(validatedUrl) : Promise.resolve(null);

    const [latency, statusCode, dns, ssl, securityHeaders, cache, compression, rateLimit, redirects] = await Promise.all([
      this.dependencies.latencyAnalyzer.analyze(validatedUrl),
      this.dependencies.statusCodeAnalyzer.analyze(validatedUrl),
      this.dependencies.dnsAnalyzer.analyze(validatedUrl),
      sslAnalysis,
      this.dependencies.securityHeaderAnalyzer.analyze(validatedUrl),
      this.dependencies.cacheHeaderAnalyzer.analyze(validatedUrl),
      this.dependencies.compressionAnalyzer.analyze(validatedUrl),
      this.dependencies.rateLimitAnalyzer.analyze(validatedUrl),
      this.dependencies.redirectAnalyzer.analyze(validatedUrl)
    ]);
    const healthScore = this.dependencies.healthScoreCalculator.calculate({
      latency,
      statusCode,
      securityHeaders,
      ssl,
      cache,
      compression,
      rateLimit,
      redirects
    });

    return {
      meta: {
        url: validatedUrl.toString(),
        analyzedAt: new Date().toISOString()
      },
      healthScore,
      latency,
      status: statusCode,
      dns,
      ssl,
      security: securityHeaders,
      cache,
      compression,
      rateLimiting: rateLimit,
      redirects
    };
  }
}
