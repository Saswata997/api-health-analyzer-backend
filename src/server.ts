import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, "API Health Analyzer backend started");
});

const shutdown = (signal: NodeJS.Signals) => {
  logger.info({ signal }, "Shutting down backend");

  server.close((error) => {
    if (error) {
      logger.error({ error }, "Failed to close HTTP server");
      process.exit(1);
    }

    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
