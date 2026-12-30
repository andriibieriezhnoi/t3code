import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { isSubagentShellActive } from "@t3tools/client-runtime/state/thread-subagents";
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import { Link } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { ChevronDownIcon, ChevronRightIcon, CircleCheckIcon, CircleXIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { useAgentBatch } from "~/fork/agents/agentBatches";
import { buildThreadRouteParams } from "~/threadRoutes";
import { TopStatusIcon } from "~/components/sidebar/SidebarThreadRow";
import { Button } from "~/components/ui/button";
import { isThreadRunning, type RunningEntry } from "./projectActivity.logic";
import { INBOX_LINE_CLASS_NAME, ThreadLine } from "./ThreadLine";

function AgentLine(props: {
  readonly parent: EnvironmentThreadShell;
  readonly agent: OrchestrationV2ThreadShell;
}) {
  const { parent, agent } = props;
  return (
    <Link
      to="/$environmentId/$threadId"
      params={buildThreadRouteParams(scopeThreadRef(parent.environmentId, agent.id))}
      className={INBOX_LINE_CLASS_NAME}
    >
      {isSubagentShellActive(agent) ? (
        <TopStatusIcon icon="working" className="text-info-foreground" />
      ) : agent.status === "failed" ? (
        <CircleXIcon aria-hidden className="size-3.5 shrink-0 text-destructive" />
      ) : (
        <CircleCheckIcon aria-hidden className="size-3.5 shrink-0 text-success-foreground" />
      )}
      <span className="min-w-0 flex-1 truncate text-muted-foreground">{agent.title}</span>
    </Link>
  );
}

function Batch(props: {
  readonly entry: RunningEntry;
  readonly agents: ReactNode;
  readonly done: number;
  readonly total: number;
}) {
  const { entry, done, total } = props;
  const gt = useGT();
  const [open, setOpen] = useState(false);
  if (total === 0) return <ThreadLine thread={entry.thread} />;
  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex min-w-0 items-center gap-1">
        <div className="min-w-0 flex-1">
          <ThreadLine thread={entry.thread} />
        </div>
        <Button size="xs" variant="ghost-muted" aria-expanded={open} onClick={() => setOpen(!open)}>
          {gt`${{ done }}/${{ total }} done`}
          {open ? <ChevronDownIcon /> : <ChevronRightIcon />}
        </Button>
      </div>
      {open ? (
        <div className="ms-4.5 flex min-w-0 flex-col border-s border-border/70 ps-2">
          {props.agents}
        </div>
      ) : null}
    </div>
  );
}

/** A working thread with the threads and agents it started nested under it. */
export function RunningThread({ entry }: { readonly entry: RunningEntry }) {
  const batch = useAgentBatch(entry.thread);
  return (
    <Batch
      entry={entry}
      total={batch.children.length + entry.launched.length}
      done={batch.done + entry.launched.filter((thread) => !isThreadRunning(thread)).length}
      agents={
        <>
          {entry.launched.map((thread) => (
            <ThreadLine key={thread.id} thread={thread} />
          ))}
          {batch.children.map((agent) => (
            <AgentLine key={agent.id} parent={entry.thread} agent={agent} />
          ))}
        </>
      }
    />
  );
}
