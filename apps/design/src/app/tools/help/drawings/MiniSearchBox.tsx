import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./drawings.module.css";

/** Graffiti's search box drawn small: the glass, an optional scope, what's typed, and its end. */
export function MiniSearchBox({
  scope,
  text,
  end,
  maxWidth,
}: {
  scope?: ReactNode;
  text: string;
  end?: ReactNode;
  maxWidth?: number;
}) {
  return (
    <div className={classes.searchBox} style={{ maxWidth }}>
      <MagnifyingGlassIcon size={14} />
      {scope}
      <span style={{ flex: 1, minWidth: 0 }}>{text}</span>
      {end}
    </div>
  );
}
