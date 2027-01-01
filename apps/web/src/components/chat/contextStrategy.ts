import { Strategy, selectedStrategy, strategyMenu } from "@fork/integration/context";
import { msg, type M } from "gt-react";
import {
  readLocalStorageValue,
  useLocalStorage,
  writeLocalStorageValue,
} from "../../hooks/useLocalStorage";

type Workspace = {
  readonly environmentId: string;
  readonly id: string;
  readonly projectId: string;
  readonly worktreePath: string | null;
};

// Persist the preference only. The thread transcript remains the sole source of notes.
export const storageKey = (thread: Workspace) =>
  `fork:context:v1:${JSON.stringify([thread.environmentId, thread.projectId, thread.id, thread.worktreePath])}`;

export function contextMenu(thread: Workspace) {
  return strategyMenu(readLocalStorageValue(storageKey(thread), "Standard", Strategy));
}

export function useContextStrategy(thread: Workspace | undefined) {
  return useLocalStorage(thread ? storageKey(thread) : "fork:context:draft", "Standard", Strategy);
}

export const strategyDescription = {
  Eager: msg(
    "Compact before sending at 135k tokens for Codex, 55% for Claude, or 50% or 150k tokens for other supported providers.",
  ),
  Stateless: msg("Each new message starts a fresh session without previous history."),
  Loop: msg("Start fresh with the previous goal and a short note from the last answer."),
};

export async function chooseStrategy(
  thread: Workspace,
  action: string,
  confirm: (message: string) => Promise<boolean>,
  m: M,
) {
  const mode = selectedStrategy(action);
  if (!mode) return;
  if (
    mode !== "Standard" &&
    !(await confirm(
      `${mode}: ${m(strategyDescription[mode])}\n\n${m(msg("Applies to idle chats on this device. Messages stay visible. Switching back cannot restore the old session."))}`,
    ))
  )
    return;
  writeLocalStorageValue(storageKey(thread), mode, "Standard", Strategy);
}
