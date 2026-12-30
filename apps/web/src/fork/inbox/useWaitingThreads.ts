import { useAtomValue } from "@effect/atom-react";

import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";
import { waitingThreadsAtom, type WaitingThread } from "./waitingThreads";
import { useWaitingDismissalStore } from "./waitingDismissalStore";

/** Threads waiting for the user, without the ones they marked as not waiting. */
export function useWaitingThreads(): readonly WaitingThread[] {
  const waiting = useAtomValue(waitingThreadsAtom);
  const waitIdByThread = useWaitingDismissalStore((state) => state.waitIdByThread);
  return waiting.filter((entry) => waitIdByThread[entry.key] !== entry.waitId);
}

/** Whether the thread's last reply asks something the user has not answered or hidden. */
export function useThreadAsksQuestion(threadKey: string): boolean {
  const waitId = useAtomValue(waitingThreadsAtom, (waiting) => {
    const entry = waiting.find((candidate) => candidate.key === threadKey);
    return entry?.kind === "question" ? entry.waitId : null;
  });
  const hiddenWaitId = useWaitingDismissalStore((state) => state.waitIdByThread[threadKey]);
  return waitId !== null && waitId !== hiddenWaitId;
}

export const projectRefKey = (ref: {
  readonly environmentId: string;
  readonly projectId: string;
}): string => `${ref.environmentId}:${ref.projectId}`;

export function projectGroupsByRef(
  groups: readonly SidebarProjectSnapshot[],
): ReadonlyMap<string, SidebarProjectSnapshot> {
  return new Map(
    groups.flatMap((group) =>
      group.memberProjectRefs.map((ref) => [projectRefKey(ref), group] as const),
    ),
  );
}
