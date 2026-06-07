import type { CreateEndpointInput, Endpoint } from "../shared/types/endpoint.types";
import { database } from "../config/database";

export interface EndpointRepository {
  create(input: CreateEndpointInput): Promise<Endpoint>;
  findById(endpointId: string): Promise<Endpoint | null>;
  findByUserId(userId: string): Promise<Endpoint[]>;
  deactivate(endpointId: string): Promise<void>;
}

export class PostgresEndpointRepository implements EndpointRepository {
  async create(input: CreateEndpointInput): Promise<Endpoint> {
    const result = await database.query(
      `
        insert into api_endpoints (
          user_id,
          name,
          url,
          method,
          headers,
          timeout_ms,
          follow_redirects
        )
        values ($1, $2, $3, $4, $5, $6, $7)
        returning *
      `,
      [
        input.userId,
        input.name ?? null,
        input.url,
        input.method ?? "GET",
        input.headers ?? null,
        input.timeoutMs ?? 15_000,
        input.followRedirects ?? true
      ]
    );

    return mapEndpoint(result.rows[0]);
  }

  async findById(endpointId: string): Promise<Endpoint | null> {
    const result = await database.query("select * from api_endpoints where id = $1 and is_active = true", [endpointId]);

    return result.rows[0] ? mapEndpoint(result.rows[0]) : null;
  }

  async findByUserId(userId: string): Promise<Endpoint[]> {
    const result = await database.query(
      "select * from api_endpoints where user_id = $1 and is_active = true order by created_at desc",
      [userId]
    );

    return result.rows.map(mapEndpoint);
  }

  async deactivate(endpointId: string): Promise<void> {
    await database.query("update api_endpoints set is_active = false, updated_at = now() where id = $1", [endpointId]);
  }
}

const mapEndpoint = (row: Record<string, unknown>): Endpoint => ({
  id: String(row.id),
  userId: String(row.user_id),
  name: row.name ? String(row.name) : undefined,
  url: String(row.url),
  method: row.method as Endpoint["method"],
  headers: row.headers as Record<string, string> | undefined,
  timeoutMs: Number(row.timeout_ms),
  followRedirects: Boolean(row.follow_redirects),
  isActive: Boolean(row.is_active),
  createdAt: new Date(String(row.created_at)),
  updatedAt: new Date(String(row.updated_at))
});
