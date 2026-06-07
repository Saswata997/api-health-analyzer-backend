import pinoHttp from "pino-http";
import { randomUUID } from "node:crypto";
import { logger } from "../config/logger";

export const requestLoggerMiddleware = pinoHttp({
  logger,
  genReqId: (request) => {
    const requestId = request.headers["x-request-id"];

    return Array.isArray(requestId) ? requestId[0] ?? randomUUID() : requestId ?? randomUUID();
  }
});
