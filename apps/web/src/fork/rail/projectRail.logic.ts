import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";
import type { ProjectRailFolder } from "./projectRailStore";

export interface ProjectRailSection {
  /** Null for the projects in no folder. */
  readonly folder: ProjectRailFolder | null;
  readonly shown: readonly SidebarProjectSnapshot[];
  readonly idle: readonly SidebarProjectSnapshot[];
}

/** Folders in the user's order, then the projects in none, each split into in-use and idle. */
export function buildProjectRailSections(input: {
  readonly groups: readonly SidebarProjectSnapshot[];
  readonly folders: readonly ProjectRailFolder[];
  readonly folderIdByProjectKey: Readonly<Record<string, string>>;
  readonly isInUse: (group: SidebarProjectSnapshot) => boolean;
}): readonly ProjectRailSection[] {
  const folderIds = new Set(input.folders.map((folder) => folder.id));
  const folderIdOf = (group: SidebarProjectSnapshot) => {
    const id = input.folderIdByProjectKey[group.projectKey];
    return id !== undefined && folderIds.has(id) ? id : null;
  };
  const section = (folder: ProjectRailFolder | null): ProjectRailSection => {
    const shown: SidebarProjectSnapshot[] = [];
    const idle: SidebarProjectSnapshot[] = [];
    for (const group of input.groups) {
      if (group.isScratch || folderIdOf(group) !== (folder?.id ?? null)) continue;
      (group.pinned || input.isInUse(group) ? shown : idle).push(group);
    }
    return { folder, shown, idle };
  };
  const unfiled = section(null);
  return [
    ...input.folders.map(section),
    ...(unfiled.shown.length + unfiled.idle.length > 0 ? [unfiled] : []),
  ];
}
