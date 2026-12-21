import { describe, expect, it } from "vitest";
import { z } from "zod";
import { notFound, parseRequest } from "../lib/errors.js";
import { buildTestApp as buildBaseApp } from "../testing.js";

function buildTestApp() {
  const app = buildBaseApp();
  app.post("/test/validate", async (request) =>
    parseRequest(z.object({ amount: z.number() }), request.body),
  );
  app.get("/test/missing", async () => {
    throw notFound("Market");
  });
  app.get("/test/crash", async () => {
    throw new Error("database password is hunter2");
  });
  return app;
}

describe("error handling", () => {
  it("returns 404 for unknown routes", async () => {
    const res = await buildTestApp().inject({ url: "/api/v1/nope" });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe("NOT_FOUND");
    expect(res.json().error.requestId).toBeTruthy();
  });

  it("returns the status and message of an AppError", async () => {
    const res = await buildTestApp().inject({ url: "/test/missing" });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.message).toBe("Market not found");
  });

  it("lists the invalid fields when validation fails", async () => {
    const res = await buildTestApp().inject({
      method: "POST",
      url: "/test/validate",
      payload: { amount: "ten" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("VALIDATION_ERROR");
    expect(res.json().error.details[0].field).toBe("amount");
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await buildTestApp().inject({
      method: "POST",
      url: "/test/validate",
      headers: { "content-type": "application/json" },
      payload: "{broken",
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("BAD_REQUEST");
  });

  it("hides the details of unexpected errors", async () => {
    const res = await buildTestApp().inject({ url: "/test/crash" });
    expect(res.statusCode).toBe(500);
    expect(res.json().error.code).toBe("INTERNAL_ERROR");
    expect(res.body).not.toContain("hunter2");
  });
});

describe("CORS", () => {
  it("allows the configured origin and no other", async () => {
    const app = buildTestApp();
    const allowed = await app.inject({
      url: "/api/v1/health",
      headers: { origin: "http://localhost:3000" },
    });
    const blocked = await app.inject({
      url: "/api/v1/health",
      headers: { origin: "http://evil.test" },
    });
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
