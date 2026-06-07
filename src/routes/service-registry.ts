import { PostgresEndpointRepository } from "../repositories/endpoint.repository";
import { PostgresHealthCheckRepository } from "../repositories/health-check.repository";
import { CacheHeaderAnalyzer } from "../services/analyzers/cache-header-analyzer.service";
import { CompressionAnalyzer } from "../services/analyzers/compression-analyzer.service";
import { DNSAnalyzer } from "../services/analyzers/dns-analyzer.service";
import { DnsLookupService } from "../services/analyzers/dns-lookup.service";
import { HttpProbeService } from "../services/analyzers/http-probe.service";
import { LatencyAnalyzer } from "../services/analyzers/latency-analyzer.service";
import { RateLimitAnalyzer } from "../services/analyzers/rate-limit-analyzer.service";
import { RedirectAnalyzer } from "../services/analyzers/redirect-analyzer.service";
import { SecurityHeaderAnalyzer } from "../services/analyzers/security-header-analyzer.service";
import { SSLAnalyzer } from "../services/analyzers/ssl-analyzer.service";
import { SslCertificateService } from "../services/analyzers/ssl-certificate.service";
import { StatusCodeAnalyzer } from "../services/analyzers/status-code-analyzer.service";
import { AnalysisService } from "../services/analysis.service";
import { EndpointService } from "../services/endpoint.service";
import { HealthScoreCalculator } from "../services/health-score-calculator.service";
import { HealthCheckService } from "../services/health-check.service";
import { UrlValidator } from "../services/security/url-validator.service";

const endpointRepository = new PostgresEndpointRepository();
const healthCheckRepository = new PostgresHealthCheckRepository();
export const urlValidator = new UrlValidator();
export const latencyAnalyzer = new LatencyAnalyzer(urlValidator);
export const statusCodeAnalyzer = new StatusCodeAnalyzer(urlValidator);
export const dnsAnalyzer = new DNSAnalyzer(urlValidator);
export const sslAnalyzer = new SSLAnalyzer(urlValidator);
export const securityHeaderAnalyzer = new SecurityHeaderAnalyzer(urlValidator);
export const cacheHeaderAnalyzer = new CacheHeaderAnalyzer(urlValidator);
export const compressionAnalyzer = new CompressionAnalyzer(urlValidator);
export const rateLimitAnalyzer = new RateLimitAnalyzer(urlValidator);
export const redirectAnalyzer = new RedirectAnalyzer(urlValidator);
export const healthScoreCalculator = new HealthScoreCalculator();
export const analysisService = new AnalysisService({
  urlValidator,
  latencyAnalyzer,
  statusCodeAnalyzer,
  dnsAnalyzer,
  sslAnalyzer,
  securityHeaderAnalyzer,
  cacheHeaderAnalyzer,
  compressionAnalyzer,
  rateLimitAnalyzer,
  redirectAnalyzer,
  healthScoreCalculator
});

export const endpointService = new EndpointService(endpointRepository, urlValidator);

export const healthCheckService = new HealthCheckService({
  endpointRepository,
  healthCheckRepository,
  httpProbeService: new HttpProbeService(urlValidator),
  dnsLookupService: new DnsLookupService(),
  sslCertificateService: new SslCertificateService(urlValidator),
  securityHeaderAnalyzer,
  cacheHeaderAnalyzer,
  compressionAnalyzer,
  rateLimitAnalyzer,
  urlValidator
});
