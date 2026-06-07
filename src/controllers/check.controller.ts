import type { Request, Response } from "express";
import type { HealthCheckService } from "../services/health-check.service";

export class CheckController {
  constructor(private readonly healthCheckService: HealthCheckService) {}

  runCheck = async (request: Request, response: Response) => {
    const result = await this.healthCheckService.runCheck(request.params.endpointId);

    response.status(202).json({ data: result });
  };

  listEndpointChecks = async (request: Request, response: Response) => {
    const checks = await this.healthCheckService.listEndpointChecks(request.params.endpointId);

    response.status(200).json({ data: checks });
  };

  getCheck = async (request: Request, response: Response) => {
    const check = await this.healthCheckService.getCheck(request.params.checkId);

    response.status(200).json({ data: check });
  };
}
