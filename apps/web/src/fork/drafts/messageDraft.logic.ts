const MIN_WORDS = 5;

/** Whether an untagged block reads as a message to send, not as output, a tree or code. */
export function looksLikeMessageDraft(code: string): boolean {
  const lines = code.split("\n").filter((line) => line.trim().length > 0);
  const words = code.match(/\p{L}{2,}/gu) ?? [];
  if (words.length < MIN_WORDS) return false;
  if (
    lines.some((line) =>
      /^\s*[$❯>#]\s|^\s{4,}(?![-*•]\s|\d+[.)]\s)\S|[│├└┌─]|^[^\p{L}]*[{}]\s*$|\);\s*$|^\d{4}-\d\d-\d\dT/u.test(
        line,
      ),
    )
  )
    return false;
  const letters = code.match(/[\p{L}\s]/gu)?.length ?? 0;
  return letters / code.length > 0.75 && words.length / lines.length >= 2.5;
}

const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const INLINE =
  /`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|<(https?:\/\/[^|>\s]+)\|([^>\n]+)>|(https?:\/\/[^\s<>]+[^\s<>.,:;!?)\]])|\*\*([^*\n]+)\*\*|(?<![\p{L}\d*])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?![\p{L}\d*])/gu;

function inlineHtml(text: string): string {
  let html = "";
  let end = 0;
  for (const match of text.matchAll(INLINE)) {
    const [whole, code, label, href, slackHref, slackLabel, url, bold, slackBold] = match;
    html += escapeHtml(text.slice(end, match.index));
    end = match.index + whole.length;
    if (code !== undefined) html += `<code>${escapeHtml(code)}</code>`;
    else if (bold !== undefined || slackBold !== undefined)
      html += `<b>${inlineHtml(bold ?? slackBold ?? "")}</b>`;
    else {
      const target = href ?? slackHref ?? url ?? "";
      html += `<a href="${escapeHtml(target)}">${escapeHtml(label ?? slackLabel ?? target)}</a>`;
    }
  }
  return html + escapeHtml(text.slice(end));
}

/** Slack's composer reads formatting from HTML only, whether the draft uses Markdown or mrkdwn. */
export function messageDraftToHtml(draft: string): string {
  let html = "";
  let list: "ul" | "ol" | null = null;
  let previousLine = false;
  for (const line of draft.trim().split("\n")) {
    const item = /^\s*(?:([-*•])|\d+[.)])\s+(.*)$/u.exec(line);
    const kind = item === null ? null : item[1] === undefined ? "ol" : "ul";
    if (kind !== list) {
      if (list !== null) html += `</${list}>`;
      if (kind !== null) html += `<${kind}>`;
      list = kind;
      previousLine = false;
    }
    if (item !== null) {
      html += `<li>${inlineHtml(item[2] ?? "")}</li>`;
      continue;
    }
    if (previousLine) html += "<br>";
    html += inlineHtml(line);
    previousLine = true;
  }
  if (list !== null) html += `</${list}>`;
  return `<meta charset="utf-8">${html}`;
}

/** Short stable id for a draft, so its sent mark survives a reload without keeping the text. */
export function messageDraftId(draft: string): string {
  let hash = 5381;
  for (const glyph of draft.trim()) hash = ((hash * 33) ^ (glyph.codePointAt(0) ?? 0)) >>> 0;
  return hash.toString(36);
}
