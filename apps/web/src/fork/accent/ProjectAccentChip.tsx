import type { ReactNode } from "react";

import { cn } from "~/lib/utils";
import { projectAccentClassName } from "./projectAccent";

/** The chat header's project name on a tile of the project's color. */
export function ProjectAccentChip(props: {
  readonly children: ReactNode;
  readonly project: Parameters<typeof projectAccentClassName>[0];
}) {
  return (
    <span
      className={cn(
        "relative isolate inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 font-medium before:absolute before:inset-0 before:-z-10 before:rounded-md before:bg-current before:opacity-10",
        projectAccentClassName(props.project),
      )}
    >
      {props.children}
    </span>
  );
}
