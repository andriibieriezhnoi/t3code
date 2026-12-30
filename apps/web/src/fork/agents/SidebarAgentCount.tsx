import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";

import { useAgentBatch } from "./agentBatches";

/** Finished and started agents of a busy thread, as `4/6`. */
export function SidebarAgentCount(props: {
  readonly thread: EnvironmentThreadShell;
  readonly running: number;
}) {
  const { children, done } = useAgentBatch(props.thread);
  return children.length > 1 ? `${done}/${children.length}` : props.running;
}
