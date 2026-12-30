import { useAtomValue } from "@effect/atom-react";
import { groupIconFallbacks } from "@t3tools/client-runtime/state/project-grouping";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { EnvironmentMachineKind } from "@t3tools/contracts/environment";
import type { ContextMenuSource } from "@t3tools/contracts/ipc";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { part, plural, useGT } from "gt-react";
import {
  ChevronDownIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  InboxIcon,
  LayoutGridIcon,
  PlusIcon,
  SearchIcon,
  ServerIcon,
} from "lucide-react";
import {
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactElement,
  type ReactNode,
  createContext,
  Fragment,
  use,
  useState,
} from "react";

import { contextMenuSourceOf } from "~/contextMenuSource";
import { useNowMinute } from "~/hooks/useNowMinute";
import { cn } from "~/lib/utils";
import { readLocalApi } from "~/localApi";
import { projectAccentClassName } from "~/fork/accent/projectAccent";
import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";
import { useUiStateStore } from "~/uiStateStore";
import { projectActivityAtom } from "./projectActivity";
import {
  NEXT_WAITING_SHORTCUT_LABEL,
  useNextWaitingShortcut,
} from "~/fork/inbox/nextWaitingShortcut";
import {
  projectGroupsByRef,
  projectRefKey,
  useWaitingThreads,
} from "~/fork/inbox/useWaitingThreads";
import { ProjectFavicon } from "~/components/ProjectFavicon";
import { Input } from "~/components/ui/input";
import { Popover, PopoverPopup, PopoverTrigger } from "~/components/ui/popover";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import {
  pinnedProjectShortcutLabel,
  PROJECT_SWITCH_SHORTCUT_LABEL,
  ProjectQuickSwitch,
} from "./ProjectQuickSwitch";
import { buildProjectRailSections } from "./projectRail.logic";
import {
  type ProjectRailFolder,
  useProjectRailStore,
  useProjectRailWidth,
} from "./projectRailStore";
import { SidebarEnvironmentFilter } from "~/components/sidebar/SidebarEnvironmentFilter";

const RAIL_DRAG_TYPE = "application/x-t3-project-rail";

function railSection(group: SidebarProjectSnapshot) {
  return group.pinned ? "pinned" : "open";
}

interface RailDragHandlers {
  readonly draggable: boolean;
  readonly dropTarget: boolean;
  readonly onDragStart: (event: ReactDragEvent<HTMLButtonElement>) => void;
  readonly onDragEnd: () => void;
  readonly onDragOver: (event: ReactDragEvent<HTMLButtonElement>) => void;
  readonly onDragLeave: () => void;
  readonly onDrop: (event: ReactDragEvent<HTMLButtonElement>) => void;
}

const IDLE_AFTER_MS = 3 * 24 * 60 * 60 * 1_000;

const RailExpandedContext = createContext(false);

const railButtonClassName = (expanded: boolean) =>
  cn(
    "relative flex shrink-0 cursor-pointer items-center rounded-lg text-sidebar-muted-foreground outline-none transition-colors hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
    expanded ? "h-8 w-full gap-2 px-2 text-left text-sm" : "size-9 justify-center",
  );

function RailTooltip(props: {
  readonly label: ReactNode;
  readonly disabled?: boolean;
  readonly render: ReactElement;
}) {
  return (
    <Tooltip disabled={props.disabled ?? false}>
      <TooltipTrigger delay={150} closeDelay={0} render={props.render} />
      <TooltipPopup side="right" sideOffset={8}>
        {props.label}
      </TooltipPopup>
    </Tooltip>
  );
}

