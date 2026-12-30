import * as Schema from "effect/Schema";

import { THREAD_SIDEBAR_WIDTH_STORAGE_KEY } from "~/components/threadSidebarWidth";
import { setLocalStorageItem } from "~/hooks/useLocalStorage";
import { useProjectRailWidth } from "./projectRailStore";

// The widths of `w-13` and `w-50` in SidebarProjectRail.
const NARROW_RAIL_REM = 3.25;
const WIDE_RAIL_REM = 12.5;

/** The rail's share of the sidebar. The stored width covers the narrow rail; project names add to it. */
export function useRailSidebarWidth(interfaceFontSize: number) {
  const extraWidth = useProjectRailWidth().expanded
    ? (WIDE_RAIL_REM - NARROW_RAIL_REM) * interfaceFontSize
    : 0;
  return {
    minimumWidth: NARROW_RAIL_REM * interfaceFontSize + extraWidth,
    extraWidth,
    /** Replaces the total width the sidebar just stored and returns the width to keep. */
    storeWidth(totalWidth: number) {
      const width = totalWidth - extraWidth;
      try {
        setLocalStorageItem(THREAD_SIDEBAR_WIDTH_STORAGE_KEY, width, Schema.Finite);
      } catch (error) {
        console.error("Could not persist thread sidebar width.", error);
      }
      return width;
    },
  };
}
