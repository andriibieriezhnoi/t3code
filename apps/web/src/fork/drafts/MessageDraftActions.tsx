import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useGT } from "gt-react";
import { CheckIcon, SendIcon, SlackIcon } from "lucide-react";

import { useComposerDraftStore } from "~/composerDraftStore";
import { useCopyToClipboard } from "~/hooks/useCopyToClipboard";
import { Button } from "~/components/ui/button";
import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";
import { reportMarkdownActionFailure } from "~/components/chat/markdownActionFailure";
import { messageDraftId, messageDraftToHtml } from "./messageDraft.logic";
import { useSentDraftStore } from "./sentDraftStore";

/** Copies a message the agent drafted for Slack, and marks it sent. */
export function MessageDraftActions(props: {
  readonly draft: string;
  readonly threadRef: ScopedThreadRef;
}) {
  const { draft, threadRef } = props;
  const gt = useGT();
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    timeout: 1200,
    onError: (cause) =>
      reportMarkdownActionFailure({ operation: "copy-code-block", language: "text" }, cause),
  });
  const key = `${scopedThreadKey(threadRef)}:${messageDraftId(draft)}`;
  const sent = useSentDraftStore((state) => state.sentKeys.includes(key));
  const setSent = useSentDraftStore((state) => state.setSent);
  const copyLabel = isCopied ? gt`Copied` : gt`Copy for Slack`;
  const sentLabel = sent ? gt`Sent. Click to undo` : gt`Mark as sent`;

  const toggleSent = () => {
    setSent(key, !sent);
    if (sent) return;
    const drafts = useComposerDraftStore.getState();
    if ((drafts.getComposerDraft(threadRef)?.prompt ?? "").trim() !== "") return;
    drafts.setPrompt(threadRef, /[а-яё]/iu.test(draft) ? "Отправлено." : "Sent.");
  };

  return (
    <>
      <SharedTooltipTrigger
        label={sentLabel}
        render={
          <Button
            type="button"
            variant={sent ? "secondary" : "ghost-muted"}
            size={sent ? "xs" : "icon-xs"}
            aria-label={sentLabel}
            aria-pressed={sent}
            onClick={toggleSent}
          />
        }
      >
        {sent ? <CheckIcon className="size-3" /> : <SendIcon className="size-3" />}
        {sent ? gt({ context: "message draft state" })`Sent` : null}
      </SharedTooltipTrigger>
      <SharedTooltipTrigger
        label={copyLabel}
        render={
          <Button
            type="button"
            variant="ghost-muted"
            size="icon-xs"
            aria-label={copyLabel}
            onClick={() =>
              copyToClipboard(draft.trim(), undefined, { "text/html": messageDraftToHtml(draft) })
            }
          />
        }
      >
        {isCopied ? <CheckIcon className="size-3" /> : <SlackIcon className="size-3" />}
      </SharedTooltipTrigger>
    </>
  );
}