function RailButton(props: {
  readonly label: string;
  /** Shown on the wide rail, where `label` stays the accessible name. */
  readonly text?: string | undefined;
  readonly shortcut?: string | null | undefined;
  readonly selected?: boolean | undefined;
  readonly attentionCount?: number | undefined;
  readonly onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  readonly onContextMenu?: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  readonly drag?: RailDragHandlers | undefined;
  /** Text class that colors a project's tile. */
  readonly accentClassName?: string | undefined;
  readonly children: ReactNode;
}) {
  const expanded = use(RailExpandedContext);
  const drag = props.drag;
  const attentionCount = props.attentionCount ?? 0;
  return (
    <div className={cn("relative flex w-full shrink-0 justify-center", expanded && "px-2")}>
      <span
        aria-hidden
        className={cn(
          "absolute top-1/2 left-0 w-1 -translate-y-1/2 rounded-r-full bg-current transition-[height,opacity] duration-150",
          props.accentClassName ?? "text-sidebar-foreground",
          props.selected ? "h-6 opacity-100" : "h-2 opacity-0",
        )}
      />
      <RailTooltip
        disabled={expanded && !props.shortcut}
        label={
          props.shortcut ? (
            <span className="flex items-center gap-2">
              {props.label}
              <span className="text-muted-foreground">{props.shortcut}</span>
            </span>
          ) : (
            props.label
          )
        }
        render={
          <button
            type="button"
            aria-label={props.label}
            aria-pressed={props.selected}
            onClick={props.onClick}
            onContextMenu={props.onContextMenu}
            draggable={drag?.draggable}
            onDragStart={drag?.onDragStart}
            onDragEnd={drag?.onDragEnd}
            onDragOver={drag?.onDragOver}
            onDragLeave={drag?.onDragLeave}
            onDrop={drag?.onDrop}
            className={cn(
              railButtonClassName(expanded),
              props.selected &&
                "bg-sidebar-row-selected text-sidebar-foreground ring-1 ring-inset ring-sidebar-border",
              attentionCount > 0 && "text-sidebar-foreground",
              drag?.dropTarget && "bg-sidebar-row-hover ring-2 ring-inset ring-primary/70",
            )}
          >
            {props.accentClassName && !expanded ? (
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-lg bg-current opacity-12",
                  props.accentClassName,
                )}
              />
            ) : null}
            {props.children}
            {expanded ? (
              <span className="min-w-0 flex-1 truncate" dir="auto">
                {props.text ?? props.label}
              </span>
            ) : null}
            {attentionCount > 0 ? (
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none grid h-4 min-w-4 place-items-center rounded-full bg-sidebar-muted-foreground px-1 text-3xs font-semibold text-sidebar tabular-nums",
                  !expanded && "absolute -top-1 -right-1 ring-2 ring-sidebar",
                )}
              >
                {attentionCount}
              </span>
            ) : null}
          </button>
        }
      />
    </div>
  );
}

