import { z } from "zod";

export interface Page<T> {
  items: T[];
  total: number;
}

interface QueryError {
  message: string;
  code?: string;
}

/** PostgREST reports an offset past the last row as this error. */
const OFFSET_OUT_OF_RANGE = "PGRST103";

export function isOffsetOutOfRange(error: QueryError | null): boolean {
  return error?.code === OFFSET_OUT_OF_RANGE;
}

export function assertNoError(error: QueryError | null, action: string): void {
  if (error) {
    throw new Error(`Database error while ${action}: ${error.message}`, { cause: error });
  }
}

/** Postgres returns "+00:00" offsets; the API always sends "Z". */
export const timestamp = z.string().transform((value) => new Date(value).toISOString());
