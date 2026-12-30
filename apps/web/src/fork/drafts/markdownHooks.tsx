import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ComponentProps } from "react";

import { MarkdownExternalLinkContent as UpstreamLinkContent } from "~/components/chat/MarkdownExternalLink";
import { looksLikeMessageDraft } from "./messageDraft.logic";
import { MessageDraftActions } from "./MessageDraftActions";
import { parseSlackMessageLink } from "./slackLink.logic";
import { SlackMessageLinkContent } from "./SlackMessageLinkContent";

/** What a bare Slack permalink copies as; its chip shows a date instead of the address. */
export function slackLinkCopy(text: string | null, href: string | undefined): string | undefined {
  return href && text === href && parseSlackMessageLink(href) ? href : undefined;
}

/** Upstream's link content, with a bare Slack permalink shown as the message it points to. */
export function MarkdownExternalLinkContent(props: ComponentProps<typeof UpstreamLinkContent>) {
  const { host, plainText } = props;
  const link = plainText ? parseSlackMessageLink(plainText) : null;
  // A label that names another host than the link opens must not pass for the real thing.
  if (!plainText || link === null || new URL(plainText).host !== host)
    return <UpstreamLinkContent {...props} />;
  return <SlackMessageLinkContent link={link} />;
}

/** Buttons for a code block that reads as a message to send. */
export function messageDraftActions(
  code: string,
  language: string,
  fenceTitle: string | null,
  isStreaming: boolean,
  threadRef: ScopedThreadRef | undefined,
) {
  if (!threadRef || isStreaming || language !== "text" || fenceTitle !== null) return undefined;
  return looksLikeMessageDraft(code) ? (
    <MessageDraftActions draft={code} threadRef={threadRef} />
  ) : undefined;
}
