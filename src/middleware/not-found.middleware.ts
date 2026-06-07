import type { Request, Response } from "express";
import { ErrorCodes } from "../shared/errors/error-codes";

export const notFoundMiddleware = (request: Request, response: Response) => {
  response.status(404).json({
    error: {
      code: ErrorCodes.NOT_FOUND,
      message: `Route ${request.method} ${request.originalUrl} was not found`
    },
    requestId: request.requestId
  });
};
