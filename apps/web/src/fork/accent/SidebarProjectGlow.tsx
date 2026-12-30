import { cn } from "~/lib/utils";
import { projectAccentClassName, projectGlowShape } from "./projectAccent";

/** Lights the sidebar's backdrop in the project's color; in light mode the glass panel paints over it.
    Stays mounted without a project, so the light fades instead of cutting. */
export function SidebarProjectGlow({
  project,
}: {
  project: Parameters<typeof projectAccentClassName>[0] | null;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 hidden rounded-[inherit] bg-sidebar-project-glow dark:z-0 dark:bg-sidebar-project-glow-dark transition-[color,opacity,--project-glow-x,--project-glow-y] duration-1000 ease-drawer motion-reduce:transition-none md:block contrast-more:hidden forced-colors:hidden",
        project ? cn("opacity-45 dark:opacity-22", projectAccentClassName(project)) : "opacity-0",
      )}
      style={project ? projectGlowShape(project) : undefined}
    />
  );
}
