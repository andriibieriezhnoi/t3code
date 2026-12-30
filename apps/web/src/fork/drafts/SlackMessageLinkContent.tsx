import { useGT } from "gt-react";
import { SlackIcon } from "lucide-react";

import { useClientSettings } from "~/hooks/useSettings";
import { formatDateTimeTimestamp } from "~/timestampFormat";
import type { SlackMessageLink } from "./slackLink.logic";

/** Stands in for a pasted Slack permalink, whose only readable part is the time it was sent. */
export function SlackMessageLinkContent({ link }: { readonly link: SlackMessageLink }) {
  const gt = useGT();
  const timestampFormat = useClientSettings((settings) => settings.timestampFormat);
  const sentAt = formatDateTimeTimestamp(link.sentAt, timestampFormat);
  return (
    <span className="whitespace-nowrap">
      <SlackIcon
        aria-hidden
        className="ms-[0.25em] me-[0.2em] inline-block size-3.5 [vertical-align:-0.125em]"
      />
      {link.inThread ? gt`Slack thread, ${{ sentAt }}` : gt`Slack message, ${{ sentAt }}`}
    </span>
  );
}
