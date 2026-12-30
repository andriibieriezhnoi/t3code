import { useGT } from "gt-react";

import { useThreadAsksQuestion } from "./useWaitingThreads";

/** The badge of a finished thread whose last reply asks the user something, or null. */
export function useQuestionStatus(threadKey: string, applies: boolean) {
  const gt = useGT();
  const asksQuestion = useThreadAsksQuestion(threadKey);
  if (!applies || !asksQuestion) return null;
  return {
    label: gt({ context: "thread status: the agent's last reply asks the user" })`Question`,
    icon: "input" as const,
    className: "text-indigo-600 dark:text-indigo-300",
  };
}
