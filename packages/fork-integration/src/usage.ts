import { summarizeInput } from "@fork/usage/input";
import { UsageTokenTotals } from "@t3tools/contracts/usage";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

const decodeTotals = Schema.decodeUnknownEffect(Schema.Array(UsageTokenTotals));

type InputTotals = Pick<
  UsageTokenTotals,
  "uncachedInputTokens" | "cachedInputTokens" | "cacheCreationTokens"
>;

export function summarizeTotals(rows: readonly InputTotals[]) {
  return summarizeInput(
    rows.map((row) => ({
      fresh: row.uncachedInputTokens,
      read: row.cachedInputTokens,
      written: row.cacheCreationTokens,
    })),
  );
}

/** Accept only token counters. Never attach paths, prompts or session IDs to spans. */
export const reportInput = Effect.fn("Fork.Usage.reportInput")(function* (input: unknown) {
  const rows = yield* decodeTotals(input);
  const result = summarizeTotals(rows);
  yield* Effect.annotateCurrentSpan({
    "usage.input": result.total,
    "usage.cached": result.cached,
  });
  return result;
});
