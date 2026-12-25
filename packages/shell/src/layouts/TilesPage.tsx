import type { ReactNode } from "react";

import classes from "./TilesPage.module.css";

type TilesPageProps = {
  /** For one large thing with a column beside it, such as a map, in place of tiles. */
  isWide?: boolean;
  children: ReactNode;
};

/** A page of tiles under a bar of filters: one 880px column, as gravity's homepage is. */
export const TilesPage = ({ isWide = false, children }: TilesPageProps) => (
  <div className={classes.page} data-wide={isWide || undefined}>
    {children}
  </div>
);
