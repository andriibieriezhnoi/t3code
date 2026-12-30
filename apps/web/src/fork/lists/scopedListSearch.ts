import { selectProjectGroupingSettings } from "@t3tools/client-runtime/state/project-grouping";
import { mSource } from "gt-react";

import {
  readIssueListPreferences,
  type IssueListPreferences,
} from "~/components/issue/issueListPreferences";
import {
  readPullRequestListPreferences,
  type PullRequestListPreferences,
} from "~/components/pullRequest/pullRequestListPreferences";
import { isProjectInOpenSpace } from "~/fork/spaces/spaceFilters";
import { getClientSettings } from "~/hooks/useSettings";
import { appAtomRegistry } from "~/rpc/atomRegistry";
import {
  buildSidebarProjectSnapshots,
  resolveSidebarProjectScope,
  type SidebarProjectSnapshot,
} from "~/sidebarProjectGrouping";
import { readProjects } from "~/state/entities";
import { primaryEnvironmentIdAtom } from "~/state/primaryEnvironment";
import { useUiStateStore } from "~/uiStateStore";

/** The one project the sidebar shows, or null when it shows several. */
function readSoleScopedProject(): SidebarProjectSnapshot | null {
  const settings = selectProjectGroupingSettings(getClientSettings());
  const { projectGroups } = resolveSidebarProjectScope({
    groups: buildSidebarProjectSnapshots(
      {
        projects: readProjects(),
        settings,
        groupScratchProjects: true,
        primaryEnvironmentId: appAtomRegistry.get(primaryEnvironmentIdAtom),
        resolveEnvironmentLabel: () => null,
      },
      mSource,
    ),
    keys: useUiStateStore.getState().sidebarProjectScopeKeys,
    settings,
  });
  const project = projectGroups.length === 1 ? projectGroups[0]! : null;
  return project?.isScratch ? null : project;
}

/** The remembered pull-request filters, narrowed to the one project the sidebar shows. */
export function readScopedPullRequestSearch(): PullRequestListPreferences {
  const saved = readPullRequestListPreferences();
  const project = readSoleScopedProject();
  if (project !== null) {
    // A host remembered from another project would leave this one's list empty.
    return {
      ...saved,
      environmentId: project.environmentId,
      projectId: project.id,
      host: undefined,
    };
  }
  // The page also remembers the project set above, so "All projects" has to clear it.
  return saved.projectId === undefined
    ? saved
    : { ...saved, environmentId: undefined, projectId: undefined };
}

type HiddenProjects = IssueListPreferences["hideProjects"];

const ISSUE_SCOPE_KEY = "t3code:issue-project-scope:v1";

/** The hidden projects this module last set, and the user's own ones that they replaced. */
interface AppliedIssueScope {
  readonly applied: string;
  readonly replaced?: HiddenProjects;
}

function readAppliedIssueScope(): AppliedIssueScope | null {
  try {
    return JSON.parse(window.localStorage.getItem(ISSUE_SCOPE_KEY) ?? "null");
  } catch {
    return null;
  }
}

/**
 * The remembered issue filters, narrowed to the one project or the space the sidebar shows. The page can only
 * hide projects and remembers which, so the user's own choice is kept aside for "All projects".
 */
export function readScopedIssueSearch(): IssueListPreferences {
  const saved = readIssueListPreferences();
  const last = readAppliedIssueScope();
  const own =
    last !== null && JSON.stringify(saved.hideProjects) === last.applied
      ? last.replaced
      : saved.hideProjects;
  const project = readSoleScopedProject();
  const projects = readProjects();
  if (project === null && projects.every(isProjectInOpenSpace)) {
    return { ...saved, hideProjects: own };
  }
  const isShown = (candidate: (typeof projects)[number]) =>
    project === null
      ? isProjectInOpenSpace(candidate)
      : project.memberProjectRefs.some(
          (ref) => ref.environmentId === candidate.environmentId && ref.projectId === candidate.id,
        );
  const hideProjects = projects
    .filter((candidate) => !isShown(candidate))
    .map(({ environmentId, id }) => [environmentId, id] as const);
  const scope: AppliedIssueScope = { applied: JSON.stringify(hideProjects), replaced: own };
  try {
    window.localStorage.setItem(ISSUE_SCOPE_KEY, JSON.stringify(scope));
  } catch {
    // Without storage the page remembers no filters either.
  }
  return { ...saved, hideProjects, host: undefined };
}
