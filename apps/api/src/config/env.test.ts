import { describe, expect, it } from "vitest";
import { testEnvVars } from "../testing.js";
import { loadEnv } from "./env.js";

describe("loadEnv", () => {
  it("uses defaults for missing and empty values", () => {
    const env = loadEnv({ ...testEnvVars, PORT: "", CORS_ORIGIN: "" });
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGIN).toEqual(["http://localhost:3000"]);
  });

  it("converts the port and splits multiple origins", () => {
    const env = loadEnv({
      ...testEnvVars,
      PORT: "5000",
      CORS_ORIGIN: "http://a.test, http://b.test",
    });
    expect(env.PORT).toBe(5000);
    expect(env.CORS_ORIGIN).toEqual(["http://a.test", "http://b.test"]);
  });

  it("names the invalid variable without printing its value", () => {
    const load = () => loadEnv({ ...testEnvVars, PORT: "not-a-port" });
    expect(load).toThrow(/PORT/);
    expect(load).not.toThrow(/not-a-port/);
  });

  it("requires the Supabase settings", () => {
    expect(() => loadEnv({ SUPABASE_SERVICE_ROLE_KEY: "" })).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL[\s\S]*SUPABASE_SERVICE_ROLE_KEY/,
    );
  });
});
