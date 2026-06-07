import { Router } from "express";
import { AnalyzeController } from "../controllers/analyze.controller";
import { validate } from "../middleware/validate.middleware";
import { asyncHandler } from "../shared/http/async-handler";
import { analyzeSchema } from "../validators/analyze.schema";
import { analysisService } from "./service-registry";

const analyzeController = new AnalyzeController(analysisService);

export const analyzeRoutes = Router();

analyzeRoutes.post("/", validate(analyzeSchema), asyncHandler(analyzeController.analyze));
