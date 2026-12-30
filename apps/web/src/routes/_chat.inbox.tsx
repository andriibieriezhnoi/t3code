import { createFileRoute } from "@tanstack/react-router";

import { InboxPage } from "~/fork/inbox/InboxPage";

export const Route = createFileRoute("/_chat/inbox")({
  validateSearch: (raw: Record<string, unknown>): { project?: string } =>
    typeof raw.project === "string" && raw.project !== "" ? { project: raw.project } : {},
  component: InboxPage,
});
