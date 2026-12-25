import { Fragment } from "react";
import type { CSSProperties, ReactElement, ReactNode, SyntheticEvent } from "react";

import { paintCss } from "../paint.ts";
import { categoryNames } from "./category.ts";
import type { ChartCategoryName, ChartCategorySpec } from "./category.ts";
import type { ChartTransform } from "./transform.ts";

import classes from "./ChartCategoryNames.module.css";

export interface ChartCategoryNamesProps {
  /** Rows' names (y) or columns' (x). */
  axis: "x" | "y";
  spec: ChartCategorySpec;
  /** The plot's transform, so names follow its zoom. */
  transform: ChartTransform;
  /** The gutter's size across the axis, in pixels: rows' names' width, or columns' height. */
  size: number;
  /** The ids of the categories to light. */
  lit?: ReadonlySet<string> | undefined;
  style?: CSSProperties | undefined;
}

/** A name with a break allowed before each slash, so a route or a path wraps between its parts. */
function breakable(label: string): ReactNode {
  return label.split(/(?=\/)/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? <wbr /> : null}
      {part}
    </Fragment>
  ));
}

/** Selecting a name's text never clicks, drags, or zooms the chart around it. */
const keep = (event: SyntheticEvent) => event.stopPropagation();

/**
 * The names along a category axis, as text people can copy, each over its band as the plot zooms:
 * rows' in a gutter `size` wide, columns' under the plot as tall as they need, or over it in a row
 * `size` tall, slanted when the spec asks. `Chart` draws them for a category axis; a host drawing
 * its own header (`ChartRows`) draws them there.
 */
export function ChartCategoryNames({
  axis,
  spec,
  transform,
  size,
  lit,
  style,
}: ChartCategoryNamesProps): ReactElement {
  const names = categoryNames(axis, spec, transform);
  const lines = Math.max(1, spec.lines ?? 1);
  const clamp: (CSSProperties & Record<"--chart-category-lines", string>) | undefined =
    lines > 1 ? { "--chart-category-lines": String(lines) } : undefined;
  const slanted = axis === "x" && spec.rotate === true;
  const side = axis === "y" ? "rows" : spec.side === "top" ? "over" : "under";
  const align = spec.align ?? (axis === "y" ? "end" : "center");
  // A dot tells categories apart only when their colors differ.
  const first = spec.categories[0]?.color ?? null;
  const dotted = spec.categories.some((category) => (category.color ?? null) !== first);

  const placed = (name: ChartCategoryName, index: number): CSSProperties => {
    if (axis === "y") {
      return { top: name.start, height: name.length };
    }
    if (slanted) {
      return { left: name.middle, maxWidth: size * 1.3 };
    }
    if (side === "over") {
      return { left: name.start, width: name.length };
    }
    // Under the plot, each name follows the one before it, so the row grows to the tallest.
    const before = names[index - 1];
    const previous = before ? before.start + before.length : 0;
    return { width: name.length, marginInlineStart: name.start - previous };
  };

  return (
    <div
      className={classes[side]}
      style={{
        ...(axis === "y"
          ? { width: size, height: transform.height }
          : side === "over"
            ? { width: transform.width, height: size }
            : { width: transform.width, minHeight: size }),
        ...style,
      }}
      onPointerDown={keep}
      onClick={keep}
      onDoubleClick={keep}
    >
      {names.map((name, index) => {
        const { category } = name;
        return (
          <div
            key={category.id}
            className={classes.name}
            data-active={lit?.has(category.id) || undefined}
            data-font={spec.font ?? "ui"}
            data-align={align}
            data-baseline={spec.baseline || undefined}
            data-slanted={slanted || undefined}
            data-small={name.small || undefined}
            style={placed(name, index)}
          >
            {dotted && category.color ? (
              <span
                className={classes.dot}
                style={{ background: paintCss({ color: category.color }) }}
              />
            ) : null}
            <span
              className={classes.label}
              data-wraps={lines > 1 || undefined}
              title={category.label}
              style={clamp}
            >
              {breakable(category.label)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
