import type { HTMLAttributes, Ref } from "react";

import { GraffitiMarkArch, GraffitiMarkCrown, GraffitiMarkTree } from "../GraffitiMark.tsx";

import classes from "./TreeLoader.module.css";

/**
 * The spinner: Graffiti's mark with its tree swaying. Registered as Mantine Loader's `tree` type and
 * made the default in the theme, so `<Loader />` and every loading button draw it. Mantine sets
 * `--loader-size` and `--loader-color` on it. Below 24px the arch leaves no room for
 * the tree, so the tree and its ground line are drawn without it, all in `--loader-color`.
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
      <svg viewBox={SMALL_VIEW_BOX} fill="none" className={classes.small} aria-hidden="true">
        <path d="M22 59H42" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
      </svg>
      <svg
        viewBox={SMALL_VIEW_BOX}
        fill="none"
        className={classes.small}
        data-tree
        aria-hidden="true"
      >
        <path d="M32 40V59" stroke="currentColor" strokeWidth={6} />
        <GraffitiMarkCrown fill="currentColor" />
      </svg>
    </span>
  );
}

/** The mark's grid cropped to its tree and the ground, so they fill the loader. */
const SMALL_VIEW_BOX = "8 14 48 48";
