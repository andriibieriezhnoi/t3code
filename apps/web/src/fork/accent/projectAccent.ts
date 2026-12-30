import type { CSSProperties } from "react";
import type { ProjectIconColor, ProjectIconOverride } from "@t3tools/contracts/project";

import { projectIconColorClassName } from "~/projectIconColors";
import { deriveProjectIdentity } from "~/projectIdentity";

/** The project's icon color as a text class: the one the user picked, else the one its name gives. */
export function projectAccentClassName(project: {
  readonly title: string;
  readonly projectIcon?: ProjectIconOverride | null | undefined;
}): string {
  const icon = project.projectIcon;
  const color: ProjectIconColor =
    icon && "color" in icon ? icon.color : deriveProjectIdentity(project.title).color;
  return projectIconColorClassName(color);
}

/** Where the project's glow pools, as the CSS variables its gradients read. Each name gives one shape. */
export function projectGlowShape(project: { readonly title: string }): CSSProperties {
  let hash = 0;
  for (const glyph of project.title) {
    hash = (hash * 31 + (glyph.codePointAt(0) ?? 0)) % 9973;
  }
  return {
    "--project-glow-x": (hash % 5) / 4,
    "--project-glow-y": (Math.floor(hash / 5) % 4) / 3,
  } as CSSProperties;
}
