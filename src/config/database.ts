import { Pool } from "pg";
import { env } from "./env";
import { logger } from "./logger";

export const database = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000
});

// Handle database connection errors
database.on("error", (error) => {
  logger.error({ error }, "Unexpected error on idle client in pool");
});

database.on("connect", () => {
  logger.debug("New database connection established");
});

// Graceful pool termination
process.on("SIGTERM", async () => {
  logger.info("Terminating database pool");
  await database.end();
});
