import { diffAddedShare, diffBarWidth, diffSizeLabel } from "@graffiti/shared/diffBar.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { Tooltip } from "@mantine/core";
import type { CSSProperties } from "react";

import { useTimeClock } from "./TimeProvider.tsx";

import classes from "./DiffSize.module.css";

/**
 * How big a change is: a bar that grows with it, split green and red by lines added and removed,
 * then the two counts, so its size reads at a glance in a list or a pane's header. Hover for the
 * sentence, with the files when given.
 */
export function DiffSize({
  added,
  removed,
  files,
}: {
  added: number;
  removed: number;
  files?: number | undefined;
}) {
  const numbers = numberFormats(useTimeClock().region);
  const style: CSSProperties & Record<"--width" | "--added", string> = {
    "--width": `${diffBarWidth(added + removed)}px`,
    "--added": `${diffAddedShare(added, removed)}%`,
  };
  return (
    <Tooltip label={diffSizeLabel({ added, removed, files }, numbers)}>
      <span className={classes.size}>
        <span className={classes.bar} style={style} />
        <span className={classes.added}>+{numbers.number(added)}</span>
        <span className={classes.removed}>−{numbers.number(removed)}</span>
      </span>
    </Tooltip>
  );
}
