export interface SlackMessageLink {
  readonly sentAt: string;
  readonly inThread: boolean;
}

/** The time a Slack message permalink carries in its path, or null for any other URL. */
export function parseSlackMessageLink(url: string): SlackMessageLink | null {
  if (!URL.canParse(url)) return null;
  const { hostname, pathname, searchParams } = new URL(url);
  if (!hostname.endsWith(".slack.com")) return null;
  const seconds = /^\/archives\/[A-Z0-9]+\/p(\d{10})\d{6}\/?$/.exec(pathname)?.[1];
  if (seconds === undefined) return null;
  return {
    sentAt: new Date(Number(seconds) * 1_000).toISOString(),
    inThread: searchParams.has("thread_ts"),
  };
}
