import type { CSSProperties, ReactNode } from "react";

import classes from "./Tiles.module.css";

/**
 * `Tile`s in rows of four, two on phones. Fewer `columns` give long names, like wiki pages', room
 * to be read.
 */
export function Tiles({
  columns = 4,
  phoneColumns = 2,
  children,
}: {
  columns?: number | undefined;
  phoneColumns?: number | undefined;
  children: ReactNode;
}) {
  const style: CSSProperties & Record<`--${string}`, number> = {
    "--tiles-columns": columns,
    "--tiles-phone-columns": phoneColumns,
  };
  return (
    <div className={classes.tiles} style={style}>
      {children}
    </div>
  );
}
