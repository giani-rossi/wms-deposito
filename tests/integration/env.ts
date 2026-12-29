import { config } from "dotenv";
import { resolve } from "path";

config({ path: resolve(process.cwd(), ".env.test.local") });

// These tests write and delete fixtures. Never allow a linked Cloud DB.
const integrationUrl = process.env.SUPABASE_URL;
if (integrationUrl && !["localhost", "127.0.0.1", "[::1]"].includes(new URL(integrationUrl).hostname)) {
  throw new Error("Los tests de integración solo pueden usar Supabase local (loopback).");
}

export const integrationEnabled = Boolean(
  process.env.SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.SUPABASE_ANON_KEY &&
    process.env.TEST_STAFF_EMAIL &&
    process.env.TEST_STAFF_PASSWORD
);
