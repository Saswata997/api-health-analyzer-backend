import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorMiddleware } from "./middleware/error.middleware";
import { notFoundMiddleware } from "./middleware/not-found.middleware";
import { requestLoggerMiddleware } from "./middleware/request-logger.middleware";
import { requestIdMiddleware } from "./middleware/request-id.middleware";
import { routes } from "./routes";

export const createApp = () => {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(requestIdMiddleware);
  app.use(requestLoggerMiddleware);

  app.use(env.API_PREFIX, routes);
  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
};
