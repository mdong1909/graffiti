import type { ToolColor } from "../theme/color.ts";
import type { FeedbackKind } from "./feedback.ts";

/**
 * How each kind reads: its name, its message's placeholder, and its one color, which its icon,
 * mark, and chip take everywhere through the theme (`tintText`, `Mark`). Its placeholder takes the app's name. A kind is a
 * category, not a state, so it never takes a status tone.
 */
export const FEEDBACK_KIND_LABELS: Record<
  FeedbackKind,
  { label: string; color: ToolColor; placeholder: (app: string) => string }
> = {
  bug: {
    label: "Bug",
    color: "red",
    placeholder: () => "What happened, and what did you expect?",
  },
  idea: {
    label: "Idea",
    color: "yellow",
    placeholder: (app) => `What would make ${app} better?`,
  },
  question: {
    label: "Question",
    color: "blue",
    placeholder: () => "What are you trying to do?",
  },
  praise: {
    label: "Praise",
    color: "pink",
    placeholder: () => "What’s working well?",
  },
};
