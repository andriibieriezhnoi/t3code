import { effectiveSnoozed } from "@t3tools/client-runtime/state/thread-settled";
import { hasUnseenCompletion } from "@t3tools/client-runtime/state/thread-status";
import { isListedThreadLineage } from "@t3tools/contracts/orchestrationV2";
import * as Atom from "effect/reactivity/Atom";

import { environmentThreadShells } from "~/state/threads";
import { projectRefKey } from "./projectActivity";

const sameKeys = (before: ReadonlySet<string>, after: ReadonlySet<string>): boolean =>
  before.size === after.size && [...before].every((key) => after.has(key));

/** Projects with a finished thread the user has not opened since, by `projectRefKey`. */
export const unreadProjectsAtom = Atom.make((get): ReadonlySet<string> => {
  const now = new Date().toISOString();
  return new Set(
    get(environmentThreadShells.quietThreadShellsAtom)
      .filter(
        (thread) =>
          hasUnseenCompletion(thread) &&
          isListedThreadLineage(thread.lineage) &&
          thread.archivedAt === null &&
          thread.settledAt === null &&
          !effectiveSnoozed(thread, { now }),
      )
      .map(projectRefKey),
  );
}).pipe(Atom.withEquality(sameKeys), Atom.withLabel("web-unread-projects"));
