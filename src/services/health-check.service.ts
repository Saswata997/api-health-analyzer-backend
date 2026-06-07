import type { EndpointRepository } from "../repositories/endpoint.repository";
import type { HealthCheckRepository } from "../repositories/health-check.repository";
import { AppError } from "../shared/errors/app-error";
import { ErrorCodes } from "../shared/errors/error-codes";
import type { HealthCheckResult } from "../shared/types/health-check.types";
import type { CacheHeaderAnalyzer } from "./analyzers/cache-header-analyzer.service";
import type { CompressionAnalyzer } from "./analyzers/compression-analyzer.service";
import type { DnsLookupService } from "./analyzers/dns-lookup.service";
import type { HttpProbeService } from "./analyzers/http-probe.service";
import type { RateLimitAnalyzer } from "./analyzers/rate-limit-analyzer.service";
import type { SecurityHeaderAnalyzer } from "./analyzers/security-header-analyzer.service";
import type { SslCertificateService } from "./analyzers/ssl-certificate.service";
import type { UrlValidator } from "./security/url-validator.service";

type HealthCheckServiceDependencies = {
  endpointRepository: EndpointRepository;
  healthCheckRepository: HealthCheckRepository;
  httpProbeService: HttpProbeService;
  dnsLookupService: DnsLookupService;
  sslCertificateService: SslCertificateService;
  securityHeaderAnalyzer: SecurityHeaderAnalyzer;
  cacheHeaderAnalyzer: CacheHeaderAnalyzer;
  compressionAnalyzer: CompressionAnalyzer;
  rateLimitAnalyzer: RateLimitAnalyzer;
  urlValidator: UrlValidator;
};

export class HealthCheckService {
  constructor(private readonly dependencies: HealthCheckServiceDependencies) {}

  async runCheck(endpointId: string): Promise<HealthCheckResult> {
    const endpoint = await this.dependencies.endpointRepository.findById(endpointId);

    if (!endpoint) {
      throw new AppError("Endpoint was not found", 404, ErrorCodes.ENDPOINT_NOT_FOUND);
    }

    const url = await this.dependencies.urlValidator.validate(endpoint.url);
    const queuedCheck = await this.dependencies.healthCheckRepository.createQueued(endpointId);

    const [httpProbe, dns, ssl] = await Promise.all([
      this.dependencies.httpProbeService.probe(endpoint),
      this.dependencies.dnsLookupService.lookup(url.hostname),
      this.dependencies.sslCertificateService.inspect(url)
    ]);

    const result: HealthCheckResult = {
      ...queuedCheck,
      status: httpProbe.error ? "partial" : "passed",
      statusCode: httpProbe.statusCode,
      responseTimeMs: httpProbe.responseTimeMs,
      dns,
      ssl,
      securityHeaders: this.dependencies.securityHeaderAnalyzer.analyze(httpProbe.headers),
      cacheHeaders: this.dependencies.cacheHeaderAnalyzer.analyze(httpProbe.headers),
      compression: this.dependencies.compressionAnalyzer.analyze(httpProbe.headers),
      rateLimiting: this.dependencies.rateLimitAnalyzer.analyze(httpProbe.headers),
      checkedAt: new Date(),
      errorMessage: httpProbe.error
    };

    return this.dependencies.healthCheckRepository.saveResult(result);
  }

  async getCheck(checkId: string) {
    const check = await this.dependencies.healthCheckRepository.findById(checkId);

    if (!check) {
      throw new AppError("Health check was not found", 404, ErrorCodes.HEALTH_CHECK_NOT_FOUND);
    }

    return check;
  }

  listEndpointChecks(endpointId: string) {
    return this.dependencies.healthCheckRepository.findByEndpointId(endpointId);
  }
}
