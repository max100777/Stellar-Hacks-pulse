import { describe, expect, it } from "vitest";
import { buildApp } from "./app.js";

describe("GET /api/v1/health", () => {
  it("returns ok status", async () => {
    const app = buildApp();
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/health",
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("pulse-api");
  });
});
