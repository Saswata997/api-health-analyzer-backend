export type HealthCheckStatus = "queued" | "running" | "passed" | "failed" | "partial";

export type DnsResult = {
  hostname: string;
  resolvedIps: string[];
  lookupTimeMs: number;
  error?: string;
};

export type SslResult = {
  valid: boolean;
  issuer?: string;
  subject?: string;
  validFrom?: Date;
  validTo?: Date;
  daysRemaining?: number;
  protocol?: string;
  error?: string;
};

export type HeaderFinding = {
  headerName: string;
  present: boolean;
  value?: string;
  severity: "info" | "low" | "medium" | "high";
  recommendation?: string;
};

export type CompressionResult = {
  enabled: boolean;
  algorithm?: string;
  contentEncoding?: string;
};

export type RateLimitResult = {
  detected: boolean;
  limit?: number;
  remaining?: number;
  resetAt?: Date;
  sourceHeaders: Record<string, string>;
};

export type HealthCheckResult = {
  id: string;
  endpointId: string;
  status: HealthCheckStatus;
  statusCode?: number;
  responseTimeMs?: number;
  dns?: DnsResult;
  ssl?: SslResult;
  securityHeaders: HeaderFinding[];
  cacheHeaders: HeaderFinding[];
  compression?: CompressionResult;
  rateLimiting?: RateLimitResult;
  checkedAt: Date;
  errorMessage?: string;
};
