import type { HTMLAttributes, Ref } from "react";

import { GraffitiMarkArch, GraffitiMarkTree } from "../GraffitiMark.tsx";

import classes from "./TreeLoader.module.css";

/**
 * The spinner: Graffiti's mark with its tree swaying. Registered as Mantine Loader's `tree` type and
 * made the default in the theme, so `<Loader />` and every loading button draw it. Mantine sets
 * `--loader-size` and `--loader-color` on it. Below 24px the mark's detail doesn't read, so a bolder
 * drawing all in `--loader-color` takes its place.
 */
export function TreeLoader({
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { ref?: Ref<HTMLSpanElement> | undefined }) {
  return (
    <span className={`${classes.root} ${className ?? ""}`} {...props}>
      {/* The tree is an SVG of its own, so the browser can sway it without redrawing it. */}
      <svg viewBox="0 0 64 64" fill="none" className={classes.full} aria-hidden="true">
        <GraffitiMarkArch />
      </svg>
      <svg viewBox="0 0 64 64" fill="none" className={classes.full} data-tree aria-hidden="true">
        <GraffitiMarkTree />
      </svg>
      <svg viewBox="0 0 64 64" fill="none" className={classes.small} aria-hidden="true">
        <path
          d="M6 60V30a26 26 0 0 1 52 0V60"
          stroke="currentColor"
          strokeWidth={7}
          strokeLinecap="round"
          opacity={0.4}
        />
      </svg>
      <svg viewBox="0 0 64 64" fill="none" className={classes.small} data-tree aria-hidden="true">
        <path d="M32 40V60" stroke="currentColor" strokeWidth={7} strokeLinecap="round" />
        <circle cx={32} cy={32} r={13} fill="currentColor" />
      </svg>
    </span>
  );
}
