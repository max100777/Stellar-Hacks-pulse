import type { SupabaseClient } from "@pulse/database";
import type { Sport } from "@pulse/shared";
import { z } from "zod";
import { assertNoError } from "./query.js";

export interface SportsRepository {
  list(): Promise<Sport[]>;
}

const sportRows = z.array(z.object({ code: z.string(), name: z.string() }));

export function createSportsRepository(db: SupabaseClient): SportsRepository {
  return {
    async list() {
      const { data, error } = await db.from("sports").select("code, name").order("name");
      assertNoError(error, "listing sports");
      return sportRows.parse(data);
    },
  };
}
