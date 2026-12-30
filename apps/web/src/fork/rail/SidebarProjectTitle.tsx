import { Link } from "@tanstack/react-router";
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
    <Link
      className={cn(
        "relative z-10 ml-[var(--workspace-titlebar-content-left)] hidden h-7 min-w-0 items-center rounded-md text-sm font-semibold tracking-tight outline-hidden ring-ring focus-visible:ring-2 focus-visible:ring-inset md:flex",
        props.onBackdrop ? "text-white" : "text-foreground",
      )}
      search={{ project: project.projectKey }}
      to="/inbox"
    >
      <span
        key={project.projectKey}
        className="truncate transition-opacity duration-300 ease-out motion-reduce:transition-none starting:opacity-0"
        dir="auto"
      >
        {project.displayName}
      </span>
    </Link>
  );
}
