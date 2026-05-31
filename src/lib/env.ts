import { z } from "zod";

const developmentBetterAuthSecret = "dev-only-change-me-32-characters-minimum";
const isProduction = process.env.NODE_ENV === "production";

if (
  isProduction &&
  (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET === developmentBetterAuthSecret)
) {
  throw new Error("BETTER_AUTH_SECRET must be set to a non-default secret in production");
}

const envSchema = z.object({
  DATABASE_URL: z.string().default("postgres://pawstock:pawstock@localhost:5432/pawstock"),
  BETTER_AUTH_SECRET: z.string().min(32).default(developmentBetterAuthSecret),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  UPLOAD_DIR: z.string().default("/data/uploads"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().optional(),
});

export const env = envSchema.parse(process.env);
