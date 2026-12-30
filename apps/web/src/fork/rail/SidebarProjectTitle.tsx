import type { ReactNode } from "react";

import { cn } from "~/lib/utils";
import { useSoleScopedProject } from "./soleProject";

/** Names the one project the sidebar shows; `children` is the product name it replaces. */
export function SidebarProjectTitle(props: {
  readonly children: ReactNode;
  readonly onBackdrop: boolean;
}) {
  const project = useSoleScopedProject();
  if (project === null) return props.children;
  return (
    <div
      className={cn(
        "relative z-10 ml-[var(--workspace-titlebar-content-left)] hidden h-7 min-w-0 items-center text-sm font-semibold tracking-tight md:flex",
        props.onBackdrop ? "text-white" : "text-foreground",
      )}
    >
      <span
        key={project.projectKey}
        className="truncate transition-opacity duration-300 ease-out motion-reduce:transition-none starting:opacity-0"
        dir="auto"
      >
        {project.displayName}
      </span>
    </div>
  );
}
