import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { resolveStorage } from "~/lib/storage";

const MAX_ENTRIES = 500;

interface SentDraftState {
  readonly sentKeys: readonly string[];
  readonly setSent: (key: string, sent: boolean) => void;
}

/** Message drafts the user marked as sent, on this device. */
export const useSentDraftStore = create<SentDraftState>()(
  persist(
    (set) => ({
      sentKeys: [],
      setSent: (key, sent) =>
        set((state) => {
          const others = state.sentKeys.filter((entry) => entry !== key);
          return { sentKeys: sent ? [...others, key].slice(-MAX_ENTRIES) : others };
        }),
    }),
    {
      name: "t3code:sent-drafts:v1",
      storage: createJSONStorage(() =>
        resolveStorage(typeof window !== "undefined" ? window.localStorage : undefined),
      ),
      partialize: (state) => ({ sentKeys: state.sentKeys }),
    },
  ),
);
