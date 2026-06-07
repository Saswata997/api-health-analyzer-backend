import type { NextFunction, Request, Response } from "express";
import type { AnyZodObject } from "zod";
import { AppError } from "../shared/errors/app-error";
import { ErrorCodes } from "../shared/errors/error-codes";

export const validate =
  (schema: AnyZodObject) => (request: Request, _response: Response, next: NextFunction) => {
    const result = schema.safeParse({
      body: request.body,
      params: request.params,
      query: request.query
    });

    if (!result.success) {
      next(new AppError("Request validation failed", 400, ErrorCodes.VALIDATION_ERROR, result.error.flatten()));
      return;
    }

    request.validated = result.data;
    next();
  };
