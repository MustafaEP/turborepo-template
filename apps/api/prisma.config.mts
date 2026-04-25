import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";
import { resolve } from "node:path";

// Load environment variables from the monorepo root .env file
// This file (prisma.config.ts) lives at apps/api/, so "../.." goes to repo root
loadEnv({ path: resolve(import.meta.dirname, "../../.env") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});