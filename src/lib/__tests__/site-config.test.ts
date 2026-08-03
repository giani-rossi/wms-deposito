import { afterEach, describe, expect, it } from "vitest";
import { PRODUCTION_SITE_URL, resolveSiteUrl } from "@/lib/site-config";

describe("site-config", () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const originalVercelUrl = process.env.VERCEL_URL;

  afterEach(() => {
    if (originalSiteUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    }

    if (originalVercelUrl === undefined) {
      delete process.env.VERCEL_URL;
    } else {
      process.env.VERCEL_URL = originalVercelUrl;
    }
  });

  it("define la URL canónica de producción del sistema", () => {
    expect(PRODUCTION_SITE_URL).toBe("https://app.cli-logistica.lat");
  });

  it("prioriza NEXT_PUBLIC_SITE_URL", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://app.cli-logistica.lat/";
    delete process.env.VERCEL_URL;

    expect(resolveSiteUrl()).toBe("https://app.cli-logistica.lat");
  });

  it("usa localhost en desarrollo sin env", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_URL;

    expect(resolveSiteUrl()).toBe("http://localhost:3000");
  });
});
