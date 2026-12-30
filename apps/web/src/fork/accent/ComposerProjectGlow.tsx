import { cn } from "~/lib/utils";
import { projectAccentClassName, projectGlowShape } from "./projectAccent";

/** Tints the card's glass with the project's color, like the sidebar. An attached banner
    splits the card into surfaces of its own, so the tint steps aside. */
export function ComposerProjectGlow({
  project,
}: {
  project: Parameters<typeof projectAccentClassName>[0] | null;
}) {
  return (
    <div
      aria-hidden
      data-slot="composer-project-glow"
      className={cn(
        "pointer-events-none absolute inset-0 -z-1 rounded-2xl bg-composer-project-glow dark:inset-x-4 dark:bottom-auto dark:z-2 dark:h-px dark:bg-composer-project-edge transition-[color,opacity,--project-glow-x,--project-glow-y] duration-1000 ease-drawer motion-reduce:transition-none contrast-more:hidden forced-colors:hidden group-has-data-[composer-banner-surface=attached]/composer-surface:hidden",
        project ? cn("opacity-20 dark:opacity-60", projectAccentClassName(project)) : "opacity-0",
      )}
      style={project ? projectGlowShape(project) : undefined}
    />
  );
}
