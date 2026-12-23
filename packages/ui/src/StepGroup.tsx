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

/**
 * A frame around a run of `StepRow`s between messages, with lines between them. With a `title`
 * it gets a head saying how long the turn worked ("Worked for 1m 12s", after its `icon`) and a tally by kind, and
 * folds to that one line, so a finished turn takes one row. Like a `StepRow` that opens, it's a
 * native `details`, so folded rows stay in the page: the browser's find and an app's own search
 * see them, and setting `open` on the element unfolds it; with `DrawClosedSteps`, a folded group
 * draws its rows once it unfolds. Without a title it's just the frame, for a row on its own like an
 * answered request.
 */
export function StepGroup({
  icon: TitleIcon,
  title,
  tally = [],
  open: startOpen = true,
  children,
}: {
  /** What the title is about, such as `SHARED_CONCEPTS.duration`'s stopwatch before how long. */
  icon?: Icon | undefined;
  title?: ReactNode | undefined;
  tally?: ReadonlyArray<StepTally> | undefined;
  /** Starts open; setup and finished turns start folded. */
  open?: boolean | undefined;
  children: ReactNode;
}) {
  const { drawn, onToggle, onOpen } = useClosedStep(startOpen);
  if (title === undefined) {
    return <div className={classes.group}>{children}</div>;
  }
  return (
    <details className={classes.group} open={startOpen || undefined} onToggle={onToggle}>
      <summary className={classes.head} onClick={onOpen}>
        <span className={classes.caret}>
          <CaretRightIcon size={12} />
        </span>
        <span className={classes.title}>
          {TitleIcon === undefined ? null : <TitleIcon size={12} className={classes.titleIcon} />}
          {title}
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
