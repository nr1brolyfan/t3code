import { expect, it } from "@effect/vitest";
import type { UsageTokenTotals } from "@t3tools/contracts/usage";
import * as Effect from "effect/Effect";

import { reportInput } from "../src/usage.ts";

const sample = {
  uncachedInputTokens: 10,
  cachedInputTokens: 50,
  cacheCreationTokens: 20,
  outputTokens: 30,
  reasoningTokens: 5,
} satisfies UsageTokenTotals;

it.effect("counts writes once, excludes output and weights cache hits by input", () =>
  Effect.gen(function* () {
    const report = yield* reportInput([
      sample,
      { ...sample, cachedInputTokens: 0, cacheCreationTokens: 10 },
    ]);
    expect(report).toEqual({ total: 100, cached: 50, cachedShare: 0.5 });
  }),
);

it.effect("distinguishes no data from an invalid upstream record", () =>
  Effect.gen(function* () {
    const empty = yield* reportInput([]);
    expect(empty.cachedShare).toBeNull();
    const rejected = yield* reportInput([{ ...sample, cachedInputTokens: -1 }]).pipe(Effect.flip);
    expect(rejected._tag).toBe("SchemaError");
  }),
);
