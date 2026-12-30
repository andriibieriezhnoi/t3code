import type { ContextMenuItem } from "@t3tools/contracts/ipc";
import { useGT } from "gt-react";

import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";
import { spaceOfGroup } from "~/fork/spaces/spaces.logic";
import { useSpaceStore } from "~/fork/spaces/spaceStore";
import { moveGroupToSpace } from "~/fork/spaces/useSpaces";
import { useProjectRailStore, windowFitsWideRail } from "./projectRailStore";

/** The "Move to space" and "Move to folder" entries of a project's context menu. */
export function useRailFolderMenu() {
  const gt = useGT();
  return {
    items(group: SidebarProjectSnapshot): ContextMenuItem<string>[] {
      if (group.isScratch) return [];
      const rail = useProjectRailStore.getState();
      const folders = rail.folders.filter((folder) => folder.name !== "");
      const folderId = folders.find(
        (folder) => folder.id === rail.folderIdByProjectKey[group.projectKey],
      )?.id;
      const space = spaceOfGroup(useSpaceStore.getState().assigned, group);
      return [
        {
          id: "space",
          label: gt`Move to space`,
          children: [
            { id: "space-work", label: gt`Work`, checked: space === "work" },
            { id: "space-personal", label: gt`Personal`, checked: space === "personal" },
          ],
        },
        {
          id: "folder",
          label: gt`Move to folder`,
          icon: "folder",
          children: [
            ...folders.map((folder) => ({
              id: `folder:${folder.id}`,
              label: folder.name,
              checked: folder.id === folderId,
            })),
            { id: "folder-none", label: gt`No folder`, checked: !folderId },
            {
              id: "folder-new",
              label: gt`New folder…`,
              separatorBefore: true,
              disabled: !windowFitsWideRail(),
            },
          ],
        },
      ];
    },
    /** Runs a click on one of `items`; false when the click is not ours. */
    handle(group: SidebarProjectSnapshot, clicked: string | null): boolean {
      const rail = useProjectRailStore.getState();
      if (clicked === "space-work") moveGroupToSpace(group, "work");
      else if (clicked === "space-personal") moveGroupToSpace(group, "personal");
      else if (clicked === "folder-none") rail.moveProject(group.projectKey, null);
      else if (clicked === "folder-new") rail.createFolder(group.projectKey);
      else if (clicked?.startsWith("folder:"))
        rail.moveProject(group.projectKey, clicked.slice("folder:".length));
      else return false;
      return true;
    },
  };
}
