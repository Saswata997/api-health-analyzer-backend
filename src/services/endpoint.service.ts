import type { EndpointRepository } from "../repositories/endpoint.repository";
import { AppError } from "../shared/errors/app-error";
import { ErrorCodes } from "../shared/errors/error-codes";
import type { CreateEndpointInput } from "../shared/types/endpoint.types";
import type { UrlValidator } from "./security/url-validator.service";

export class EndpointService {
  constructor(
    private readonly endpointRepository: EndpointRepository,
    private readonly urlValidator: UrlValidator
  ) {}

  async createEndpoint(input: CreateEndpointInput) {
    await this.urlValidator.validate(input.url);

    return this.endpointRepository.create(input);
  }

  listUserEndpoints(userId: string) {
    return this.endpointRepository.findByUserId(userId);
  }

  async getEndpoint(endpointId: string) {
    const endpoint = await this.endpointRepository.findById(endpointId);

    if (!endpoint) {
      throw new AppError("Endpoint was not found", 404, ErrorCodes.ENDPOINT_NOT_FOUND);
    }

    return endpoint;
  }

  deactivateEndpoint(endpointId: string) {
    return this.endpointRepository.deactivate(endpointId);
  }
}
