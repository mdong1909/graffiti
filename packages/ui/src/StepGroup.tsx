import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Tooltip } from "@mantine/core";
import { CaretRightIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { useClosedStep } from "./closedSteps.ts";

import classes from "./Steps.module.css";

/** One kind of step in a group's tally: its icon, how many, and the words for its tooltip. */
export interface StepTally {
  icon: Icon;
  count: number;
  /** "3 files read", "2 commands". */
  label: string;
}

/** One thing that came of a group's steps, said in its head after the title. */
export interface StepFact {
  /** Names it among the others. */
  key: string;
  icon: Icon;
  /** The icon's color, its kind's own. Left out, it's the head's gray. */
  color?: ToolColor | undefined;
  /** What it says: "3 files" and a `DiffSize`, "2 commits". */
  words: ReactNode;
}

/**
 * A frame around a run of `StepRow`s between messages, with lines between them. With a `title`
 * it gets a head saying how long the turn worked ("Worked for 1m 12s", after its `icon`), and folds
 * to that line, so a finished turn takes one row. `facts` say what has come of it, wrapping to a second
 * line where they don't fit, `failed` draws the title in red, and a `tally` counts what the group holds
 * by kind, at the line's end. Like a `StepRow` that opens, it's a
 * native `details`, so folded rows stay in the page: the browser's find and an app's own search
 * see them, and setting `open` on the element unfolds it; with `DrawClosedSteps`, a folded group
 * draws its rows once it unfolds. Without a title it's just the frame, for a row on its own like an
 * answered request.
 */
export function StepGroup({
  icon: TitleIcon,
  title,
  failed = false,
  facts = [],
  tally = [],
  open: startOpen = true,
  onOpened,
  children,
}: {
  /** What the title is about, such as `SHARED_CONCEPTS.duration`'s stopwatch before how long. */
  icon?: Icon | undefined;
  title?: ReactNode | undefined;
  /** Whether the title says that it failed. */
  failed?: boolean | undefined;
  facts?: ReadonlyArray<StepFact> | undefined;
  tally?: ReadonlyArray<StepTally> | undefined;
  /** Starts open; setup and finished turns start folded. */
  open?: boolean | undefined;
  /** Called as it opens and folds, for something outside it that shows only while it's folded. */
  onOpened?: ((opened: boolean) => void) | undefined;
  children: ReactNode;
}) {
  const { drawn, onToggle, onOpen } = useClosedStep(startOpen, onOpened);
  if (title === undefined) {
    return <div className={classes.group}>{children}</div>;
  }
  return (
    <details className={classes.group} open={startOpen || undefined} onToggle={onToggle}>
      <summary className={classes.head} onClick={onOpen}>
        <span className={classes.caret}>
          <CaretRightIcon size={12} />
        </span>
        <span className={classes.facts}>
          <span className={classes.title} data-failed={failed || undefined}>
            {TitleIcon === undefined ? null : <TitleIcon size={13} className={classes.titleIcon} />}
            {title}
          </span>
          {facts.map(({ key, icon: FactIcon, color, words }) => (
            <span key={key} className={classes.fact}>
              <FactIcon
                size={13}
                color={color === undefined ? "currentColor" : `var(--mantine-color-${color}-text)`}
                aria-hidden
              />
              {words}
            </span>
          ))}
        </span>
        {tally.length > 0 && (
          <span className={classes.tallies}>
            {tally.map(({ icon: TallyIcon, count, label }) => (
              <Tooltip key={label} label={label}>
                <span className={classes.tally} aria-label={label}>
                  <TallyIcon size={12} />
                  {count}
                </span>
              </Tooltip>
            ))}
          </span>
        )}
      </summary>
      {drawn && children}
    </details>
  );
}
