import { Router } from "express";
import { EndpointController } from "../controllers/endpoint.controller";
import { asyncHandler } from "../shared/http/async-handler";
import { createEndpointSchema, endpointIdSchema, listUserEndpointsSchema } from "../validators/endpoint.schema";
import { validate } from "../middleware/validate.middleware";
import { endpointService, healthCheckService } from "./service-registry";
import { CheckController } from "../controllers/check.controller";

const endpointController = new EndpointController(endpointService);
const checkController = new CheckController(healthCheckService);

export const endpointRoutes = Router();

endpointRoutes.post("/", validate(createEndpointSchema), asyncHandler(endpointController.createEndpoint));
endpointRoutes.get("/", validate(listUserEndpointsSchema), asyncHandler(endpointController.listUserEndpoints));
endpointRoutes.get("/:endpointId", validate(endpointIdSchema), asyncHandler(endpointController.getEndpoint));
endpointRoutes.delete("/:endpointId", validate(endpointIdSchema), asyncHandler(endpointController.deactivateEndpoint));
endpointRoutes.post("/:endpointId/checks", validate(endpointIdSchema), asyncHandler(checkController.runCheck));
endpointRoutes.get("/:endpointId/checks", validate(endpointIdSchema), asyncHandler(checkController.listEndpointChecks));
