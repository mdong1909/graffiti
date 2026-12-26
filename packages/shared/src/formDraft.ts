/** What was typed in a form that was closed by accident, kept in memory until it's opened again. */
export type FormDraft<Values> = {
  /** What was kept, or undefined once it's too old. */
  read: (now?: number) => Values | undefined;
  keep: (values: Values, now?: number) => void;
  /** For when it's been sent, or thrown away on purpose. */
  clear: () => void;
};

/** One per form, at module level, so it outlasts the page the form is on. A reload forgets it. */
export const createFormDraft = <Values>(): FormDraft<Values> => {
  let kept: { values: Values; until: number } | undefined;

  return {
    read: (now = Date.now()) => {
      if (kept && now >= kept.until) {
        kept = undefined;
      }

      return kept?.values;
    },
    keep: (values, now = Date.now()) => {
      kept = { values, until: now + DRAFT_KEPT_MS };
    },
    clear: () => {
      kept = undefined;
    },
  };
};

const DRAFT_KEPT_MS = 10 * 60 * 1000;
