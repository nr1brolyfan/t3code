import { limitNote, readLoopNote, type Note } from "@fork/integration/context";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { T, useGT } from "gt-react";
import { useState } from "react";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { environmentThreadDetails } from "../../state/threads";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Textarea } from "../ui/textarea";

// Read the full rows on demand: the quiet projection omits every assistant's text.
export function useLoopNote(ref: ScopedThreadRef, scope: string, completed: string | null) {
  const key = scope ? JSON.stringify([scope, completed]) : "";
  const [edit, setEdit] = useState<{ key: string; note: Note | null } | null>(null);
  const read = () => {
    if (edit?.key === key) return edit.note;
    if (completed === null) return null;
    const rows = appAtomRegistry.get(environmentThreadDetails.visibleTurnItemsAtom(ref));
    return readLoopNote(rows, ref.threadId, completed);
  };
  return { key, read, save: (note: Note | null) => setEdit({ key, note }) };
}

export function LoopNote({ read, save }: Omit<ReturnType<typeof useLoopNote>, "key">) {
  const gt = useGT();
  const [draft, setDraft] = useState<Note | null>(null);
  const apply = (note: Note | null) => {
    save(note);
    setDraft(null);
  };
  const limited = draft && limitNote(draft);
  const tooLong =
    draft &&
    limited &&
    (limited.goal !== draft.goal.trim() || limited.state !== draft.state.trim());
  return (
    <Dialog
      open={draft !== null}
      onOpenChange={(open) => {
        if (!open) setDraft(null);
      }}
    >
      <Button size="sm" variant="ghost" onClick={() => setDraft(read() ?? { goal: "", state: "" })}>
        <T>Handoff</T>
      </Button>
      <DialogPopup className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            <T>Loop handoff</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              These fields will be included in the next message. Edits last until you leave this
              chat or a new turn starts.
            </T>
          </DialogDescription>
        </DialogHeader>
        {draft && (
          <DialogPanel>
            <label className="block text-sm">
              <T>Goal</T>
              <Textarea
                value={draft.goal}
                rows={3}
                maxLength={800}
                onChange={(event) => setDraft({ ...draft, goal: event.target.value })}
              />
            </label>
            <label className="block text-sm">
              <T>Handoff</T>
              <Textarea
                value={draft.state}
                rows={7}
                maxLength={2400}
                onChange={(event) => setDraft({ ...draft, state: event.target.value })}
              />
            </label>
            {tooLong && (
              <p role="alert">{gt`Shorten the text to fit 20 goal lines, 60 handoff lines and 4 KiB total.`}</p>
            )}
          </DialogPanel>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => apply(null)}>
            <T>Clear</T>
          </Button>
          <Button disabled={!!tooLong} onClick={() => apply(limited)}>
            <T>Apply</T>
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
