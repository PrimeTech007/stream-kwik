import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./env";

const requiredValues = {
  DATABASE_URL: "postgresql://streamkwik:local@localhost:5432/streamkwik",
  REDIS_URL: "redis://localhost:6379",
};

describe("parseServerEnv", () => {
  it("applies safe local defaults when required services are configured", () => {
    expect(parseServerEnv(requiredValues)).toMatchObject({
      NODE_ENV: "development",
      API_PORT: 4000,
      WEB_URL: "http://localhost:3000",
    });
  });

  it("rejects invalid ports and non-PostgreSQL database URLs", () => {
    expect(() =>
      parseServerEnv({ ...requiredValues, API_PORT: "70000" }),
    ).toThrow();
    expect(() =>
      parseServerEnv({
        ...requiredValues,
        DATABASE_URL: "https://example.com/database",
      }),
    ).toThrow();
  });
});
