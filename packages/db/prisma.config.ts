// packages/db/prisma.config.ts
// Settings for the Prisma CLI (migrate, generate). In Prisma 7 the database URL lives here, not in schema.prisma.

import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Load the ROOT .env. The path is needed because the CLI runs from packages/db,
// and dotenv only looks in the current folder by default.
config({ path: "../../.env" });

export default defineConfig({
  schema: "prisma/schema.prisma", // where our models live
  migrations: { path: "prisma/migrations" }, // where the numbered migration.sql folders will be written (they get committed)
  datasource: {
    url: env("DATABASE_URL"), // env() fails loudly if the variable is missing, instead of connecting to nothing
  },
});
