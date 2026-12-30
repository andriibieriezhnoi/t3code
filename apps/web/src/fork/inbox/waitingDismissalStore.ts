import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { resolveStorage } from "~/lib/storage";

// One entry per thread, so only threads deleted since keep a stale one.
const MAX_ENTRIES = 500;

interface WaitingDismissalState {
  /** The wait each thread was hidden for. A new run starts a new wait, which shows again. */
  readonly waitIdByThread: Readonly<Record<string, string>>;
  readonly dismiss: (threadKey: string, waitId: string) => void;
  readonly restore: (threadKey: string) => void;
}

export const useWaitingDismissalStore = create<WaitingDismissalState>()(
  persist(
    (set) => ({
      waitIdByThread: {},
      dismiss: (threadKey, waitId) =>
        set((state) => {
          const { [threadKey]: _previous, ...rest } = state.waitIdByThread;
          return {
            waitIdByThread: Object.fromEntries(
              [...Object.entries(rest), [threadKey, waitId] as const].slice(-MAX_ENTRIES),
            ),
          };
        }),
      restore: (threadKey) =>
        set((state) => {
          const { [threadKey]: _removed, ...waitIdByThread } = state.waitIdByThread;
          return { waitIdByThread };
        }),
    }),
    {
      name: "t3code:waiting-dismissals:v1",
      storage: createJSONStorage(() =>
        resolveStorage(typeof window !== "undefined" ? window.localStorage : undefined),
      ),
      partialize: (state) => ({ waitIdByThread: state.waitIdByThread }),
    },
  ),
);
