import { request } from "@t3tools/client-runtime/rpc";
import { createEnvironmentQueryAtomFamily } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { effectiveSnoozed } from "@t3tools/client-runtime/state/thread-settled";
import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-list";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import {
  isListedThreadLineage,
  ORCHESTRATION_V2_WS_METHODS,
} from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";

import { resolveOpenQuestion, type OpenQuestion } from "./openQuestion.logic";
import { connectionAtomRuntime } from "~/connection/runtime";
import { environmentThreadShells } from "~/state/threads";

/** What a thread waits for: a question in its last reply, or a request the server tracks. */
export type WaitingKind = "question" | "approval" | "input" | "action" | "request" | "limited";

export interface WaitingThread {
  readonly key: string;
  readonly thread: EnvironmentThreadShell;
  readonly kind: WaitingKind;
  /** Identifies this wait, so hiding it lasts until the thread runs again. */
  readonly waitId: string;
  readonly since: string;
  readonly open: OpenQuestion | null;
  readonly reply: string | null;
}

// Unanswered questions older than this are history, and each one costs a read at startup.
const MAX_QUESTION_AGE_MS = 14 * 24 * 60 * 60 * 1_000;
const CLOCK_INTERVAL_MS = 60_000;

// Each read builds a history window on the server, so startup must not ask for all at once.
const replyReads = Semaphore.makeUnsafe(3);

// The shell carries no message text. The key names a finished run, so its answer never changes.
const lastReplyAtom = createEnvironmentQueryAtomFamily(connectionAtomRuntime, {
  label: "web-waiting-threads:last-reply",
  staleTimeMs: Number.POSITIVE_INFINITY,
  idleTtlMs: 30 * 60_000,
  execute: (input: { readonly threadId: ThreadId; readonly completedAt: string }) =>
    request(ORCHESTRATION_V2_WS_METHODS.getThreadProjection, {
      threadId: input.threadId,
      acceptPrunedOffWindowMessages: true,
      fields: ["messages"],
    }).pipe(
      Effect.map((projection) => {
        // The server puts messages without a timeline item, often old prompts, after the newest
        // reply, so the array's end is not the latest message.
        let last: (typeof projection.messages)[number] | null = null;
        for (const message of projection.messages) {
          if (message.text.trim().length === 0) continue;
          if (
            last === null ||
            DateTime.toEpochMillis(message.createdAt) >= DateTime.toEpochMillis(last.createdAt)
          ) {
            last = message;
          }
        }
        return last?.role === "assistant" ? last.text : null;
      }),
      replyReads.withPermits(1),
    ),
});

function isOpenRootThread(thread: EnvironmentThreadShell, now: string): boolean {
  return (
    isListedThreadLineage(thread.lineage) &&
    thread.archivedAt === null &&
    thread.settledAt === null &&
    !effectiveSnoozed(thread, { now })
  );
}

function sameWaiting(before: readonly WaitingThread[], after: readonly WaitingThread[]): boolean {
  return (
    before.length === after.length &&
    before.every((entry, index) => {
      const next = after[index]!;
      return (
        entry.thread === next.thread && entry.waitId === next.waitId && entry.reply === next.reply
      );
    })
  );
}

/** Threads waiting for the user, newest first. */
export const waitingThreadsAtom = Atom.make((get): readonly WaitingThread[] => {
  // Snoozes end and questions age out by the clock alone.
  const timer = setTimeout(() => get.refreshSelf(), CLOCK_INTERVAL_MS);
  get.addFinalizer(() => clearTimeout(timer));
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const waiting: WaitingThread[] = [];
  for (const thread of get(environmentThreadShells.quietThreadShellsAtom)) {
    if (!isOpenRootThread(thread, now)) continue;
    const key = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
    const status = resolveThreadListStatus(thread);
    if (
      status === "approval" ||
      status === "input" ||
      status === "action" ||
      status === "request" ||
      status === "limited"
    ) {
      const since = thread.pendingUserInputAt ?? thread.latestRun?.startedAt ?? thread.updatedAt;
      waiting.push({
        key,
        thread,
        kind: status,
        waitId: `${status}:${since}`,
        since,
        open: null,
        reply: null,
      });
      continue;
    }
    const completedAt = thread.latestRun?.completedAt;
    if (status !== "ready" || thread.latestRun?.status !== "completed" || !completedAt) continue;
    if (nowMs - Date.parse(completedAt) > MAX_QUESTION_AGE_MS) continue;
    const reply = AsyncResult.getOrElse(
      get(
        lastReplyAtom({
          environmentId: thread.environmentId,
          input: { threadId: thread.id, completedAt },
        }),
      ),
      () => null,
    );
    const open = reply === null ? null : resolveOpenQuestion(reply);
    if (open === null) continue;
    waiting.push({
      key,
      thread,
      kind: "question",
      waitId: `question:${completedAt}`,
      since: completedAt,
      open,
      reply,
    });
  }
  return waiting.toSorted((a, b) => b.since.localeCompare(a.since));
}).pipe(Atom.withEquality(sameWaiting), Atom.withLabel("web-waiting-threads"));
