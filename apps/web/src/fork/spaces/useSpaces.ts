import { useAtomValue } from "@effect/atom-react";
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import type { ScopedProjectRef, ScopedThreadRef } from "@t3tools/contracts/environment";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

import { useComposerDraftStore } from "~/composerDraftStore";
import { projectActivityAtom, projectRefKey } from "~/fork/rail/projectActivity";
import { createNewThreadHandler } from "~/hooks/useHandleNewThread";
import { useThreadRouteTarget } from "~/hooks/useThreadRouteTarget";
import { readNewThreadProjectRef } from "~/lib/newThreadProject";
import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";
import { readThreadShell } from "~/state/entities";
import { buildThreadRouteParams, resolveThreadRouteTarget } from "~/threadRoutes";
import { useUiStateStore } from "~/uiStateStore";
import {
  assignGroup,
  groupsInSpace,
  justAddedGroups,
  reconcileSpace,
  type SpaceId,
  spaceOfGroup,
} from "./spaces.logic";
import { useSpaceStore } from "./spaceStore";

const hasMember = (group: SidebarProjectSnapshot, ref: ScopedProjectRef) =>
  group.memberProjectRefs.some(
    (member) => member.environmentId === ref.environmentId && member.projectId === ref.projectId,
  );

/** The open space over the sidebar's project scope: what the rail lists and how it changes. */
export function useSpaces(input: {
  readonly groups: readonly SidebarProjectSnapshot[];
  readonly scopeKeys: readonly string[];
  readonly setScopeKeys: (keys: readonly string[]) => void;
}) {
  const { groups, scopeKeys, setScopeKeys } = input;
  const router = useRouter({ warn: false });
  const activity = useAtomValue(projectActivityAtom);
  const current = useSpaceStore((state) => state.current);
  const showsAll = useSpaceStore((state) => state.showsAll);
  const assigned = useSpaceStore((state) => state.assigned);
  const storedScopeKeys = useUiStateStore((state) => state.sidebarProjectScopeKeys);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- routes, other surfaces and arriving projects change the sidebar scope, and only the rail knows which groups the open space holds
  useEffect(() => {
    // Settled on arrival, so a project added in one space stays there after a switch.
    const added = justAddedGroups(assigned, groups, Date.now());
    if (added.length > 0) {
      useSpaceStore.setState({
        assigned: added.reduce(
          (next, group) =>
            assignGroup(
              next,
              group,
              current === "personal" ? current : (spaceOfGroup(assigned, group) ?? "work"),
            ),
          assigned,
        ),
      });
      return;
    }
    // The stored scope, not the shown one: the sidebar writes a widened scope back after this runs.
    const next = reconcileSpace(assigned, groups, {
      current,
      showsAll,
      scopeKeys: storedScopeKeys,
    });
    if (next.current !== current) leaveSpace();
    if (next.current !== current || next.showsAll !== showsAll) {
      useSpaceStore.setState({ current: next.current, showsAll: next.showsAll });
    }
    if (next.scopeKeys !== storedScopeKeys) {
      useUiStateStore.getState().setSidebarProjectScopeKeys(next.scopeKeys);
    }
  }, [assigned, current, groups, showsAll, storedScopeKeys]);

  const spaceGroups = groupsInSpace(assigned, groups, current);
  const routeThread = useThreadRouteTarget();
  const openThread = routeThread?.kind === "server" ? routeThread.threadRef : null;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- links, history and the palette open threads too, and by the time they open another space's the one left behind is gone from the route
  useEffect(() => {
    if (current === null || openThread === null) return;
    const shell = readThreadShell(openThread);
    if (shell === null || !spaceGroups.some((group) => hasMember(group, projectOf(shell)))) return;
    const { places } = useSpaceStore.getState();
    const place = places[current] ?? { showsAll: true, scopeKeys: [], thread: null };
    if (
      place.thread?.environmentId === openThread.environmentId &&
      place.thread.threadId === openThread.threadId
    ) {
      return;
    }
    useSpaceStore.setState({
      places: { ...places, [current]: { ...place, thread: openThread } },
    });
  }, [current, openThread, spaceGroups]);

  const openThreadProject = () => {
    const target = resolveThreadRouteTarget(router?.state.matches.at(-1)?.params ?? {});
    if (target?.kind === "server") {
      const shell = readThreadShell(target.threadRef);
      return shell && projectOf(shell);
    }
    const draft =
      target?.kind === "draft"
        ? useComposerDraftStore.getState().getDraftSession(target.draftId)
        : null;
    return draft ? projectOf(draft) : null;
  };

  const show = (space: SpaceId | null, keys: readonly string[]) => {
    useSpaceStore.setState({ current: space, showsAll: keys.length === 0 });
    setScopeKeys(
      keys.length > 0 || space === null
        ? keys
        : groupsInSpace(assigned, groups, space).map((group) => group.projectKey),
    );
  };

  const goTo = (thread: ScopedThreadRef) =>
    void router.navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(thread),
    });

  /** Opens `space` where it was left, or on `projectKey` when one is named. */
  const openSpace = (space: SpaceId | null, projectKey?: string) => {
    const open = openThreadProject();
    if (space !== current) leaveSpace();
    if (space === null) return show(null, projectKey === undefined ? [] : [projectKey]);
    const place = useSpaceStore.getState().places[space];
    const inSpace = groupsInSpace(assigned, groups, space);
    const own = inSpace.filter((group) => !group.isScratch);
    const keys = (
      projectKey !== undefined ? [projectKey] : place && !place.showsAll ? place.scopeKeys : []
    ).filter((key) => inSpace.some((group) => group.projectKey === key));
    const shown = keys.length > 0 ? own.filter((group) => keys.includes(group.projectKey)) : own;
    const holds = (candidates: readonly SidebarProjectSnapshot[], ref: ScopedProjectRef) =>
      candidates.some((group) => hasMember(group, ref));
    if (open && holds(own, open)) {
      return show(space, holds(shown, open) ? keys : []);
    }
    show(space, keys);
    const left = place?.thread ? readThreadShell(place.thread) : null;
    if (
      place?.thread &&
      left?.archivedAt === null &&
      holds(projectKey === undefined ? inSpace : shown, projectOf(left))
    ) {
      return goTo(place.thread);
    }
    const activeAt = (group: SidebarProjectSnapshot) =>
      Math.max(0, ...group.memberProjectRefs.map((ref) => activity.get(projectRefKey(ref)) ?? 0));
    const recent = shown.toSorted((a, b) => activeAt(b) - activeAt(a))[0];
    if (recent) {
      const ref = readNewThreadProjectRef(scopeProjectRef(recent.environmentId, recent.id));
      void createNewThreadHandler(router)(ref);
    }
  };

  return {
    current,
    spaceGroups,
    /** What the rail marks as picked; empty when it shows all of the space. */
    selectedKeys: current !== null && showsAll ? [] : scopeKeys,
    hasProjects: (space: SpaceId) =>
      groups.some((group) => spaceOfGroup(assigned, group) === space),
    openSpace,
    showAll: () => show(current, []),
    /** Scopes to one project, opening its space when that is another one. */
    openProject: (group: SidebarProjectSnapshot) => {
      const space = spaceOfGroup(assigned, group);
      if (current === null || space === null || space === current)
        show(current, [group.projectKey]);
      else openSpace(space, group.projectKey);
    },
    toggleProject: (group: SidebarProjectSnapshot, toggle: (key: string) => void) => {
      if (current !== null && showsAll) show(current, [group.projectKey]);
      else toggle(group.projectKey);
    },
  };
}

const projectOf = (source: ScopedProjectRef): ScopedProjectRef =>
  scopeProjectRef(source.environmentId, source.projectId);

/** Remembers what the open space showed. */
function leaveSpace() {
  const { current, places, showsAll } = useSpaceStore.getState();
  if (current === null) return;
  useSpaceStore.setState({
    places: {
      ...places,
      [current]: {
        showsAll,
        scopeKeys: showsAll ? [] : useUiStateStore.getState().sidebarProjectScopeKeys,
        thread: places[current]?.thread ?? null,
      },
    },
  });
}

/** Moves a project to `space`; an open space that loses it stops showing it. */
export function moveGroupToSpace(group: SidebarProjectSnapshot, space: SpaceId) {
  const { assigned, current } = useSpaceStore.getState();
  useSpaceStore.setState({ assigned: assignGroup(assigned, group, space) });
  if (current === null || current === space) return;
  const ui = useUiStateStore.getState();
  ui.setSidebarProjectScopeKeys(
    ui.sidebarProjectScopeKeys.filter((key) => key !== group.projectKey),
  );
}
