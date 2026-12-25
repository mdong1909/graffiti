import { Children } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { ListRow } from "./ListRow.tsx";
import { PlaceholderShape, PlaceholderText, usePlaceholder } from "./loading/Placeholder.tsx";

import classes from "./ListRow.module.css";

/**
 * The rows a `RowList` draws inside a `Placeholder` while it has none: how many it usually
 * shows, and what its rows hold, so the list is about as tall as the one it stands in for.
 */
export type RowListPlaceholder = {
  rows: number;
  /** The mark's size, or `false` for rows without one. 28 by default, a `Mark`'s `sm`. */
  mark?: number | false | undefined;
  /** Whether its rows have a summary line. They do by default. */
  summary?: boolean | undefined;
  /** Whether many of its titles take two lines, as sentences in a narrow list do: every other one is drawn so. */
  wraps?: boolean | undefined;
  /** Whether its rows end in a time. */
  time?: boolean | undefined;
  /** Stand-ins for the controls its rows end in. */
  end?: ReactNode | undefined;
  /** A row of its own to draw in place of a `ListRow`, for a list whose rows aren't. */
  row?: ReactNode | undefined;
  /** Rows drawn after the placeholders, known before the list loads, like a View all row. */
  after?: ReactNode | undefined;
};

const TITLE_WIDTHS = ["70%", "55%", "62%", "48%"];

/**
 * The list `ListRow`s and `DayDivider`s go in; its rows are divided by hairlines. `bordered`
 * draws it as a card of its own, the border, corners, and background a page's list sits in;
 * leave it off inside a `Paper` or a pane that already draws one. In a dropdown (a `Menu` or
 * `Popover`), `variant="menu"` drops the hairlines and lines its rows up with the menu's own
 * items: their padding, corners, and hover. `level` drops the padding around its rows, so they start
 * level with the heading over them, for a list with no edge of its own inside something that's padded
 * already, like a dialog.
 *
 * `placeholder` is how many rows it usually shows (or a `RowListPlaceholder` saying what they
 * hold): inside a `Placeholder`, with no rows yet, it draws that many placeholder rows, so the
 * list holds about its height. Nothing knows which titles will wrap, so a row can differ by a line. Pass it always; a loaded list ignores it.
 */
export function RowList({
  className,
  variant = "card",
  bordered = false,
  divided = true,
  level = false,
  placeholder,
  children,
  ...props
}: ComponentPropsWithRef<"ul"> & {
  variant?: "card" | "menu" | undefined;
  bordered?: boolean | undefined;
  /** `false` for plain lines, such as `EventLine`s: no hairlines, and no room around them but a card's. */
  divided?: boolean | undefined;
  level?: boolean | undefined;
  placeholder?: number | RowListPlaceholder | undefined;
}) {
  const placeholding =
    usePlaceholder() && placeholder !== undefined && Children.toArray(children).length === 0;
  return (
    <ul
      {...props}
      data-variant={variant === "menu" ? "menu" : undefined}
      data-bordered={bordered ? "" : undefined}
      data-undivided={divided ? undefined : ""}
      data-level={level ? "" : undefined}
      className={className ? `${classes.list} ${className}` : classes.list}
    >
      {placeholding
        ? placeholderRows(typeof placeholder === "number" ? { rows: placeholder } : placeholder)
        : children}
    </ul>
  );
}

function placeholderRows({ rows, after, ...look }: RowListPlaceholder) {
  return (
    <>
      {Array.from({ length: rows }, (_, index) => (
        // A fixed list of stand-ins, so the index is its identity.
        <PlaceholderRow key={index} index={index} {...look} />
      ))}
      {after}
    </>
  );
}

/** One row of a list before its data is in. */
export function PlaceholderRow({
  index,
  mark = 28,
  summary = true,
  wraps = false,
  time = false,
  end,
  row,
}: Omit<RowListPlaceholder, "rows" | "after"> & { index: number }) {
  return (
    row ?? (
      <ListRow
        mark={mark === false ? undefined : <PlaceholderShape width={mark} />}
        title={
          <>
            <PlaceholderText
              width={wraps && index % 2 === 0 ? "94%" : TITLE_WIDTHS[index % TITLE_WIDTHS.length]}
            />
            {wraps && index % 2 === 0 && (
              <>
                <br />
                <PlaceholderText width={TITLE_WIDTHS[index % TITLE_WIDTHS.length]} />
              </>
            )}
          </>
        }
        summary={summary ? <PlaceholderText width="40%" /> : undefined}
        time={time ? <PlaceholderText width={22} /> : undefined}
        end={end}
      />
    )
  );
}
