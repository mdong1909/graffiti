import { diffAddedShare, diffBarWidth, diffSizeLabel } from "@graffiti/shared/diffBar.ts";
import { Tooltip } from "@mantine/core";
import type { CSSProperties } from "react";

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
  const style: CSSProperties & Record<"--width" | "--added", string> = {
    "--width": `${diffBarWidth(added + removed)}px`,
    "--added": `${diffAddedShare(added, removed)}%`,
  };
  return (
    <Tooltip label={diffSizeLabel(added, removed, files)}>
      <span className={classes.size}>
        <span className={classes.bar} style={style} />
        <span className={classes.added}>+{added}</span>
        <span className={classes.removed}>−{removed}</span>
      </span>
    </Tooltip>
  );
}
