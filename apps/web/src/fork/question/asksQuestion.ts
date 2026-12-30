/** How many closing paragraphs can hold the question; earlier ones are usually rhetorical. */
const CLOSING_PARAGRAPHS = 3;

// A question mark that ends a word, so `?v=4` inside a URL does not count.
const ASKS = /[?？](?=["'»”)\]*_`]*(?:\s|$))/u;

/** Whether an agent's reply ends on a question to the user. */
export function asksQuestion(reply: string): boolean {
  return reply
    .replace(/```[\s\S]*?(?:```|$)/g, "\n\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(/\n\s*\n/)
    .filter((paragraph) => paragraph.trim().length > 0)
    .slice(-CLOSING_PARAGRAPHS)
    .some((paragraph) => ASKS.test(paragraph));
}
