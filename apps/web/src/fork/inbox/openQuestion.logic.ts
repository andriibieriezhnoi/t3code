export interface OpenQuestion {
  /** The paragraph that asks, as written by the agent. */
  readonly question: string;
  /** The question on its own, without Markdown, for one line of a list. */
  readonly headline: string;
  /** Replies that make sense for a yes/no question, in the question's language. */
  readonly quickReplies: { readonly yes: string; readonly no: string } | null;
  /** A "yes" would send, publish, merge, deploy, pay or delete something. */
  readonly risky: boolean;
}

// A short paragraph says what "them" in its question means, so only a long one is cut to the question.
const MAX_HEADLINE_LENGTH = 200;

/** How many closing paragraphs can hold the question; earlier ones are usually rhetorical. */
const CLOSING_PARAGRAPHS = 3;

// A question mark that ends a word, so `?v=4` inside a URL does not count.
const ASKS = /[?？](?=["'»”)\]*_`]*(?:\s|$))/u;
const EITHER_OR = /(?:^|\s)(?:или|либо|or)\s/iu;
const OPEN_QUESTION =
  /(?:^|[\s(«"*])(?:как(?:ой|ая|ое|ие|им|ую)?|что|чего|чем|кто|кому|кого|где|куда|откуда|когда|сколько|почему|зачем|what|which|who|whom|where|when|why|how)(?=[\s,?])/iu;
const RISKY =
  /депло|задепло|выкат|релиз|прод(?:\b|[аеу](?![а-яё])|акшен)|отправ|пошл|посла|опублик|удал|сотр|стере|снес|влива|влить|слива|слить|стейдж|мерж|смерж|пуш|запуш|миграц|оплат|возврат|списа|\b(?:deploy|release|staging|prod|production|send|post|publish|delete|remove|drop|wipe|merge|push|migrate|pay|refund|charge)/iu;

function closingParagraphs(text: string): string[] {
  const prose = text
    .replace(/```[\s\S]*?(?:```|$)/g, "\n\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();
  return prose
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
    .slice(-CLOSING_PARAGRAPHS);
}

function lastAskingSentence(paragraph: string): string {
  const sentences = paragraph.split(/(?<=[.!?？…])\s+|\n+/u);
  return sentences.findLast((sentence) => ASKS.test(sentence)) ?? paragraph;
}

const withoutMarkdown = (text: string) =>
  text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|__|`/g, "")
    .replace(/^\s*(?:[-*>]|#+|\d+\.)\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();

/** The question an agent's reply ends on, or null when it does not wait for an answer. */
export function resolveOpenQuestion(reply: string): OpenQuestion | null {
  const question = closingParagraphs(reply).findLast((paragraph) => ASKS.test(paragraph));
  if (question === undefined) return null;
  const asked = lastAskingSentence(question);
  const questionCount = question.match(new RegExp(ASKS, "gu"))?.length ?? 0;
  const yesNo = questionCount === 1 && !EITHER_OR.test(asked) && !OPEN_QUESTION.test(asked);
  return {
    question,
    headline: withoutMarkdown(
      questionCount === 1 && question.length > MAX_HEADLINE_LENGTH ? asked : question,
    ),
    quickReplies: !yesNo
      ? null
      : /[а-яё]/iu.test(asked)
        ? { yes: "Да", no: "Нет" }
        : { yes: "Yes", no: "No" },
    risky: RISKY.test(question),
  };
}
