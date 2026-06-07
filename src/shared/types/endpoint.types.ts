export type HttpMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE";

export type Endpoint = {
  id: string;
  userId: string;
  name?: string;
  url: string;
  method: HttpMethod;
  headers?: Record<string, string>;
  timeoutMs: number;
  followRedirects: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateEndpointInput = {
  userId: string;
  name?: string;
  url: string;
  method?: HttpMethod;
  headers?: Record<string, string>;
  timeoutMs?: number;
  followRedirects?: boolean;
};
