import type { ZodSchema } from "zod";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      validated?: unknown;
    }
  }
}

export {};
