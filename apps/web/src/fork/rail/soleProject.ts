import { createContext, use } from "react";

import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";

export const SoleProjectContext = createContext<SidebarProjectSnapshot | null>(null);

/** The one project the sidebar is narrowed to. */
export const useSoleScopedProject = () => use(SoleProjectContext);
