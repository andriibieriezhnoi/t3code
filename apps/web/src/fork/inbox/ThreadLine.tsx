import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { Link } from "@tanstack/react-router";
import { useGT } from "gt-react";
import type { ReactNode } from "react";

import { buildThreadRouteParams } from "~/threadRoutes";
import { useUiStateStore } from "~/uiStateStore";
import { RelativeTime } from "~/components/RelativeTime";
import { resolveThreadLastVisitedAt } from "~/components/Sidebar.logic";
import {
  resolveSidebarThreadStatus,
  ThreadTopStatusLabel,
} from "~/components/sidebar/SidebarThreadRow";

export const INBOX_LINE_CLASS_NAME =
  "flex min-h-9 min-w-0 items-center gap-2 rounded-lg px-2.5 text-sm outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

/** One thread on one line, with its status on the right, or how long ago it finished. */
export function ThreadLine(props: {
  readonly thread: EnvironmentThreadShell;
  readonly aside?: ReactNode;
}) {
  const { thread } = props;
  const gt = useGT();
  const threadRef = scopeThreadRef(thread.environmentId, thread.id);
  const localLastVisitedAt = useUiStateStore(
    (state) => state.threadLastVisitedAtById[scopedThreadKey(threadRef)],
  );
  const { status, topStatus } = resolveSidebarThreadStatus(
    thread,
    resolveThreadLastVisitedAt(thread.lastVisitedAt, localLastVisitedAt),
    null,
    gt,
  );
  const completedAt = thread.latestRun?.completedAt;
  return (
    <Link
      to="/$environmentId/$threadId"
      params={buildThreadRouteParams(threadRef)}
      className={INBOX_LINE_CLASS_NAME}
    >
      <span className="min-w-0 flex-1 truncate">{thread.title}</span>
      {props.aside}
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {topStatus ? (
          <ThreadTopStatusLabel topStatus={topStatus} status={status} thread={thread} />
        ) : completedAt ? (
          <RelativeTime timestamp={completedAt} />
        ) : null}
      </span>
    </Link>
  );
}
