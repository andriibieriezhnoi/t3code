import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { Link } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { ArrowUpIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";

import { useThreadActions } from "~/hooks/useThreadActions";
import { useNowMinute } from "~/hooks/useNowMinute";
import { cn } from "~/lib/utils";
import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";
import type { WaitingKind, WaitingThread } from "./waitingThreads";
import { buildThreadRouteParams } from "~/threadRoutes";
import ChatMarkdown from "~/components/ChatMarkdown";
import { RelativeTime } from "~/components/RelativeTime";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";
import { toastManager } from "~/components/ui/toast";
import { useReplyToThread } from "./useReplyToThread";
import { projectRefKey } from "./useWaitingThreads";
import type { OpenQuestion } from "./openQuestion.logic";
import { useWaitingDismissalStore } from "./waitingDismissalStore";

const LATER_MS = 3 * 60 * 60 * 1_000;
const OLD_AFTER_MS = 3 * 24 * 60 * 60 * 1_000;

function useWaitingKindLabel(kind: WaitingKind): string {
  const gt = useGT();
  switch (kind) {
    // Its own words stand in for a label.
    case "question":
      return "";
    case "approval":
      return gt`Asks you to approve an action`;
    case "input":
      return gt`Asks a question with options`;
    case "action":
      return gt`Waits for something only you can do`;
    case "request":
      return gt`A guest's message waits for you`;
    case "limited":
      return gt`Stopped at a usage limit`;
  }
}

/** Answer controls for a question the agent wrote as plain text. */
function QuestionReply(props: { readonly entry: WaitingThread; readonly open: OpenQuestion }) {
  const { entry, open } = props;
  const gt = useGT();
  const reply = useReplyToThread();
  const [text, setText] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const { quickReplies } = open;

  const send = async (answer: string) => {
    if (sending || answer.trim().length === 0) return;
    setSending(true);
    const sent = await reply(entry, answer.trim());
    setSending(false);
    setConfirming(null);
    if (sent) setText("");
  };

  if (confirming !== null) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={sending} onClick={() => void send(confirming)}>
          {gt`Send “${{ answer: confirming }}”`}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
          {gt`Cancel`}
        </Button>
      </div>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void send(text);
      }}
    >
      {quickReplies ? (
        <>
          <Button
            size="sm"
            disabled={sending}
            onClick={() => {
              if (open.risky) setConfirming(quickReplies.yes);
              else void send(quickReplies.yes);
            }}
          >
            {quickReplies.yes}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={sending}
            onClick={() => void send(quickReplies.no)}
          >
            {quickReplies.no}
          </Button>
        </>
      ) : null}
      <div className="flex min-w-48 flex-1 items-center gap-1.5">
        <Input
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          placeholder={gt`Reply…`}
          aria-label={gt`Reply to ${{ title: entry.thread.title }}`}
          disabled={sending}
        />
        {text.trim().length > 0 ? (
          <Button
            type="submit"
            size="icon-sm"
            variant="secondary"
            aria-label={gt`Send reply`}
            disabled={sending}
          >
            <ArrowUpIcon />
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function WaitingRow(props: {
  readonly entry: WaitingThread;
  readonly project: SidebarProjectSnapshot | undefined;
  readonly namesProject: boolean;
  readonly expanded: boolean;
  readonly onToggle: () => void;
}) {
  const { entry, project, expanded } = props;
  const gt = useGT();
  const kindLabel = useWaitingKindLabel(entry.kind);
  const { snoozeThread } = useThreadActions();
  const dismiss = useWaitingDismissalStore((state) => state.dismiss);
  const restore = useWaitingDismissalStore((state) => state.restore);
  const threadRef = scopeThreadRef(entry.thread.environmentId, entry.thread.id);
  const headline = entry.open?.headline ?? kindLabel;
  const hide = () => {
    dismiss(entry.key, entry.waitId);
    const toastId = toastManager.add({
      type: "success",
      title: gt`Hidden from Waiting on you`,
      description: entry.thread.title,
      actionProps: {
        children: gt`Undo`,
        onClick: () => {
          restore(entry.key);
          toastManager.close(toastId);
        },
      },
    });
  };
  return (
    <article
      className={cn(
        "flex min-w-0 flex-col rounded-xl border",
        expanded ? "border-border bg-card/40 shadow-xs/5" : "border-transparent",
      )}
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={props.onToggle}
        className={cn(
          "flex min-w-0 cursor-pointer items-start gap-4 rounded-xl px-3.5 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          !expanded && "transition-colors hover:bg-muted/50",
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            className={cn(
              "text-sm font-medium text-foreground wrap-break-word",
              !expanded && "line-clamp-2",
            )}
            dir="auto"
          >
            {headline}
          </span>
          <span className="truncate text-xs text-muted-foreground" dir="auto">
            {project && props.namesProject
              ? `${project.displayName} · ${entry.thread.title}`
              : entry.thread.title}
          </span>
        </span>
        <span className="shrink-0 pt-0.5 text-xs text-muted-foreground tabular-nums">
          <RelativeTime timestamp={entry.since} />
        </span>
      </button>
      {expanded ? (
        <div className="flex min-w-0 flex-col gap-3 px-3.5 pb-3">
          {entry.open ? (
            <>
              {entry.reply !== null && entry.reply.trim() !== entry.open.headline ? (
                <div className="max-h-96 overflow-y-auto rounded-lg bg-muted/40 p-3 text-sm">
                  <ChatMarkdown
                    text={entry.reply}
                    cwd={entry.thread.worktreePath ?? project?.workspaceRoot}
                    threadRef={threadRef}
                    lineBreaks
                  />
                </div>
              ) : null}
              <QuestionReply key={entry.waitId} entry={entry} open={entry.open} />
            </>
          ) : null}
          <div className="-mx-2 flex flex-wrap items-center gap-1">
            <Button
              size="xs"
              variant={entry.open ? "ghost-muted" : "default"}
              className={entry.open ? undefined : "mx-2"}
              render={
                <Link to="/$environmentId/$threadId" params={buildThreadRouteParams(threadRef)} />
              }
            >
              {gt`Open thread`}
            </Button>
            {entry.open ? (
              <SharedTooltipTrigger
                label={gt`Snooze for 3 hours`}
                render={
                  <Button
                    size="xs"
                    variant="ghost-muted"
                    onClick={() =>
                      void snoozeThread(threadRef, new Date(Date.now() + LATER_MS).toISOString())
                    }
                  />
                }
              >
                {gt({ context: "button, answer a question later" })`Later`}
              </SharedTooltipTrigger>
            ) : null}
            <SharedTooltipTrigger
              label={gt`Not waiting: hide until the thread runs again`}
              render={<Button size="xs" variant="ghost-muted" onClick={hide} />}
            >
              {gt`Not waiting`}
            </SharedTooltipTrigger>
          </div>
        </div>
      ) : null}
    </article>
  );
}

/** Questions as a list where one opens at a time; old ones fold under the fresh ones. */
export function WaitingList(props: {
  readonly waiting: readonly WaitingThread[];
  readonly projectByRef: ReadonlyMap<string, SidebarProjectSnapshot>;
  /** Rows name their project where several mix. */
  readonly namesProject: boolean;
}) {
  const { waiting, projectByRef } = props;
  const gt = useGT();
  // Undefined until the user picks: a lone question starts open, and a lone old group unfolded.
  const [pickedKey, setPickedKey] = useState<string | null>();
  const [pickedOldOpen, setPickedOldOpen] = useState<boolean>();
  const oldBefore = Date.parse(useNowMinute()) - OLD_AFTER_MS;
  const fresh = waiting.filter((entry) => Date.parse(entry.since) >= oldBefore);
  const old = waiting.filter((entry) => Date.parse(entry.since) < oldBefore);
  const openKey = pickedKey === undefined && waiting.length === 1 ? waiting[0]?.key : pickedKey;
  const oldOpen = pickedOldOpen ?? fresh.length === 0;
  const renderRow = (entry: WaitingThread) => (
    <WaitingRow
      key={entry.key}
      entry={entry}
      project={projectByRef.get(projectRefKey(entry.thread))}
      namesProject={props.namesProject}
      expanded={entry.key === openKey}
      onToggle={() => setPickedKey(entry.key === openKey ? null : entry.key)}
    />
  );
  return (
    <div className="-mx-3.5 flex min-w-0 flex-col gap-1">
      {fresh.map(renderRow)}
      {old.length > 0 ? (
        <Button
          size="sm"
          variant="ghost-muted"
          className="mx-1 self-start"
          aria-expanded={oldOpen}
          onClick={() => setPickedOldOpen(!oldOpen)}
        >
          {gt`Waiting longer than 3 days: ${{ count: old.length }}`}
          <ChevronDownIcon className={cn(oldOpen && "rotate-180")} />
        </Button>
      ) : null}
      {oldOpen ? old.map(renderRow) : null}
    </div>
  );
}
