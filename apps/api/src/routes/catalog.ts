import type { ItemResponse, ListResponse, Market, Sport, SportEvent } from "@pulse/shared";
import type { FastifyInstance } from "fastify";
import type { Dependencies } from "../dependencies.js";
import { notFound, parseRequest } from "../lib/errors.js";
import { eventQuerySchema, idParamsSchema, marketQuerySchema } from "../schemas/queries.js";

export async function catalogRoutes(app: FastifyInstance, { deps }: { deps: Dependencies }) {
  app.get("/sports", async (): Promise<ItemResponse<Sport[]>> => {
    return { data: await deps.sports.list() };
  });

  app.get("/events", async (request): Promise<ListResponse<SportEvent>> => {
    const query = parseRequest(eventQuerySchema, request.query);
    const { items, total } = await deps.events.list(query);
    return { data: items, pagination: { limit: query.limit, offset: query.offset, total } };
  });

  app.get("/events/:id", async (request): Promise<ItemResponse<SportEvent>> => {
    const { id } = parseRequest(idParamsSchema, request.params);
    const event = await deps.events.findById(id);
    if (!event) throw notFound("Event");
    return { data: event };
  });

  app.get("/markets", async (request): Promise<ListResponse<Market>> => {
    const query = parseRequest(marketQuerySchema, request.query);
    const { items, total } = await deps.markets.list(query);
    return { data: items, pagination: { limit: query.limit, offset: query.offset, total } };
  });

  app.get("/markets/:id", async (request): Promise<ItemResponse<Market>> => {
    const { id } = parseRequest(idParamsSchema, request.params);
    const market = await deps.markets.findById(id);
    if (!market) throw notFound("Market");
    return { data: market };
  });
}
