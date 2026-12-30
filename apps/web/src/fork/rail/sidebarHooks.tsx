import type { ReactNode } from "react";

import { SidebarFolderDrop as UpstreamFolderDrop } from "~/components/sidebar/SidebarFolderDrop";
import { SidebarProjectGlow } from "~/fork/accent/SidebarProjectGlow";
import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";
import { SoleProjectContext } from "./soleProject";

export { useRailFolderMenu } from "./railFolderMenu";
export { SidebarProjectRail } from "./SidebarProjectRail";

/** Turns off the upstream controls the rail replaces. */
export const HAS_PROJECT_RAIL: boolean = true;

/**
 * Upstream's sidebar body with the rail beside the thread list, lit in the color of the one project
 * it shows. The tuple makes a change of upstream's layout a type error.
 */
export function SidebarFolderDrop(props: {
  readonly children: [header: ReactNode, threads: ReactNode, footer: ReactNode];
  readonly rail: ReactNode;
  readonly scopedProjects: readonly SidebarProjectSnapshot[];
}) {
  const [header, threads, footer] = props.children;
  const project = props.scopedProjects.length === 1 ? props.scopedProjects[0]! : null;
  return (
    <SoleProjectContext value={project}>
      <SidebarProjectGlow project={project} />
      <UpstreamFolderDrop>
        {header}
        <div className="flex min-h-0 flex-1">
          {props.rail}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">{threads}</div>
        </div>
        {footer}
      </UpstreamFolderDrop>
    </SoleProjectContext>
  );
}
