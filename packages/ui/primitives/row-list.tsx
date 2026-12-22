import { ActionIcon } from "@mantine/core";
import { DotsThreeIcon } from "@phosphor-icons/react";
import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

import { cn } from "../lib/utils";
import { SkeletonAvatar, SkeletonLine } from "./skeletons";

import classes from "./row-list.module.css";

export type RowListProps = ComponentPropsWithoutRef<"ul"> & {
  /** Draws the list as a card of its own; leave it off inside a card that already draws one. */
  bordered?: boolean;
};

/**
 * Gravity's list: `ListRow`s divided by hairlines. Use it for things people scan and open
 * (members, teams, passkeys, webhooks); keep a table for data read across columns (logs, stats).
 */
export const RowList = ({ bordered = false, className, ...props }: RowListProps) => (
  <ul {...props} data-bordered={bordered || undefined} className={cn(classes.list, className)} />
);

export type ListRowProps = {
  /** Makes the whole row a link, drawn with `component` (the app's router link). */
  href?: string;
  component?: ElementType;
  onClick?: () => void;
  /** An avatar or a `Mark`. */
  mark?: ReactNode;
  title: ReactNode;
  summary?: ReactNode;
  /** On the title's line at the row's end: a date or a short value. */
  time?: ReactNode;
  /** Under the time, on the summary's line: why the row is listed, as one badge. */
  status?: ReactNode;
  /** A control before the row, such as a checkbox. */
  start?: ReactNode;
  /** Controls beside the row rather than inside its link: a button, a ⋯ menu. */
  end?: ReactNode;
  /** What opens under the row and belongs to it. */
  detail?: ReactNode;
  dim?: boolean;
  "data-testid"?: string;
};

/**
 * One row of a `RowList`: a mark, a title over a summary, and a time column. The whole row is
 * the link or button; `end` holds controls of its own beside it.
 */
export const ListRow = ({
  href,
  component: Link = "a",
  onClick,
  mark,
  title,
  summary,
  time,
  status,
  start,
  end,
  detail,
  dim = false,
  "data-testid": testId,
}: ListRowProps) => {
  const content = (
    <>
      {mark && <span className={classes.mark}>{mark}</span>}

      <span className={classes.text}>
        <span className={classes.title}>{title}</span>

        {summary && <span className={classes.summary}>{summary}</span>}
      </span>

      {(time || status) && (
        <span className={classes.time}>
          {time && <span className={classes.when}>{time}</span>}

          {status && <span className={classes.status}>{status}</span>}
        </span>
      )}
    </>
  );

  return (
    <li
      data-testid={testId}
      data-start={start ? true : undefined}
      data-end={end ? true : undefined}
      data-dim={dim || undefined}
      className={classes.row}
    >
      {start && <span className={classes.start}>{start}</span>}

      {href ? (
        <Link href={href} className={classes.item}>
          {content}
        </Link>
      ) : onClick ? (
        <button type="button" className={classes.item} onClick={onClick}>
          {content}
        </button>
      ) : (
        <span className={classes.item}>{content}</span>
      )}

      {end && <span className={classes.end}>{end}</span>}

      {detail && <div className={classes.detail}>{detail}</div>}
    </li>
  );
};

type ListRowMenuButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** What the row is, for the button's name: "More for Jane Doe". */
  label: string;
};

/** The ⋯ button at a row's end that opens its menu: put it in a `DropdownMenuTrigger asChild`. */
export const ListRowMenuButton = forwardRef<HTMLButtonElement, ListRowMenuButtonProps>(
  ({ label, color: _color, ...props }, ref) => (
    <ActionIcon ref={ref} variant="subtle" color="gray" aria-label={`More for ${label}`} {...props}>
      <DotsThreeIcon size={18} weight="bold" />
    </ActionIcon>
  ),
);

ListRowMenuButton.displayName = "ListRowMenuButton";

type PlaceholderRowsProps = {
  rows: number;
  /** The mark's size, or `false` for rows without one. */
  mark?: number | false;
  /** Whether the rows have a summary line. */
  summary?: boolean;
  /** Whether the rows end in a time. */
  time?: boolean;
  /** Stand-ins for the controls the rows end in. */
  end?: ReactNode;
};

const TITLE_WIDTHS = ["45%", "35%", "40%", "30%"];

/**
 * The rows a `RowList` draws while its data loads, each built as a `ListRow` so it is exactly as
 * tall as the row it stands in for.
 */
export const PlaceholderRows = ({
  rows,
  mark = 28,
  summary = true,
  time = false,
  end,
}: PlaceholderRowsProps) =>
  Array.from({ length: rows }, (_, index) => (
    <ListRow
      key={index}
      mark={mark === false ? undefined : <SkeletonAvatar size={mark} />}
      title={<PlaceholderLine width={TITLE_WIDTHS[index % TITLE_WIDTHS.length]} />}
      summary={summary ? <PlaceholderLine line="summary" width="25%" /> : undefined}
      time={time ? <PlaceholderLine width={48} /> : undefined}
      end={end}
    />
  ));

// A text line's bone, centred in a box as tall as the line it stands in for.
const PlaceholderLine = ({
  line = "title",
  width,
}: {
  line?: "title" | "summary";
  width: string | number;
}) => (
  <span className={classes.placeholder} data-line={line}>
    <SkeletonLine width={width} />
  </span>
);
