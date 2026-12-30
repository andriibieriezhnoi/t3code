import { useAtomValue } from "@effect/atom-react";
import { request } from "@t3tools/client-runtime/rpc";
import { createEnvironmentQueryAtomFamily } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import { ORCHESTRATION_V2_WS_METHODS } from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { useGT } from "gt-react";

import { connectionAtomRuntime } from "~/connection/runtime";
import { asksQuestion } from "./asksQuestion";

// Each read builds a history window on the server, so startup must not ask for all at once.
const replyReads = Semaphore.makeUnsafe(3);

// The shell carries no message text. The key names a finished run, so its answer never changes.
const lastReplyAsksAtom = createEnvironmentQueryAtomFamily(connectionAtomRuntime, {
  label: "web-question-status:last-reply",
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
        return last?.role === "assistant" && asksQuestion(last.text);
      }),
      replyReads.withPermits(1),
    ),
});

const noQuestionAtom = Atom.make(AsyncResult.success(false));

/** The badge of a finished thread whose last reply asks the user something, or null. */
export function useQuestionStatus(thread: EnvironmentThreadShell, applies: boolean) {
  const gt = useGT();
  const run = thread.latestRun;
  const completedAt =
    applies && thread.settledAt === null && run?.status === "completed" ? run.completedAt : null;
  const asks = useAtomValue(
    completedAt
      ? lastReplyAsksAtom({
          environmentId: thread.environmentId,
          input: { threadId: thread.id, completedAt },
        })
      : noQuestionAtom,
  );
  if (!AsyncResult.getOrElse(asks, () => false)) return null;
  return {
    label: gt({ context: "thread status: the agent's last reply asks the user" })`Question`,
    icon: "input" as const,
    className: "text-indigo-600 dark:text-indigo-300",
  };
}
