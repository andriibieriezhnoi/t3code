import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { ScopedProjectRef } from "@t3tools/contracts/environment";

export const SPACE_IDS = ["work", "personal"] as const;
export type SpaceId = (typeof SPACE_IDS)[number];

export type SpaceByProject = Readonly<Record<string, SpaceId>>;

interface SpaceProject {
  readonly environmentId: EnvironmentId;
  readonly id: ProjectId;
  readonly title: string;
  readonly isScratch?: true | undefined;
}

interface SpaceProjectGroup {
  readonly projectKey: string;
  readonly isScratch?: true | undefined;
  readonly memberProjects: readonly (SpaceProject & { readonly createdAt: string })[];
  readonly memberProjectRefs: readonly ScopedProjectRef[];
}

/** Titles of the projects that start in Personal, from the build's untracked `.env.local`. */
const PERSONAL_BY_DEFAULT: ReadonlySet<string> = new Set(
  String(import.meta.env.VITE_PERSONAL_PROJECTS ?? "")
    .split(",")
    .map((title) => title.trim())
    .filter(Boolean),
);

const spaceProjectKey = (project: Pick<SpaceProject, "environmentId" | "id">) =>
  `${project.environmentId}:${project.id}`;

/** Null for threads without a project, which belong to every space. */
export function spaceOfProject(assigned: SpaceByProject, project: SpaceProject): SpaceId | null {
  if (project.isScratch) return null;
  return (
    assigned[spaceProjectKey(project)] ??
    (PERSONAL_BY_DEFAULT.has(project.title) ? "personal" : "work")
  );
}

export function spaceOfGroup(assigned: SpaceByProject, group: SpaceProjectGroup): SpaceId | null {
  const member = group.memberProjects[0];
  return group.isScratch || !member ? null : spaceOfProject(assigned, member);
}

export const isInSpace = (current: SpaceId | null, space: SpaceId | null): boolean =>
  current === null || space === null || space === current;

export const groupsInSpace = <Group extends SpaceProjectGroup>(
  assigned: SpaceByProject,
  groups: readonly Group[],
  current: SpaceId | null,
): readonly Group[] => groups.filter((group) => isInSpace(current, spaceOfGroup(assigned, group)));

export function assignGroup(
  assigned: SpaceByProject,
  group: SpaceProjectGroup,
  space: SpaceId,
): SpaceByProject {
  return {
    ...assigned,
    ...Object.fromEntries(group.memberProjects.map((member) => [spaceProjectKey(member), space])),
  };
}

const JUST_ADDED_MS = 5 * 60_000;

/** Projects added moments ago, which join the space that is open. */
export function justAddedGroups<Group extends SpaceProjectGroup>(
  assigned: SpaceByProject,
  groups: readonly Group[],
  nowMs: number,
): readonly Group[] {
  return groups.filter(
    (group) =>
      !group.isScratch &&
      group.memberProjects.length > 0 &&
      group.memberProjects.every(
        (member) =>
          assigned[spaceProjectKey(member)] === undefined &&
          nowMs - Date.parse(member.createdAt) < JUST_ADDED_MS,
      ),
  );
}

export interface SpaceSelection {
  readonly current: SpaceId | null;
  /** The space's own "All projects". */
  readonly showsAll: boolean;
  readonly scopeKeys: readonly string[];
}

/**
 * Keeps the sidebar's project scope inside the open space. Links, history and the palette widen the
 * scope to the thread they open; a project of another space there opens that space.
 */
export function reconcileSpace(
  assigned: SpaceByProject,
  groups: readonly SpaceProjectGroup[],
  selection: SpaceSelection,
): SpaceSelection {
  const { current, scopeKeys } = selection;
  if (current === null) return selection;
  const opened = groups.findLast(
    (group) =>
      scopeKeys.includes(group.projectKey) && !isInSpace(current, spaceOfGroup(assigned, group)),
  );
  if (opened) {
    const space = spaceOfGroup(assigned, opened);
    return {
      current: space,
      showsAll: true,
      scopeKeys: groupsInSpace(assigned, groups, space).map((group) => group.projectKey),
    };
  }
  if (!selection.showsAll && scopeKeys.length > 0) return selection;
  const all = groupsInSpace(assigned, groups, current).map((group) => group.projectKey);
  const unchanged = all.length === scopeKeys.length && all.every((key) => scopeKeys.includes(key));
  return { current, showsAll: true, scopeKeys: unchanged ? scopeKeys : all };
}

type ListQuery = {
  readonly environmentId: EnvironmentId;
  readonly projectIds?: ReadonlyArray<ProjectId>;
};

const PROJECTS_PER_QUERY = 100;

/** Pull-request reads narrowed to `inSpace`. A read without ids covers its whole environment. */
export function limitListQueries<Project extends SpaceProject>(
  queries: ReadonlyArray<ListQuery>,
  projects: ReadonlyArray<Project>,
  inSpace: (project: Project) => boolean,
): ReadonlyArray<ListQuery> {
  return queries.flatMap((query): ReadonlyArray<ListQuery> => {
    const asked = projects.filter(
      (project) =>
        project.environmentId === query.environmentId &&
        (query.projectIds === undefined || query.projectIds.includes(project.id)),
    );
    const ids = asked.filter(inSpace).map((project) => project.id);
    if (ids.length === asked.length) return [query];
    return Array.from({ length: Math.ceil(ids.length / PROJECTS_PER_QUERY) }, (_, page) => ({
      environmentId: query.environmentId,
      projectIds: ids.slice(page * PROJECTS_PER_QUERY, (page + 1) * PROJECTS_PER_QUERY),
    }));
  });
}
