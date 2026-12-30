import {
  threadPullRequestKeyOf,
  threadPullRequestsOf,
} from "@t3tools/client-runtime/thread-pull-requests";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { threadGroups } from "@t3tools/client-runtime/state/thread-groups";
import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-status";
import { isListedThreadLineage } from "@t3tools/contracts/orchestrationV2";
import type { ThreadPullRequestLink } from "@t3tools/contracts/threadPullRequest";

export interface ThreadReview {
  readonly thread: EnvironmentThreadShell;
  readonly link: ThreadPullRequestLink;
}

export interface RunningEntry {
  readonly thread: EnvironmentThreadShell;
  /** Threads an agent launched into this thread's group. */
  readonly launched: readonly EnvironmentThreadShell[];
}

export interface ThreadActivity {
  readonly running: readonly RunningEntry[];
  readonly reviews: readonly ThreadReview[];
}

export function isThreadRunning(thread: EnvironmentThreadShell): boolean {
  const status = resolveThreadListStatus(thread);
  return status === "preparing" || status === "working" || status === "waiting";
}

/** Only the shared group ties a launched thread to its launcher: the server keeps no parent for it. */
const isLaunchedByAgent = (thread: EnvironmentThreadShell) =>
  thread.source.createdBy === "agent" && thread.source.creationSource === "mcp";

function nestLaunched(
  running: readonly EnvironmentThreadShell[],
  listed: readonly EnvironmentThreadShell[],
): RunningEntry[] {
  const groups = threadGroups(listed);
  const entries = new Map<string, RunningEntry>();
  for (const thread of running) {
    const members = thread.group ? (groups.get(thread.group.id) ?? []) : [];
    const lead =
      members
        .filter((member) => !isLaunchedByAgent(member))
        .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))[0] ?? thread;
    const since = lead.latestUserAuthoredMessageAt ?? "";
    const launched = members.filter(
      (member) =>
        isLaunchedByAgent(member) && (isThreadRunning(member) || member.createdAt >= since),
    );
    const nests = lead === thread ? !isLaunchedByAgent(thread) : isLaunchedByAgent(thread);
    const entry = nests ? { thread: lead, launched } : { thread, launched: [] };
    const key = `${entry.thread.environmentId}:${entry.thread.id}`;
    if (!entries.has(key)) entries.set(key, entry);
  }
  return [...entries.values()];
}

const newestFirst = (a: string | null | undefined, b: string | null | undefined) =>
  (b ?? "").localeCompare(a ?? "");

/** What the threads are doing, apart from the ones waiting for the user, which list on their own. */
export function resolveThreadActivity(threads: readonly EnvironmentThreadShell[]): ThreadActivity {
  const running: EnvironmentThreadShell[] = [];
  const listed: EnvironmentThreadShell[] = [];
  const reviews = new Map<string, ThreadReview>();
  for (const thread of threads) {
    if (!isListedThreadLineage(thread.lineage) || thread.archivedAt !== null) continue;
    listed.push(thread);
    for (const link of threadPullRequestsOf(thread)) {
      if (link.snapshot?.state !== "open") continue;
      const key = threadPullRequestKeyOf(link);
      if (!reviews.has(key)) reviews.set(key, { thread, link });
    }
    if (isThreadRunning(thread)) running.push(thread);
  }
  return {
    running: nestLaunched(
      running.toSorted((a, b) => newestFirst(a.latestRun?.startedAt, b.latestRun?.startedAt)),
      listed,
    ),
    reviews: [...reviews.values()].toSorted((a, b) =>
      newestFirst(a.link.snapshot?.updatedAt, b.link.snapshot?.updatedAt),
    ),
  };
}
