import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { useGT, useMessages } from "gt-react";

import { newMessageId } from "~/lib/utils";
import { readThreadShell } from "~/state/entities";
import { threadEnvironment } from "~/state/threads";
import { useOrchestrationCommand } from "~/state/use-orchestration-command";
import type { WaitingThread } from "./waitingThreads";
import { stackedThreadToast, toastManager } from "~/components/ui/toast";
import { useWaitingDismissalStore } from "./waitingDismissalStore";

/** Answers a thread's open question from outside its chat. Resolves to whether it was sent. */
export function useReplyToThread(): (entry: WaitingThread, text: string) => Promise<boolean> {
  const gt = useGT();
  const m = useMessages();
  const startTurn = useOrchestrationCommand(threadEnvironment.startTurn, { reportFailure: false });
  const dismiss = useWaitingDismissalStore((state) => state.dismiss);
  return async (entry, text) => {
    const { thread } = entry;
    const threadRef = scopeThreadRef(thread.environmentId, thread.id);
    // Another device may have answered since this card was drawn; "yes" must not land on a new question.
    const current = readThreadShell(threadRef);
    if (current?.latestRun?.runId !== thread.latestRun?.runId) {
      toastManager.add(
        stackedThreadToast({
          type: "warning",
          title: gt`Reply not sent`,
          description: gt`This thread has moved on since the question. Open it to see the latest message.`,
        }),
      );
      return false;
    }
    const result = await startTurn({
      environmentId: thread.environmentId,
      input: {
        threadId: thread.id,
        message: { messageId: newMessageId(), role: "user", text, attachments: [] },
        runtimeMode: thread.runtimeMode,
        interactionMode: thread.interactionMode,
      },
    });
    if (result._tag === "Success") {
      dismiss(entry.key, entry.waitId);
      return true;
    }
    if (!isAtomCommandInterrupted(result)) {
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title: gt`Could not send the reply`,
          description:
            thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt`The request failed.`,
        }),
      );
    }
    return false;
  };
}
