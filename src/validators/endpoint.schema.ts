import { z } from "zod";

const headersSchema = z.record(z.string().min(1), z.string().max(2_000)).optional();

export const createEndpointSchema = z.object({
  body: z.object({
    userId: z.string().uuid(),
    name: z.string().min(1).max(120).optional(),
    url: z.string().url(),
    method: z.enum(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]).default("GET"),
    headers: headersSchema,
    timeoutMs: z.number().int().min(500).max(30_000).optional(),
    followRedirects: z.boolean().optional()
  }),
  params: z.object({}).optional(),
  query: z.object({}).optional()
});

export const listUserEndpointsSchema = z.object({
  body: z.object({}).optional(),
  params: z.object({}).optional(),
  query: z.object({
    userId: z.string().uuid("userId must be a valid UUID")
  })
});

export const endpointIdSchema = z.object({
  params: z.object({
    endpointId: z.string().uuid()
  }),
  body: z.object({}).optional(),
  query: z.object({}).optional()
});
