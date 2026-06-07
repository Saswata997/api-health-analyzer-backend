import { Router } from "express";
import { analyzeRoutes } from "./analyze.routes";
import { checkRoutes } from "./check.routes";
import { endpointRoutes } from "./endpoint.routes";
import { healthRoutes } from "./health.routes";

export const routes = Router();

routes.use("/health", healthRoutes);
routes.use("/analyze", analyzeRoutes);
routes.use("/endpoints", endpointRoutes);
routes.use("/checks", checkRoutes);
