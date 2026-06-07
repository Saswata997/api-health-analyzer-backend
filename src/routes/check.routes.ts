import { Router } from "express";
import { CheckController } from "../controllers/check.controller";
import { validate } from "../middleware/validate.middleware";
import { asyncHandler } from "../shared/http/async-handler";
import { healthCheckService } from "./service-registry";
import { z } from "zod";

const checkController = new CheckController(healthCheckService);

const checkIdSchema = z.object({
  params: z.object({
    checkId: z.string().uuid()
  }),
  body: z.object({}).optional(),
  query: z.object({}).optional()
});

export const checkRoutes = Router();

checkRoutes.get("/:checkId", validate(checkIdSchema), asyncHandler(checkController.getCheck));
