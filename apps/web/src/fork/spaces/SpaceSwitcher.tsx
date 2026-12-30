import { useGT } from "gt-react";
import { BriefcaseIcon, HouseIcon, LayersIcon } from "lucide-react";

import { cn } from "~/lib/utils";
import { Menu, MenuPopup, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "~/components/ui/menu";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import { SPACE_IDS, type SpaceId } from "./spaces.logic";

const ICONS = { work: BriefcaseIcon, personal: HouseIcon, all: LayersIcon } as const;

function UnreadDot(props: { readonly className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none size-1.5 shrink-0 rounded-full bg-sidebar-foreground",
        props.className,
      )}
    />
  );
}

/** Work, Personal or every project; the dot marks unread threads of the space that is not open. */
export function SpaceSwitcher(props: {
  readonly current: SpaceId | null;
  readonly expanded: boolean;
  readonly buttonClassName: string;
  readonly hasProjects: (space: SpaceId) => boolean;
  readonly hasUnread: (space: SpaceId) => boolean;
  readonly onOpen: (space: SpaceId | null) => void;
}) {
  const gt = useGT();
  const names = { work: gt`Work`, personal: gt`Personal`, all: gt`All` };
  const value = props.current ?? "all";
  const options = [...SPACE_IDS, "all" as const].map((id) => {
    const unread =
      id !== "all" && props.current !== null && id !== props.current && props.hasUnread(id);
    return {
      id,
      name: names[id],
      unread,
      label: unread ? gt`${{ space: names[id] }}, unread` : names[id],
      disabled: id !== "all" && !props.hasProjects(id),
    };
  });
  const open = (id: SpaceId | "all") => props.onOpen(id === "all" ? null : id);

  if (props.expanded) {
    return (
      <div className="w-full shrink-0 px-2 pb-1">
        <ToggleGroup
          aria-label={gt`Space`}
          className="w-full"
          value={[value]}
          onValueChange={([next]) => {
            const option = options.find(({ id }) => id === next);
            if (option) open(option.id);
          }}
        >
          {options.map((option) => (
            <ToggleGroupItem
              key={option.id}
              value={option.id}
              aria-label={option.label}
              disabled={option.disabled}
              className={option.id === "all" ? "shrink-0" : "min-w-0 flex-1"}
            >
              {option.name}
              {option.unread ? <UnreadDot /> : null}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    );
  }

  const CurrentIcon = ICONS[value];
  const unread = options.some((option) => option.unread);
  const label = gt`Space: ${{ space: names[value] }}`;
  return (
    <Menu>
      <MenuTrigger
        render={
          <button
            type="button"
            aria-label={unread ? gt`${{ label }}, unread in another space` : label}
            className={props.buttonClassName}
          />
        }
      >
        <CurrentIcon className="size-4.5 shrink-0" />
        {unread ? <UnreadDot className="absolute top-1 right-1 ring-2 ring-sidebar" /> : null}
      </MenuTrigger>
      <MenuPopup side="right" align="start">
        <MenuRadioGroup value={value} onValueChange={open}>
          {options.map((option) => (
            <MenuRadioItem key={option.id} value={option.id} disabled={option.disabled}>
              <span className="flex items-center gap-2">
                {option.name}
                {option.unread ? <UnreadDot /> : null}
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuPopup>
    </Menu>
  );
}