function RailFolderHeader(props: {
  readonly folder: ProjectRailFolder;
  readonly drop: Pick<RailDragHandlers, "dropTarget" | "onDragOver" | "onDragLeave" | "onDrop">;
}) {
  const gt = useGT();
  const { folder, drop } = props;
  const editing = useProjectRailStore((state) => state.editing?.folderId === folder.id);
  const folders = useProjectRailStore((state) => state.folders);
  const editFolder = useProjectRailStore((state) => state.editFolder);
  const finishEditing = useProjectRailStore((state) => state.finishEditing);
  const removeFolder = useProjectRailStore((state) => state.removeFolder);
  const shiftFolder = useProjectRailStore((state) => state.shiftFolder);
  if (editing) {
    return (
      <div className="w-full shrink-0 px-2 pt-2">
        <Input
          autoFocus
          size="compact"
          aria-label={gt`Folder name`}
          placeholder={gt`Folder name`}
          defaultValue={folder.name}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={(event) => finishEditing(folder.id, event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape") event.currentTarget.value = folder.name;
            if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
          }}
        />
      </div>
    );
  }
  const openMenu = async (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const index = folders.findIndex((candidate) => candidate.id === folder.id);
    const clicked = await readLocalApi()?.contextMenu.show(
      [
        { id: "rename", label: gt`Rename folder`, icon: "pencil" },
        { id: "up", label: gt`Move folder up`, disabled: index === 0 },
        { id: "down", label: gt`Move folder down`, disabled: index === folders.length - 1 },
        { id: "remove", label: gt`Remove folder, keep projects`, separatorBefore: true },
      ],
      { x: event.clientX, y: event.clientY },
      contextMenuSourceOf(event),
    );
    if (clicked === "rename") editFolder(folder.id);
    else if (clicked === "up") shiftFolder(folder.id, -1);
    else if (clicked === "down") shiftFolder(folder.id, 1);
    else if (clicked === "remove") removeFolder(folder.id);
  };
  return (
    <div className="w-full shrink-0 px-2 pt-2">
      <button
        type="button"
        className={cn(
          "flex h-6 w-full cursor-pointer items-center rounded-md px-2 text-left text-xs font-medium text-sidebar-muted-foreground outline-none hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          drop.dropTarget && "bg-sidebar-row-hover ring-2 ring-inset ring-primary/70",
        )}
        onClick={(event) => void openMenu(event)}
        onContextMenu={(event) => void openMenu(event)}
        onDragOver={drop.onDragOver}
        onDragLeave={drop.onDragLeave}
        onDrop={drop.onDrop}
      >
        <span className="truncate" dir="auto">
          {folder.name}
        </span>
      </button>
    </div>
  );
}

export interface SidebarProjectRailProps {
  readonly scopeGroups: readonly SidebarProjectSnapshot[];
  readonly projectScopeKeys: readonly string[];
  readonly environments: readonly { environmentId: EnvironmentId; label: string }[];
  readonly excludedEnvironmentIds: ReadonlySet<EnvironmentId>;
  readonly environmentMachineById: ReadonlyMap<EnvironmentId, EnvironmentMachineKind>;
  readonly primaryEnvironmentId: EnvironmentId | null;
  readonly onChangeEnvironmentFilter: (next: ReadonlySet<EnvironmentId>) => void;
  readonly onSetProjectScopeKeys: (keys: readonly string[]) => void;
  readonly onToggleProjectScopeKey: (key: string) => void;
  readonly onProjectContextMenu: (
    projectGroup: SidebarProjectSnapshot,
    position: { x: number; y: number },
    source: ContextMenuSource,
  ) => void;
  readonly onOpenAddProject: () => void;
  /** Every project group, present only while projects are in manual order. */
  readonly reorderableGroups: readonly SidebarProjectSnapshot[] | undefined;
}

