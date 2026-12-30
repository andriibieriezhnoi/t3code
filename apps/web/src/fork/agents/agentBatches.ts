import { useAtomMount } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { isSubagentShellActive } from "@t3tools/client-runtime/state/thread-subagents";
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";

import { useDescendantSubagentShells } from "~/state/entities";
import { threadFamilies } from "~/state/threads";

export interface AgentBatch {
  readonly children: readonly OrchestrationV2ThreadShell[];
  readonly done: number;
}

/**
 * The agents a thread started for the user's latest message, plus older ones still at work.
 * Reads the thread's family, which holds finished agents, so mount it only for busy threads.
 */
export function useAgentBatch(thread: EnvironmentThreadShell): AgentBatch {
  useAtomMount(threadFamilies.mountAtom(thread.environmentId, thread.id, "agent-batch"));
  const since = Date.parse(thread.latestUserAuthoredMessageAt ?? "") || 0;
  const children = useDescendantSubagentShells(scopeThreadRef(thread.environmentId, thread.id))
    .filter(
      (child) =>
        child.lineage.parentThreadId === thread.id &&
        (isSubagentShellActive(child) || DateTime.toEpochMillis(child.createdAt) >= since),
    )
    .toSorted((a, b) => DateTime.toEpochMillis(a.createdAt) - DateTime.toEpochMillis(b.createdAt));
  return { children, done: children.filter((child) => !isSubagentShellActive(child)).length };
}
