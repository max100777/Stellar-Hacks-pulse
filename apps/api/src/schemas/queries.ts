import type { MarketStatus, SportsFixture } from "@pulse/shared";
import { z } from "zod";

const EVENT_STATUSES = [
  "SCHEDULED",
  "LIVE",
  "FINISHED",
  "POSTPONED",
  "CANCELLED",
  "ABANDONED",
] as const satisfies readonly SportsFixture["status"][];

const MARKET_STATUSES = [
  "CREATED",
  "OPEN",
  "CLOSED",
  "RESOLUTION_PROPOSED",
  "RESOLVED",
  "CLAIMABLE",
  "FINALIZED",
  "CANCELLED",
] as const satisfies readonly MarketStatus[];

const pagination = {
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
};

export const idParamsSchema = z.object({ id: z.uuid() });

export const eventQuerySchema = z.object({
  sport: z.string().toUpperCase().optional(),
  status: z.enum(EVENT_STATUSES).optional(),
  upcoming: z.stringbool().default(false),
  ...pagination,
});

export const marketQuerySchema = z.object({
  eventId: z.uuid().optional(),
  status: z.enum(MARKET_STATUSES).optional(),
  ...pagination,
});

export type EventQuery = z.infer<typeof eventQuerySchema>;
export type MarketQuery = z.infer<typeof marketQuerySchema>;
