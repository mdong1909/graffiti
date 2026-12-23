import type { ReactNode } from "react";

import classes from "./fade-in.module.css";

/** Fades its content in when it appears. Give it a `key` to fade again when the content is swapped. */
export const FadeIn = ({ children }: { children: ReactNode }) => (
  <section className={classes.root}>{children}</section>
);
