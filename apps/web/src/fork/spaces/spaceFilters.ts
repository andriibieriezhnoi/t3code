import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";

import { useSortedProjectGroups } from "~/components/CommandPaletteLookups";
import { readProjects, readVisibleThreadShells } from "~/state/entities";
import { groupsInSpace, isInSpace, limitListQueries, spaceOfProject } from "./spaces.logic";
import { useSpaceStore } from "./spaceStore";

export function isProjectInOpenSpace(project: EnvironmentProject): boolean {
  const { assigned, current } = useSpaceStore.getState();
  return isInSpace(current, spaceOfProject(assigned, project));
}

/** The open space's projects, or all of them when it has none. */
export function homeProjects(
  projects: ReadonlyArray<EnvironmentProject>,
): ReadonlyArray<EnvironmentProject> {
  const own = projects.filter((project) => project.isScratch !== true).filter(isProjectInOpenSpace);
  return own.length > 0 ? projects.filter(isProjectInOpenSpace) : projects;
}

/** The palette's project groups, without those of the other space. */
export function useSpaceProjectGroups(
  environmentLabelById: Parameters<typeof useSortedProjectGroups>[0],
) {
  const groups = useSortedProjectGroups(environmentLabelById);
  const current = useSpaceStore((state) => state.current);
  const assigned = useSpaceStore((state) => state.assigned);
  return [...groupsInSpace(assigned, groups, current)];
}

/** Whether a palette thread row belongs in the open space's recent threads. */
export function useIsRecentInSpace(): (item: { readonly value: string }) => boolean {
  const current = useSpaceStore((state) => state.current);
  const assigned = useSpaceStore((state) => state.assigned);
  if (current === null) return () => true;
  const foreignProjects = new Set(
    readProjects()
      .filter((project) => !isInSpace(current, spaceOfProject(assigned, project)))
      .map((project) => `${project.environmentId}:${project.id}`),
  );
  const foreignRows = new Set(
    readVisibleThreadShells()
      .filter((thread) => foreignProjects.has(`${thread.environmentId}:${thread.projectId}`))
      .map((thread) => `thread:${thread.environmentId}:${thread.id}`),
  );
  return (item) => !foreignRows.has(item.value);
}

/** Narrows the pull-request page's reads to the open space. */
export function useSpaceListQueries() {
  const current = useSpaceStore((state) => state.current);
  const assigned = useSpaceStore((state) => state.assigned);
  return (
    queries: Parameters<typeof limitListQueries>[0],
    projects: ReadonlyArray<EnvironmentProject>,
  ) =>
    current === null
      ? queries
      : limitListQueries(queries, projects, (project) =>
          isInSpace(current, spaceOfProject(assigned, project)),
        );
}
