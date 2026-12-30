import { useAtomValue } from "@effect/atom-react";
import { useGT } from "gt-react";
import { useEffect, useState } from "react";

import { useStableCallback } from "~/hooks/useStableCallback";
import { isMacPlatform } from "~/lib/utils";
import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";
import { projectActivityAtom, projectRefKey } from "./projectActivity";
import { primaryServerKeybindingsAtom } from "~/state/server";
import type { CommandPaletteActionItem } from "~/components/CommandPalette.logic";
import { CommandPaletteContent } from "~/components/CommandPaletteContent";
import { CommandPaletteResults } from "~/components/CommandPaletteResults";
import { ProjectFavicon } from "~/components/ProjectFavicon";
import { CommandDialog, CommandDialogPopup } from "~/components/ui/command";

const onMac = isMacPlatform(navigator.platform);
export const PROJECT_SWITCH_SHORTCUT_LABEL = onMac ? "⌥⌘P" : "Ctrl+Alt+P";
/** Elsewhere Ctrl and a digit already jump to a thread. */
export const pinnedProjectShortcutLabel = (index: number) =>
  onMac && index < 9 ? `⌃${index + 1}` : null;

interface ProjectQuickSwitchProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly groups: readonly SidebarProjectSnapshot[];
  /** Listed ahead of the other space's projects. */
  readonly isInOpenSpace: (group: SidebarProjectSnapshot) => boolean;
  readonly pinnedGroups: readonly SidebarProjectSnapshot[];
  readonly folderNameOf: (group: SidebarProjectSnapshot) => string | undefined;
  readonly onOpenProject: (group: SidebarProjectSnapshot) => void;
}

/** Finds a project by name from the keyboard, idle ones included. */
export function ProjectQuickSwitch(props: ProjectQuickSwitchProps) {
  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    // Settings claims the keys while it records a shortcut.
    if (event.defaultPrevented || event.repeat || event.shiftKey) return;
    // `code` keeps the shortcut on the same key in the Russian layout and under Option.
    if (event.altKey && event.code === "KeyP" && (onMac ? event.metaKey : event.ctrlKey)) {
      event.preventDefault();
      props.onOpenChange(!props.open);
      return;
    }
    if (!onMac || !event.ctrlKey || event.metaKey || event.altKey) return;
    const digit = /^Digit([1-9])$/.exec(event.code)?.[1];
    const group = digit === undefined ? undefined : props.pinnedGroups[Number(digit) - 1];
    if (!group) return;
    event.preventDefault();
    props.onOpenProject(group);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Window keydown listener, held while mounted.
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onKeyDown]);

  return (
    <CommandDialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open ? <ProjectSwitchDialog {...props} /> : null}
    </CommandDialog>
  );
}

function ProjectSwitchDialog({
  groups,
  isInOpenSpace,
  folderNameOf,
  onOpenProject,
  onOpenChange,
}: ProjectQuickSwitchProps) {
  const gt = useGT();
  const activity = useAtomValue(projectActivityAtom);
  const keybindings = useAtomValue(primaryServerKeybindingsAtom);
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const activeAt = (group: SidebarProjectSnapshot) =>
    Math.max(0, ...group.memberProjectRefs.map((ref) => activity.get(projectRefKey(ref)) ?? 0));
  const needle = query.trim().toLocaleLowerCase();
  const nameRank = (group: SidebarProjectSnapshot) =>
    group.displayName.toLocaleLowerCase().startsWith(needle) ? 0 : 1;
  const items = groups
    .filter((group) =>
      [group.displayName, folderNameOf(group) ?? "", group.workspaceRoot].some((text) =>
        text.toLocaleLowerCase().includes(needle),
      ),
    )
    .toSorted(
      (a, b) =>
        Number(isInOpenSpace(b)) - Number(isInOpenSpace(a)) ||
        nameRank(a) - nameRank(b) ||
        activeAt(b) - activeAt(a),
    )
    .map((group): CommandPaletteActionItem => ({
      kind: "action",
      value: `project-switch:${group.projectKey}`,
      searchTerms: [group.displayName],
      title: group.displayName,
      description: folderNameOf(group) ?? group.workspaceRoot,
      icon: <ProjectFavicon project={group} defer />,
      run: async () => onOpenProject(group),
    }));
  const label = gt`Go to project`;

  return (
    <CommandDialogPopup
      aria-label={label}
      className="overflow-hidden"
      onBackdropPointerDown={() => onOpenChange(false)}
    >
      <CommandPaletteContent
        aria-label={label}
        autoHighlight="always"
        escapeLabel={gt`Close`}
        footerActionLabel={gt`Open project`}
        inputProps={{ placeholder: gt`Search projects…` }}
        mode="none"
        items={items.map((item) => item.value)}
        onItemHighlighted={(value) => setHighlighted(typeof value === "string" ? value : null)}
        onValueChange={(value) => {
          setHighlighted(null);
          setQuery(value);
        }}
        panelSize="tall-list"
        testId="project-quick-switch"
        value={query}
      >
        <CommandPaletteResults
          groups={items.length > 0 ? [{ value: "projects", label: gt`Projects`, items }] : []}
          highlightedItemValue={
            items.some((item) => item.value === highlighted)
              ? highlighted
              : (items[0]?.value ?? null)
          }
          isActionsOnly={false}
          keybindings={keybindings}
          onExecuteItem={(item) => {
            if (item.kind !== "action") return;
            onOpenChange(false);
            void item.run();
          }}
          emptyStateMessage={gt`No matching projects.`}
        />
      </CommandPaletteContent>
    </CommandDialogPopup>
  );
}
