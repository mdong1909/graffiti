import type { AccessHolder } from "@graffiti/shared/access.ts";

import classes from "./HolderMark.module.css";

/** A holder's face or mark, or its icon in a round mark for a group with no face. */
export function HolderMark({ holder }: { holder: AccessHolder }) {
  if (holder.mark) {
    return holder.mark;
  }
  const HolderIcon = holder.icon;
  return <span className={classes.round}>{HolderIcon && <HolderIcon size={18} />}</span>;
}
