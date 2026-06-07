import { z } from "zod";

export const analyzeSchema = z.object({
  body: z.object({
    url: z.string().url()
  }),
  params: z.object({}).optional(),
  query: z.object({}).optional()
});
