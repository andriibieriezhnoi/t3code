import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { resolveStorage } from "~/lib/storage";
import type { SpaceByProject, SpaceId } from "./spaces.logic";

/** Where a space was left, so coming back continues there. */
interface SpacePlace {
  readonly showsAll: boolean;
  readonly scopeKeys: readonly string[];
  readonly thread: ScopedThreadRef | null;
}

interface SpaceState {
  /** Null shows the projects of every space. */
  readonly current: SpaceId | null;
  readonly showsAll: boolean;
  readonly assigned: SpaceByProject;
  readonly places: Readonly<Partial<Record<SpaceId, SpacePlace>>>;
}

export const useSpaceStore = create<SpaceState>()(
  persist(
    (): SpaceState => ({
      current: null,
      showsAll: true,
      assigned: {},
      places: {},
    }),
    {
      name: "t3code:spaces:v1",
      storage: createJSONStorage(() =>
        resolveStorage(typeof window !== "undefined" ? window.localStorage : undefined),
      ),
    },
  ),
);
