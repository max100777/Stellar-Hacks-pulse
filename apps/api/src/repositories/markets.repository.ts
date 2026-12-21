import type { SupabaseClient } from "@pulse/database";
import type { Market } from "@pulse/shared";
import { z } from "zod";
import type { MarketQuery } from "../schemas/queries.js";
import { EVENT_COLUMNS, eventRow } from "./events.repository.js";
import { assertNoError, isOffsetOutOfRange, timestamp, type Page } from "./query.js";

export interface DraftMarket {
  eventId: string;
  question: string;
  opensAt: string;
  closesAt: string;
}

export interface MarketsRepository {
  list(query: MarketQuery): Promise<Page<Market>>;
  findById(id: string): Promise<Market | null>;
  /** Adds markets that are not on-chain yet. Existing ones are left unchanged. */
  addDrafts(drafts: DraftMarket[]): Promise<void>;
}

// The contract's market id is a u64, so it is read as text to keep every digit.
const MARKET_COLUMNS = `
  id, question, mechanism, status, outcome, opens_at, closes_at,
  contract_id, contract_market_id::text,
  event:events!markets_event_id_fkey(${EVENT_COLUMNS})
`;

const marketRow = z
  .object({
    id: z.string(),
    question: z.string(),
    mechanism: z.string(),
    status: z.string(),
    outcome: z.string().nullable(),
    opens_at: timestamp,
    closes_at: timestamp,
    contract_id: z.string().nullable(),
    contract_market_id: z.string().nullable(),
    event: eventRow,
  })
  .transform(
    (row): Market => ({
      id: row.id,
      question: row.question,
      // These three are guaranteed by check constraints.
      mechanism: row.mechanism as Market["mechanism"],
      status: row.status as Market["status"],
      outcome: row.outcome as Market["outcome"],
      opensAt: row.opens_at,
      closesAt: row.closes_at,
      onChain:
        row.contract_id !== null && row.contract_market_id !== null
          ? { contractId: row.contract_id, marketId: row.contract_market_id }
          : null,
      event: row.event,
    }),
  );

export function createMarketsRepository(db: SupabaseClient): MarketsRepository {
  function filtered({ eventId, status }: MarketQuery, countOnly: boolean) {
    let query = db.from("markets").select(MARKET_COLUMNS, { count: "exact", head: countOnly });
    if (eventId) query = query.eq("event_id", eventId);
    if (status) query = query.eq("status", status);
    return query;
  }

  return {
    async list(query) {
      const { data, error, count } = await filtered(query, false)
        .order("closes_at")
        .order("id")
        .range(query.offset, query.offset + query.limit - 1);
      if (isOffsetOutOfRange(error)) {
        const total = await filtered(query, true);
        assertNoError(total.error, "counting markets");
        return { items: [], total: total.count ?? 0 };
      }
      assertNoError(error, "listing markets");
      return { items: z.array(marketRow).parse(data), total: count ?? 0 };
    },

    async findById(id) {
      const { data, error } = await db
        .from("markets")
        .select(MARKET_COLUMNS)
        .eq("id", id)
        .maybeSingle();
      assertNoError(error, "finding a market");
      return data ? marketRow.parse(data) : null;
    },

    async addDrafts(drafts) {
      if (drafts.length === 0) return;
      const { error } = await db.from("markets").upsert(
        drafts.map((draft) => ({
          event_id: draft.eventId,
          question: draft.question,
          opens_at: draft.opensAt,
          closes_at: draft.closesAt,
        })),
        { onConflict: "event_id,question", ignoreDuplicates: true },
      );
      assertNoError(error, "adding draft markets");
    },
  };
}
