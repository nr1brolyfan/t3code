import {
  modes,
  planContext,
  extractNote,
  type Note,
  type Strategy,
  type WindowUsage,
} from "@fork/context/strategy";
import type { ContextMenuItem } from "@t3tools/contracts/ipc";
export { Strategy, eagerLimit, limitNote, type Note } from "@fork/context/strategy";

export type StrategyAction = "context" | `context:${Strategy}`;
export function strategyMenu(mode: Strategy): ContextMenuItem<StrategyAction> {
  return {
    id: "context",
    label: `Context: ${mode}`,
    children: modes.map((name) => ({
      id: `context:${name}`,
      label: name,
      checked: name === mode,
    })),
  };
}

export const selectedStrategy = (action: string) =>
  modes.find((name) => action === `context:${name}`);

interface Row {
  readonly sourceThreadId: string;
  readonly visibility: string;
  readonly item: {
    readonly type: string;
    readonly runId: string | null;
    readonly status: string;
    readonly text?: string | undefined;
    readonly streaming?: boolean | undefined;
    readonly phase?: string | undefined;
    readonly delivery?: string | undefined;
    readonly scheduledTaskId?: string | undefined;
  };
}

export function readLoopNote(
  rows: readonly Row[],
  threadId: string,
  completed: string | null,
): Note | null {
  if (completed === null) return null;
  let answer = "";
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]!;
    if (row.sourceThreadId !== threadId || row.visibility !== "local") continue;
    const { item } = row;
    if (item.type === "user_message") {
      if (
        item.runId !== completed ||
        item.scheduledTaskId ||
        !item.text ||
        item.text.trimStart().startsWith("/")
      )
        return null;
      return answer ? extractNote(item.text, answer) : null;
    }
    if (
      !answer &&
      item.type === "assistant_message" &&
      item.runId === completed &&
      item.status === "completed" &&
      !item.streaming &&
      !item.delivery &&
      (!item.phase || item.phase === "final_answer")
    )
      answer = item.text?.trim() ?? "";
  }
  return null;
}

/** Cool down for three user turns even if a compaction failed or left a large context. */
function recentlyCompacted(rows: readonly Row[], threadId: string) {
  let messages = 0;
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]!;
    if (row.sourceThreadId !== threadId) continue;
    const { item } = row;
    if (item.type === "compaction") return true;
    if (item.type !== "user_message") continue;
    if (/^\/compact(?:\s|$)/i.test(item.text ?? "")) return true;
    if (++messages >= 3) break;
  }
  return false;
}

export interface ThreadContext {
  readonly mode: Strategy;
  readonly compactable: WindowUsage | null;
  readonly note: () => Note | null;
  readonly provider: string;
  readonly idle: boolean;
}

export function prepareTurn(
  input: ThreadContext & {
    readonly threadId: string;
    readonly message: string;
    readonly canStartFresh: boolean;
    readonly rows: () => readonly Row[];
  },
) {
  const examine = input.idle && !input.message.trimStart().startsWith("/");
  return planContext({
    ...input,
    recentlyCompacted:
      examine && input.mode === "Eager" && recentlyCompacted(input.rows(), input.threadId),
    previous: examine && input.mode === "Loop" && input.canStartFresh ? input.note() : null,
  });
}
