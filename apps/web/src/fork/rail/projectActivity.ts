import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import * as Atom from "effect/reactivity/Atom";

import { environmentThreadShells } from "~/state/threads";

export const projectRefKey = (ref: {
  readonly environmentId: string;
  readonly projectId: string;
}): string => `${ref.environmentId}:${ref.projectId}`;

// `updatedAt` also moves for background syncs, so only messages and runs count.
function threadActivityMs(thread: EnvironmentThreadShell): number {
  return Math.max(
    ...[
      thread.createdAt,
      thread.latestUserAuthoredMessageAt ?? thread.latestUserMessageAt,
      thread.latestRun?.startedAt,
      thread.latestRun?.completedAt,
    ].map((at) => (at ? Date.parse(at) : 0)),
  );
}

/** When each project was last worked in, by `environmentId:projectId`. */
export const projectActivityAtom = Atom.make((get): ReadonlyMap<string, number> => {
  const activity = new Map<string, number>();
  for (const thread of get(environmentThreadShells.quietThreadShellsAtom)) {
    const key = projectRefKey(thread);
    activity.set(key, Math.max(activity.get(key) ?? 0, threadActivityMs(thread)));
  }
  return activity;
}).pipe(Atom.withLabel("web-project-activity"));
