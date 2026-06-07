import type { Request, Response } from "express";
import type { EndpointService } from "../services/endpoint.service";
import type { CreateEndpointInput } from "../shared/types/endpoint.types";

type CreateEndpointValidatedRequest = {
  body: CreateEndpointInput;
};

export class EndpointController {
  constructor(private readonly endpointService: EndpointService) {}

  createEndpoint = async (request: Request, response: Response) => {
    const { body } = request.validated as CreateEndpointValidatedRequest;
    const endpoint = await this.endpointService.createEndpoint(body);

    response.status(201).json({ data: endpoint });
  };

  listUserEndpoints = async (request: Request, response: Response) => {
    const userId = String(request.query.userId);
    const endpoints = await this.endpointService.listUserEndpoints(userId);

    response.status(200).json({ data: endpoints });
  };

  getEndpoint = async (request: Request, response: Response) => {
    const endpoint = await this.endpointService.getEndpoint(request.params.endpointId);

    response.status(200).json({ data: endpoint });
  };

  deactivateEndpoint = async (request: Request, response: Response) => {
    await this.endpointService.deactivateEndpoint(request.params.endpointId);

    response.status(204).send();
  };
}