/** Slack-style column of projects; clicking one opens its home and scopes the thread list to it. */
export function SidebarProjectRail({
  scopeGroups,
  projectScopeKeys,
  environments,
  excludedEnvironmentIds,
  environmentMachineById,
  primaryEnvironmentId,
  onChangeEnvironmentFilter,
  onSetProjectScopeKeys,
  onToggleProjectScopeKey,
  onProjectContextMenu,
  onOpenAddProject,
  reorderableGroups,
}: SidebarProjectRailProps) {
  const gt = useGT();
  const navigate = useNavigate();
  const onInbox = useLocation({
    select: (location) => location.pathname === "/inbox" && !("project" in location.search),
  });
  const waiting = useWaitingThreads().filter(
    (entry) => !excludedEnvironmentIds.has(entry.thread.environmentId),
  );
  useNextWaitingShortcut(waiting);
  const groupByRef = projectGroupsByRef(scopeGroups);
  const waitingCounts = new Map<string, number>();
  for (const entry of waiting) {
    const key = groupByRef.get(projectRefKey(entry.thread))?.projectKey;
    if (key !== undefined) waitingCounts.set(key, (waitingCounts.get(key) ?? 0) + 1);
  }
  const { canExpand, expanded } = useProjectRailWidth();
  const setExpanded = useProjectRailStore((state) => state.setExpanded);
  const folders = useProjectRailStore((state) => state.folders);
  const folderIdByProjectKey = useProjectRailStore((state) => state.folderIdByProjectKey);
  const moveProject = useProjectRailStore((state) => state.moveProject);
  const activity = useAtomValue(projectActivityAtom);
  const idleBefore = Date.parse(useNowMinute()) - IDLE_AFTER_MS;
  const sections = buildProjectRailSections({
    groups: scopeGroups,
    folders,
    folderIdByProjectKey,
    isInUse: (group) =>
      waitingCounts.has(group.projectKey) ||
      group.memberProjects.some(
        (member) =>
          Math.max(
            Date.parse(member.createdAt),
            activity.get(
              projectRefKey({ environmentId: member.environmentId, projectId: member.id }),
            ) ?? 0,
          ) >= idleBefore,
      ),
  });
  const folderOf = (group: SidebarProjectSnapshot) =>
    folders.find((folder) => folder.id === folderIdByProjectKey[group.projectKey]);
  const pinnedGroups = sections.flatMap((section) => section.shown.filter((group) => group.pinned));
  // Section ids whose idle projects are listed; an empty id is the section in no folder.
  const [switchOpen, setSwitchOpen] = useState(false);
  const [openIdle, setOpenIdle] = useState<ReadonlySet<string>>(new Set());
  const openProject = (project: SidebarProjectSnapshot) => {
    onSetProjectScopeKeys([project.projectKey]);
    void navigate({ to: "/inbox", search: { project: project.projectKey } });
  };
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const draggedGroup =
    draggedKey === null ? undefined : scopeGroups.find((group) => group.projectKey === draggedKey);
  const endDrag = () => {
    setDraggedKey(null);
    setDropTargetKey(null);
  };
  const dropHandlers = (key: string, canDrop: boolean, drop: () => void) => ({
    dropTarget: canDrop && dropTargetKey === key,
    onDragOver: (event: ReactDragEvent<HTMLButtonElement>) => {
      if (!canDrop || !event.dataTransfer.types.includes(RAIL_DRAG_TYPE)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      setDropTargetKey(key);
    },
    onDragLeave: () => setDropTargetKey((current) => (current === key ? null : current)),
    onDrop: (event: ReactDragEvent<HTMLButtonElement>) => {
      if (!canDrop) return;
      event.preventDefault();
      drop();
      endDrag();
    },
  });
  const dragHandlersFor = (project: SidebarProjectSnapshot): RailDragHandlers => {
    const folderId = folderOf(project)?.id ?? null;
    const changesFolder =
      draggedGroup !== undefined && (folderOf(draggedGroup)?.id ?? null) !== folderId;
    const reorders =
      reorderableGroups !== undefined &&
      draggedGroup !== undefined &&
      draggedGroup !== project &&
      railSection(draggedGroup) === railSection(project);
    return {
      ...dropHandlers(project.projectKey, changesFolder || reorders, () => {
        if (!draggedGroup) return;
        if (changesFolder) moveProject(draggedGroup.projectKey, folderId);
        if (reorders) {
          useUiStateStore
            .getState()
            .reorderProjects(
              reorderableGroups,
              reorderableGroups.indexOf(draggedGroup),
              reorderableGroups.indexOf(project),
            );
        }
      }),
      draggable: reorderableGroups !== undefined || folders.length > 0,
      onDragStart: (event) => {
        event.dataTransfer.setData(RAIL_DRAG_TYPE, "");
        event.dataTransfer.effectAllowed = "move";
        setDraggedKey(project.projectKey);
      },
      onDragEnd: endDrag,
    };
  };
  const folderDropHandlers = (folderId: string) =>
    dropHandlers(
      `folder:${folderId}`,
      draggedGroup !== undefined && folderOf(draggedGroup)?.id !== folderId,
      () => {
        if (draggedGroup) moveProject(draggedGroup.projectKey, folderId);
      },
    );
  const renderProject = (project: SidebarProjectSnapshot) => {
    const waitingCount = waitingCounts.get(project.projectKey) ?? 0;
    const pinnedIndex = pinnedGroups.indexOf(project);
    return (
      <RailButton
        key={project.projectKey}
        label={
          waitingCount > 0
            ? gt`${{ project: project.displayName }}: needs your reply`
            : project.displayName
        }
        text={project.displayName}
        shortcut={pinnedIndex === -1 ? null : pinnedProjectShortcutLabel(pinnedIndex)}
        attentionCount={waitingCount}
        selected={projectScopeKeys.includes(project.projectKey)}
        onClick={(event) => {
          if (event.shiftKey) onToggleProjectScopeKey(project.projectKey);
          else openProject(project);
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          onProjectContextMenu(
            project,
            { x: event.clientX, y: event.clientY },
            contextMenuSourceOf(event),
          );
        }}
        drag={project.isScratch ? undefined : dragHandlersFor(project)}
        accentClassName={projectAccentClassName(project)}
      >
        <ProjectFavicon
          project={project}
          fallbackProjects={groupIconFallbacks(project.memberProjects, project)}
          className="pointer-events-none size-5"
          defer
        />
      </RailButton>
    );
  };
  const selectedEnvironmentCount = environments.filter(
    (environment) => !excludedEnvironmentIds.has(environment.environmentId),
  ).length;
  const environmentsFiltered = selectedEnvironmentCount < environments.length;
  const environmentLabel = !environmentsFiltered
    ? gt`All environments`
    : gt`Environments: ${{ selected: selectedEnvironmentCount }} of ${{ total: environments.length }}`;

  return (
    <RailExpandedContext value={expanded}>
      <nav
        aria-label={gt`Projects`}
        className={cn(
          "flex shrink-0 flex-col items-center border-r border-sidebar-border py-2",
          expanded ? "w-50 gap-0.5" : "w-13 gap-1.5",
        )}
      >
        <RailButton
          label={
            waiting.length > 0
              ? gt`Waiting on you: ${{ count: waiting.length }}`
              : gt`Waiting on you`
          }
          text={gt`Waiting on you`}
          shortcut={NEXT_WAITING_SHORTCUT_LABEL}
          attentionCount={waiting.length}
          selected={onInbox}
          onClick={() => void navigate({ to: "/inbox" })}
        >
          <InboxIcon className="size-4.5 shrink-0" />
        </RailButton>
        <RailButton
          label={gt`All projects`}
          selected={projectScopeKeys.length === 0}
          onClick={() => onSetProjectScopeKeys([])}
        >
          <LayoutGridIcon className="size-4.5 shrink-0" />
        </RailButton>
        <RailButton
          label={gt`Go to project`}
          shortcut={PROJECT_SWITCH_SHORTCUT_LABEL}
          onClick={() => setSwitchOpen(true)}
        >
          <SearchIcon className="size-4.5 shrink-0" />
        </RailButton>
        <RailDivider />
        <div
          className={cn(
            "flex min-h-0 w-full flex-1 flex-col overflow-y-auto",
            // Room for the badge that sticks out of the first narrow tile.
            expanded ? "gap-0.5" : "-mt-1.5 gap-2.5 pt-1.5 [scrollbar-width:none]",
          )}
        >
          {scopeGroups.filter((group) => group.isScratch).map(renderProject)}
          {sections.map(({ folder, shown, idle }, index) => {
            const id = folder?.id ?? "";
            const idleOpen = openIdle.has(id);
            // An opened idle project keeps its place, so opening one never reorders the rail.
            const listedIdle = idle.filter(
              (group) => idleOpen || projectScopeKeys.includes(group.projectKey),
            );
            const foldedCount = idle.length - listedIdle.length;
            return (
              <Fragment key={id}>
                {folder && expanded ? (
                  <RailFolderHeader folder={folder} drop={folderDropHandlers(folder.id)} />
                ) : folders.length > 0 && index > 0 ? (
                  <RailDivider />
                ) : null}
                {shown.map(renderProject)}
                {listedIdle.map(renderProject)}
                {(idleOpen ? idle.length : foldedCount) > 0 ? (
                  <RailButton
                    label={
                      idleOpen
                        ? gt`Hide idle projects`
                        : gt`Show ${plural({ count: foldedCount }, { one: part`${{ count: foldedCount }} idle project`, other: part`${{ count: foldedCount }} idle projects` })}`
                    }
                    text={idleOpen ? gt`Show less` : gt`${{ count: foldedCount }} more`}
                    onClick={() =>
                      setOpenIdle((current) =>
                        idleOpen
                          ? new Set([...current].filter((openId) => openId !== id))
                          : new Set([...current, id]),
                      )
                    }
                  >
                    {expanded ? (
                      <ChevronDownIcon
                        className={cn("mx-0.5 size-4 shrink-0", idleOpen && "rotate-180")}
                      />
                    ) : idleOpen ? (
                      <ChevronDownIcon className="size-4 rotate-180" />
                    ) : (
                      <span aria-hidden className="text-xs tabular-nums">
                        +{foldedCount}
                      </span>
                    )}
                  </RailButton>
                ) : null}
              </Fragment>
            );
          })}
        </div>
        <RailDivider />
        <RailButton label={gt`Add project`} onClick={onOpenAddProject}>
          <PlusIcon className="size-4.5 shrink-0" />
        </RailButton>
        {environments.length > 1 || environmentsFiltered ? (
          <div className={cn("flex w-full justify-center", expanded && "px-2")}>
            <Popover>
              <RailTooltip
                label={environmentLabel}
                render={
                  <PopoverTrigger
                    render={
                      <button
                        type="button"
                        aria-label={environmentLabel}
                        className={railButtonClassName(expanded)}
                      />
                    }
                  >
                    <ServerIcon className="size-4.5 shrink-0" />
                    {expanded ? (
                      <span className="min-w-0 flex-1 truncate">{environmentLabel}</span>
                    ) : null}
                    {environmentsFiltered ? (
                      <span
                        aria-hidden
                        className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-sidebar-muted-foreground ring-2 ring-sidebar"
                      />
                    ) : null}
                  </PopoverTrigger>
                }
              />
              <PopoverPopup side="right" align="end" padding="none" width="sm">
                <SidebarEnvironmentFilter
                  label={environmentLabel}
                  selectedCount={selectedEnvironmentCount}
                  environments={environments}
                  excludedEnvironmentIds={excludedEnvironmentIds}
                  machineByEnvironmentId={environmentMachineById}
                  primaryEnvironmentId={primaryEnvironmentId}
                  onChange={onChangeEnvironmentFilter}
                />
              </PopoverPopup>
            </Popover>
          </div>
        ) : null}
        {canExpand ? (
          <RailButton
            label={expanded ? gt`Narrow project panel` : gt`Widen project panel`}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? (
              <ChevronsLeftIcon className="size-4.5 shrink-0" />
            ) : (
              <ChevronsRightIcon className="size-4.5 shrink-0" />
            )}
          </RailButton>
        ) : null}
      </nav>
      <ProjectQuickSwitch
        open={switchOpen}
        onOpenChange={setSwitchOpen}
        groups={scopeGroups}
        pinnedGroups={pinnedGroups}
        folderNameOf={(group) => folderOf(group)?.name}
        onOpenProject={openProject}
      />
    </RailExpandedContext>
  );
}

function RailDivider() {
  const expanded = use(RailExpandedContext);
  return (
    <div
      aria-hidden
      className={cn(
        "h-px shrink-0 self-center bg-sidebar-border",
        expanded ? "my-1.5 w-[calc(100%-1rem)]" : "w-6",
      )}
    />
  );
}
