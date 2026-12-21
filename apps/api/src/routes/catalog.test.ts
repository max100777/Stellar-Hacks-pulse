import { describe, expect, it, vi } from "vitest";
import { buildTestApp, testEvent, testMarket } from "../testing.js";

const UNKNOWN_ID = "0b7e6a52-6c0b-4c39-9a55-0d6a5a1fffff";

describe("catalog routes", () => {
  it("lists sports", async () => {
    const res = await buildTestApp().inject({ url: "/api/v1/sports" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ data: [{ code: "FOOTBALL", name: "Football" }] });
  });

  it("lists events with pagination", async () => {
    const res = await buildTestApp().inject({ url: "/api/v1/events" });
    expect(res.json()).toEqual({
      data: [testEvent],
      pagination: { limit: 20, offset: 0, total: 1 },
    });
  });

  it("passes the parsed event filters to the repository", async () => {
    const list = vi.fn(async () => ({ items: [], total: 0 }));
    const app = buildTestApp({
      events: { list, findById: async () => null, saveFixtures: async () => [] },
    });
    await app.inject({ url: "/api/v1/events?sport=football&upcoming=true&limit=5&offset=10" });
    expect(list).toHaveBeenCalledWith({ sport: "FOOTBALL", upcoming: true, limit: 5, offset: 10 });
  });

  it("returns one event and one market", async () => {
    const app = buildTestApp();
    const event = await app.inject({ url: `/api/v1/events/${testEvent.id}` });
    const market = await app.inject({ url: `/api/v1/markets/${testMarket.id}` });
    expect(event.json()).toEqual({ data: testEvent });
    expect(market.json()).toEqual({ data: testMarket });
  });

  it.each([`/events/${UNKNOWN_ID}`, `/markets/${UNKNOWN_ID}`])("404s for %s", async (path) => {
    const res = await buildTestApp().inject({ url: `/api/v1${path}` });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe("NOT_FOUND");
  });

  it.each([
    ["/events?limit=0", "limit"],
    ["/events?limit=101", "limit"],
    ["/events?status=NOPE", "status"],
    ["/events?upcoming=maybe", "upcoming"],
    ["/markets?eventId=123", "eventId"],
    ["/markets/123", "id"],
  ])("rejects %s", async (path, field) => {
    const res = await buildTestApp().inject({ url: `/api/v1${path}` });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.details[0].field).toBe(field);
  });
});
