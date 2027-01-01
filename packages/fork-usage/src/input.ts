export interface InputSample {
  readonly fresh: number;
  readonly read: number;
  readonly written: number;
}

/** Weight by tokens, so a tiny cached request cannot mask a large cold one. */
export function summarizeInput(samples: Iterable<InputSample>) {
  let total = 0;
  let cached = 0;
  for (const sample of samples) {
    total += sample.fresh + sample.read + sample.written;
    cached += sample.read;
  }
  return { total, cached, cachedShare: total === 0 ? null : cached / total };
}
