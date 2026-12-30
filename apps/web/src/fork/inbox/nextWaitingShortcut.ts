import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

import { useStableCallback } from "~/hooks/useStableCallback";
import { isMacPlatform } from "~/lib/utils";
import type { WaitingThread } from "./waitingThreads";
import { buildThreadRouteParams, resolveThreadRouteTarget } from "~/threadRoutes";

// The installed server validates keybinding commands, so a fork cannot add one to its config.
export const NEXT_WAITING_SHORTCUT_LABEL = isMacPlatform(navigator.platform)
  ? "⇧⌘U"
  : "Ctrl+Shift+U";

/** Opens the thread that asked last, or the one after the thread that is open. */
export function useNextWaitingShortcut(waiting: readonly WaitingThread[]): void {
  const router = useRouter();
  const openNext = useStableCallback(() => {
    const target = resolveThreadRouteTarget(router.state.matches.at(-1)?.params ?? {});
    const openKey = target?.kind === "server" ? scopedThreadKey(target.threadRef) : null;
    const next =
      waiting[(waiting.findIndex((entry) => entry.key === openKey) + 1) % waiting.length];
    if (next === undefined || next.key === openKey) {
      void router.navigate({ to: "/inbox" });
      return;
    }
    void router.navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(next.thread.environmentId, next.thread.id)),
    });
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Window keydown listener, held while mounted.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = isMacPlatform(navigator.platform) ? event.metaKey : event.ctrlKey;
      // `code` keeps the shortcut on the same key in the Russian layout.
      if (!mod || !event.shiftKey || event.altKey || event.repeat || event.code !== "KeyU") return;
      event.preventDefault();
      openNext();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openNext]);
}
