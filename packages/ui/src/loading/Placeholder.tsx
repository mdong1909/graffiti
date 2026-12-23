import { Skeleton } from "@mantine/core";
import type { MantineRadius } from "@mantine/core";
import { createContext, useContext } from "react";
import type { CSSProperties, ReactNode } from "react";

import classes from "./Loading.module.css";

const PlaceholderContext = createContext(false);
const PagePlaceholderContext = createContext(false);

/**
 * A part of a page drawn before its data is in, by the page's own components. Inside it, a
 * shared data component given `undefined` for its data draws its own placeholder at its real
 * size (`undefined` is "not known yet"; `null` is "known to be empty" and draws nothing): text a
 * bar at its line height, a photo or mark a gray shape of its size, a list `placeholder={n}`
 * rows, a chart its empty grid. Headings and anything known draw for real, so what fate has
 * cached shows as it is.
 *
 * Nothing inside fetches: a `Pending` inside draws its fallback. Every `Pending` fallback is
 * one, so a section's fallback can be the section itself with no data. `page` is for a whole
 * page's (FatePage's `preview` is one): it also disables the buttons and inputs inside, with a
 * `fieldset`, so it only goes around block content. The page it stands in for is drawn beside
 * it for a moment as it comes in, so its sections and headings leave their ids to the page's.
 */
export function Placeholder({ page = false, children }: { page?: boolean; children: ReactNode }) {
  return (
    <PlaceholderContext value={true}>
      {page ? (
        <PagePlaceholderContext value={true}>
          <fieldset disabled aria-busy="true" className={classes.page}>
            {children}
          </fieldset>
        </PagePlaceholderContext>
      ) : (
        children
      )}
    </PlaceholderContext>
  );
}

/** Whether this is drawn inside a `Placeholder`, before its data is in. */
export function usePlaceholder(): boolean {
  return useContext(PlaceholderContext);
}

/**
 * Whether this is drawn inside a whole page's `Placeholder` (FatePage's `preview`), which the
 * loaded page sits beside for a moment as it comes in, so an id here would be on the page twice.
 */
export function usePagePlaceholder(): boolean {
  return useContext(PagePlaceholderContext);
}

type PlaceholderWidth = CSSProperties["width"];

/**
 * Text that's data. Inside a `Placeholder`, while `children` is `undefined`, a bar as tall as
 * the line it stands in for (it takes the surrounding font size and line height), so the row
 * keeps its height; otherwise `children` as they are. Every shared component draws its text's
 * placeholder with this, so they all look alike.
 */
export function PlaceholderText({
  width = "60%",
  children,
}: {
  /** The bar's width, about the text's usual length: 120, "60%", "4ch". */
  width?: PlaceholderWidth | undefined;
  children?: ReactNode | undefined;
}) {
  const placeholder = usePlaceholder();
  if (children !== undefined) {
    return children;
  }
  return placeholder ? <PlaceholderLine width={width} /> : null;
}

/**
 * The bar alone, as tall as the line it's in. A `span`, so it fits anywhere text does: inline
 * after a heading as wide as the bar, or across the line for a width in percent.
 */
function PlaceholderLine({ width = "60%" }: { width?: PlaceholderWidth }) {
  const across = typeof width === "string" && width.endsWith("%");
  return (
    <span
      className={classes.line}
      style={across ? { width: "100%" } : undefined}
      aria-hidden="true"
    >
      <span className={classes.bar} style={{ width }} />
    </span>
  );
}

/**
 * A photo, a mark, or a picture not known yet: a gray shape of its size, with the theme's
 * squircle (`radius`, "md" like an avatar or a `Mark`). Shared components draw theirs with it;
 * use it for a shape of your own, never a hand-drawn box.
 */
export function PlaceholderShape({
  width,
  height = width,
  radius = "md",
}: {
  width: number | string;
  height?: number | string | undefined;
  radius?: MantineRadius | undefined;
}) {
  return (
    <Skeleton
      className={classes.bone}
      w={width}
      h={height}
      radius={radius}
      style={{ flex: "none" }}
      aria-hidden
    />
  );
}
