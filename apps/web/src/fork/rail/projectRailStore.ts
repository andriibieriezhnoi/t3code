import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { useMediaQuery } from "~/hooks/useMediaQuery";
import { resolveStorage } from "~/lib/storage";
import { randomUUID } from "~/lib/utils";

export interface ProjectRailFolder {
  readonly id: string;
  readonly name: string;
}

interface ProjectRailState {
  readonly expanded: boolean;
  readonly folders: readonly ProjectRailFolder[];
  readonly folderIdByProjectKey: Readonly<Record<string, string>>;
  /** The folder whose name is open; `projectKey` moves into it once a new folder is named. */
  readonly editing: { readonly folderId: string; readonly projectKey?: string } | null;
  readonly setExpanded: (expanded: boolean) => void;
  /** Adds an unnamed folder and opens its name for editing, which needs the wide rail. */
  readonly createFolder: (projectKey: string) => void;
  readonly moveProject: (projectKey: string, folderId: string | null) => void;
  readonly editFolder: (folderId: string) => void;
  /** Without a name, a folder that never had one goes away. */
  readonly finishEditing: (folderId: string, name: string) => void;
  readonly shiftFolder: (folderId: string, by: -1 | 1) => void;
  readonly removeFolder: (folderId: string) => void;
}

function withoutFolder(state: ProjectRailState, folderId: string) {
  return {
    folders: state.folders.filter((folder) => folder.id !== folderId),
    folderIdByProjectKey: Object.fromEntries(
      Object.entries(state.folderIdByProjectKey).filter(([, id]) => id !== folderId),
    ),
  };
}

export const useProjectRailStore = create<ProjectRailState>()(
  persist(
    (set) => ({
      expanded: true,
      folders: [],
      folderIdByProjectKey: {},
      editing: null,
      setExpanded: (expanded) => set({ expanded }),
      createFolder: (projectKey) =>
        set((state) => {
          const id = randomUUID();
          return {
            expanded: true,
            editing: { folderId: id, projectKey },
            folders: [...state.folders, { id, name: "" }],
          };
        }),
      moveProject: (projectKey, folderId) =>
        set((state) => {
          const { [projectKey]: _previous, ...rest } = state.folderIdByProjectKey;
          return {
            folderIdByProjectKey: folderId === null ? rest : { ...rest, [projectKey]: folderId },
          };
        }),
      editFolder: (folderId) => set({ editing: { folderId }, expanded: true }),
      finishEditing: (folderId, name) =>
        set((state) => {
          const folder = state.folders.find((candidate) => candidate.id === folderId);
          const nextName = name.trim() || folder?.name;
          if (!nextName) return { editing: null, ...withoutFolder(state, folderId) };
          const projectKey = state.editing?.projectKey;
          return {
            editing: null,
            folderIdByProjectKey:
              projectKey === undefined
                ? state.folderIdByProjectKey
                : { ...state.folderIdByProjectKey, [projectKey]: folderId },
            folders: state.folders.map((candidate) =>
              candidate.id === folderId ? { ...candidate, name: nextName } : candidate,
            ),
          };
        }),
      shiftFolder: (folderId, by) =>
        set((state) => {
          const from = state.folders.findIndex((folder) => folder.id === folderId);
          const moved = state.folders[from];
          const to = from + by;
          if (moved === undefined || to < 0 || to >= state.folders.length) return state;
          return { folders: state.folders.toSpliced(from, 1).toSpliced(to, 0, moved) };
        }),
      removeFolder: (folderId) => set((state) => withoutFolder(state, folderId)),
    }),
    {
      name: "t3code:project-rail:v1",
      storage: createJSONStorage(() =>
        resolveStorage(typeof window !== "undefined" ? window.localStorage : undefined),
      ),
      partialize: ({ expanded, folders, folderIdByProjectKey }) => ({
        expanded,
        folders: folders.filter((folder) => folder.name !== ""),
        folderIdByProjectKey,
      }),
    },
  ),
);

// Below this width project names would leave the chat too little room.
const WIDE_RAIL_QUERY = "(min-width: 1200px)";

export const windowFitsWideRail = () => window.matchMedia(WIDE_RAIL_QUERY).matches;

export function useProjectRailWidth(): {
  readonly canExpand: boolean;
  readonly expanded: boolean;
} {
  const canExpand = useMediaQuery(WIDE_RAIL_QUERY);
  const expanded = useProjectRailStore((state) => state.expanded);
  return { canExpand, expanded: canExpand && expanded };
}
