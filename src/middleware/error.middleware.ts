import type { ErrorRequestHandler } from "express";
import { logger } from "../config/logger";
import { AppError } from "../shared/errors/app-error";
import { ErrorCodes } from "../shared/errors/error-codes";

export const errorMiddleware: ErrorRequestHandler = (error, request, response, _next) => {
  const isKnownError = error instanceof AppError;
  const statusCode = isKnownError ? error.statusCode : 500;
  const code = isKnownError ? error.code : ErrorCodes.INTERNAL_SERVER_ERROR;
  const message = isKnownError ? error.message : "Unexpected server error";

  logger.error(
    {
      error,
      requestId: request.requestId,
      path: request.originalUrl,
      method: request.method
    },
    "Request failed"
  );

  response.status(statusCode).json({
    error: {
      code,
      message,
      details: isKnownError ? error.details : undefined
    },
    requestId: request.requestId
  });
};
