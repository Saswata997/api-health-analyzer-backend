import type { HealthCheckResult } from "../shared/types/health-check.types";
import { randomUUID } from "node:crypto";
import { database } from "../config/database";

export interface HealthCheckRepository {
  createQueued(endpointId: string): Promise<HealthCheckResult>;
  saveResult(result: HealthCheckResult): Promise<HealthCheckResult>;
  findById(checkId: string): Promise<HealthCheckResult | null>;
  findByEndpointId(endpointId: string): Promise<HealthCheckResult[]>;
}

export class PostgresHealthCheckRepository implements HealthCheckRepository {
  async createQueued(endpointId: string): Promise<HealthCheckResult> {
    const result = await database.query(
      `
        insert into health_checks (id, endpoint_id, status, checked_at)
        values ($1, $2, $3, now())
        returning *
      `,
      [randomUUID(), endpointId, "queued"]
    );

    return mapHealthCheck(result.rows[0]);
  }

  async saveResult(result: HealthCheckResult): Promise<HealthCheckResult> {
    const saved = await database.query(
      `
        update health_checks
        set
          status = $2,
          status_code = $3,
          response_time_ms = $4,
          dns_result = $5,
          ssl_result = $6,
          security_headers = $7,
          cache_headers = $8,
          compression_result = $9,
          rate_limit_result = $10,
          error_message = $11,
          checked_at = $12
        where id = $1
        returning *
      `,
      [
        result.id,
        result.status,
        result.statusCode ?? null,
        result.responseTimeMs ?? null,
        result.dns ?? null,
        result.ssl ?? null,
        result.securityHeaders,
        result.cacheHeaders,
        result.compression ?? null,
        result.rateLimiting ?? null,
        result.errorMessage ?? null,
        result.checkedAt
      ]
    );

    return mapHealthCheck(saved.rows[0]);
  }

  async findById(checkId: string): Promise<HealthCheckResult | null> {
    const result = await database.query("select * from health_checks where id = $1", [checkId]);

    return result.rows[0] ? mapHealthCheck(result.rows[0]) : null;
  }

  async findByEndpointId(endpointId: string): Promise<HealthCheckResult[]> {
    const result = await database.query(
      "select * from health_checks where endpoint_id = $1 order by checked_at desc limit 100",
      [endpointId]
    );

    return result.rows.map(mapHealthCheck);
  }
}

const mapHealthCheck = (row: Record<string, unknown>): HealthCheckResult => ({
  id: String(row.id),
  endpointId: String(row.endpoint_id),
  status: row.status as HealthCheckResult["status"],
  statusCode: row.status_code ? Number(row.status_code) : undefined,
  responseTimeMs: row.response_time_ms ? Number(row.response_time_ms) : undefined,
  dns: row.dns_result as HealthCheckResult["dns"],
  ssl: row.ssl_result as HealthCheckResult["ssl"],
  securityHeaders: (row.security_headers as HealthCheckResult["securityHeaders"]) ?? [],
  cacheHeaders: (row.cache_headers as HealthCheckResult["cacheHeaders"]) ?? [],
  compression: row.compression_result as HealthCheckResult["compression"],
  rateLimiting: row.rate_limit_result as HealthCheckResult["rateLimiting"],
  checkedAt: new Date(String(row.checked_at)),
  errorMessage: row.error_message ? String(row.error_message) : undefined
});
