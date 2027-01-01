import { expect, it } from "@effect/vitest";
import { limitNote, prepareTurn, readLoopNote, type ThreadContext } from "../src/context.ts";

const row = (type: string, text: string, runId = "done") => ({
  sourceThreadId: "thread",
  visibility: "local",
  item: { type, text, runId, status: "completed" },
});
const exchange = (request: string, answer: string) => [
  row("user_message", request),
  row("assistant_message", answer),
];

const defaults = {
  provider: "codex",
  threadId: "thread",
  idle: true,
  message: "next",
  canStartFresh: true,
  compactable: { usedTokens: 135_000, usedPercentage: 30 },
  rows: () => [],
  note: () => null,
};

it("keeps the original goal and replaces the note across fresh turns", () => {
  let request = "move the tests";
  for (let turn = 0; turn < 30; turn++) {
    const state = `checked step ${turn}`;
    const rows = exchange(request, `Details\n\n**Handoff:** ${state}`);
    const note = readLoopNote(rows, "thread", "done");
    expect(note).toEqual({ goal: "move the tests", state });
    const next = prepareTurn({ ...defaults, mode: "Loop", note: () => note });
    expect(next.fresh).toBe(true);
    expect(next.message.match(/checked step/g)).toHaveLength(1);
    expect(next.message).not.toContain("Details");
    request = next.message;
  }
});

it("caps UTF-8 bytes including escaping and bounds line counts", () => {
  for (const text of ["🤖", "ż", "\u0001", "字", "a\n"]) {
    const long = text.repeat(8_000);
    const note = limitNote({ goal: long, state: long });
    expect(new TextEncoder().encode(JSON.stringify(note)).length).toBeLessThanOrEqual(4096);
    expect(note.goal.split("\n").length + note.state.split("\n").length).toBeLessThanOrEqual(80);
    expect(JSON.stringify(note)).not.toMatch(/\\ud[89ab][0-9a-f]{2}/i);
  }
});

it("does not revive an earlier answer after a clear, missing or unsettled turn", () => {
  const rows = exchange("goal", "earlier");
  expect(readLoopNote(rows, "elsewhere", "done")).toBeNull();
  expect(readLoopNote(rows, "thread", null)).toBeNull();
  expect(readLoopNote(rows, "thread", "other")).toBeNull();
  expect(readLoopNote(exchange("/compact", "summary"), "thread", "done")).toBeNull();
  for (const flags of [
    { streaming: true },
    { phase: "commentary" },
    { delivery: "async" },
    { status: "failed" },
    { scheduledTaskId: "schedule" },
  ]) {
    expect(
      readLoopNote(
        rows.map((r) => ({ ...r, item: { ...r.item, ...flags } })),
        "thread",
        "done",
      ),
    ).toBeNull();
  }
  const reset = prepareTurn({ ...defaults, mode: "Loop" });
  expect(reset.message).not.toContain("Loop context");
  expect(readLoopNote(exchange(reset.message, "ok"), "thread", "done")).toEqual({
    goal: "next",
    state: "ok",
  });
});

it("avoids history access during normal sends, provider commands, and active work", () => {
  const unexpected = () => {
    throw new Error("unexpected access");
  };
  const send = (mode: ThreadContext["mode"], message: string, idle: boolean) =>
    prepareTurn({ ...defaults, mode, message, idle, rows: unexpected, note: unexpected });
  for (const mode of ["Loop", "Eager", "Stateless", "Standard"] as const) {
    for (const message of [" /clear", "/compact now", "/goal task"]) {
      expect(send(mode, message, true)).toEqual({ message, compact: false, fresh: false });
    }
    expect(send(mode, "next", false)).toEqual({ message: "next", compact: false, fresh: false });
  }
  expect(send("Standard", "next", true)).toEqual({ message: "next", compact: false, fresh: false });
  expect(
    prepareTurn({ ...defaults, mode: "Loop", canStartFresh: false, note: unexpected }).fresh,
  ).toBe(false);
});

it("applies provider thresholds only with a supported compaction and waits after an attempt", () => {
  const compact = (provider: string, usedTokens: number, usedPercentage: number) =>
    prepareTurn({
      ...defaults,
      mode: "Eager",
      provider,
      compactable: { usedTokens, usedPercentage },
    }).compact;
  expect(compact("codex", 134999, 90)).toBe(false);
  expect(compact("codex", 135000, 10)).toBe(true);
  expect(compact("claudeAgent", 250000, 54)).toBe(false);
  expect(compact("claudeAgent", 102000, 55)).toBe(true);
  expect(compact("pi", 149999, 50)).toBe(true);
  expect(compact("pi", 150000, 49)).toBe(true);
  expect(compact("fx", 200000, 80)).toBe(false);
  expect(prepareTurn({ ...defaults, mode: "Eager", compactable: null }).compact).toBe(false);
  const rows = [row("user_message", "/compact"), ...exchange("1", "ok"), ...exchange("2", "ok")];
  const send = () => prepareTurn({ ...defaults, mode: "Eager", rows: () => rows });
  expect(send().compact).toBe(false);
  rows.push(...exchange("3", "ok"));
  expect(send().compact).toBe(true);
});
