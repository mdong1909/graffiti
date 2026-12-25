import type { ReactNode } from "react";

import classes from "./TilesPage.module.css";

/** A page of tiles under a bar of filters: one 880px column, as gravity's homepage is. */
export const TilesPage = ({ children }: { children: ReactNode }) => (
  <div className={classes.page}>{children}</div>
);
