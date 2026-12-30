import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { Link } from "@tanstack/react-router";
import { useGT, useMessages } from "gt-react";
import { MessageSquareIcon } from "lucide-react";

import { useOpenPrLink } from "~/lib/openPullRequestLink";
import { buildThreadRouteParams } from "~/threadRoutes";
import {
  pullRequestChecksStatePresentation,
  resolvePullRequestState,
} from "~/components/pullRequest/pullRequestPresentation";
import { Button } from "~/components/ui/button";
import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";
import type { ThreadReview } from "./projectActivity.logic";
import { INBOX_LINE_CLASS_NAME } from "./ThreadLine";

/** An open pull request, with its checks and a way back to the thread that made it. */
export function ReviewLine({ review }: { readonly review: ThreadReview }) {
  const { thread, link } = review;
  const gt = useGT();
  const m = useMessages();
  const openPullRequest = useOpenPrLink();
  const threadRef = scopeThreadRef(thread.environmentId, thread.id);
  const state = resolvePullRequestState(
    { state: link.snapshot?.state ?? "open", isDraft: link.snapshot?.isDraft === true },
    m,
  );
  const checksState = link.snapshot?.checksState;
  const checks = checksState ? pullRequestChecksStatePresentation(checksState, m) : null;
  return (
    <div className="flex min-w-0 items-center gap-1">
      <a
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(event) => openPullRequest(event, link.url, threadRef)}
        className={`${INBOX_LINE_CLASS_NAME} flex-1`}
      >
        <state.Icon aria-hidden className={`size-4 shrink-0 ${state.toneClassName}`} />
        <span className="min-w-0 flex-1 truncate">{link.snapshot?.title ?? link.url}</span>
        {checks ? (
          <checks.Icon
            role="img"
            aria-label={checks.label}
            className={`size-3.5 shrink-0 ${checks.toneClassName}`}
          />
        ) : null}
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">#{link.number}</span>
      </a>
      <SharedTooltipTrigger
        label={thread.title}
        render={
          <Button
            size="icon-sm"
            variant="ghost-muted"
            aria-label={gt`Open thread ${{ title: thread.title }}`}
            render={
              <Link to="/$environmentId/$threadId" params={buildThreadRouteParams(threadRef)} />
            }
          />
        }
      >
        <MessageSquareIcon />
      </SharedTooltipTrigger>
    </div>
  );
}
