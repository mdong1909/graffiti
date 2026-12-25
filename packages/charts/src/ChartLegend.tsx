import { isPaletteColor, seriesSwatch } from "@graffiti/shared/theme/color.ts";
import { Group, Table, Text, Tooltip } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { CSSProperties, ReactElement, ReactNode } from "react";

import { DIFF_STEPS, HEAT_STEPS, linePaint, paintCss, rowBarPaint } from "./core/paint.ts";
import type { ChartColor, ChartPaint } from "./core/paint.ts";
import { ChartButton } from "./internal/ChartButton.tsx";

import classes from "./ChartLegend.module.css";

/**
 * A swatch drawn the way an item's marks are: a row's bar (`rowBarPaint`, striped when hatched),
 * a point drawn as a dot, its icon on its color, or its icon in a ring, a line (dashed, or ending
 * in an arrow like a message), a tile's outline, or a fill in any paint (striped when hatched).
 */
export type ChartLegendMark =
  | { readonly kind: "bar"; readonly color: ChartColor; readonly hatched?: boolean | undefined }
  | {
      readonly kind: "point";
      readonly color: ChartColor;
      readonly style: "dot" | "icon" | "ring";
      readonly icon?: Icon | undefined;
    }
  | {
      readonly kind: "line";
      readonly paint: ChartPaint;
      readonly dashed?: boolean | undefined;
      /** Ends in an arrowhead, filled on a solid line and open on a dashed one. */
      readonly arrow?: boolean | undefined;
    }
  | { readonly kind: "outline"; readonly paint: ChartPaint; readonly dashed?: boolean | undefined }
  | { readonly kind: "fill"; readonly paint: ChartPaint; readonly hatched?: boolean | undefined };

/** One entry in a chart's legend: a series, or a source a heatmap colors its days by. */
export type ChartLegendItem = {
  id: string;
  label: string;
  /** A figure beside the name, like the series' total over the window. */
  value?: string | undefined;
  /** What the item's marks say beyond its name, dimmed after it, with an icon in a paint: a group's verdict. */
  note?:
    | { readonly text: string; readonly icon?: Icon | undefined; readonly paint?: ChartPaint }
    | undefined;
  /** The item's figures in a table legend, one per column. */
  values?: ReadonlyArray<string> | undefined;
} & (
  | {
      /** A palette color, drawn at its series shade, or any CSS color (an account's own). */
      color: string;
      mark?: undefined;
    }
  | {
      /** How the item's marks draw, for a swatch that matches them. */
      mark: ChartLegendMark;
      color?: undefined;
    }
);

/**
 * A scale drawn as its steps, for a chart colored by amount: heat from none to the most (in plum or
 * `hue`), or diff from better to worse, between what its two ends mean.
 */
export interface ChartLegendRamp {
  readonly scale: "heat" | "diff";
  readonly hue?: ChartColor | undefined;
  /** What the scale measures, before it: "Changed". */
  readonly title?: string | undefined;
  /** What the faint (or better) end means, and the strong (or worse) end. */
  readonly from?: string | undefined;
  readonly to?: string | undefined;
  /** Starts with the empty cell, for a heat scale whose faint end is nothing. */
  readonly empty?: boolean | undefined;
  /**
   * A name for each step from the faint end, for a scale whose steps each mean something (lines
   * changed): each swatch says its name on hover and focus and to screen readers. It sets how many
   * steps are drawn.
   */
  readonly steps?: ReadonlyArray<string> | undefined;
}

/**
 * The series hidden after a click on `id`: it toggles, never hiding the last one shown, or with
 * `only` (Alt-click) it's shown alone, and Alt-clicking the one shown alone shows them all again.
 */
export function toggleLegendItem(
  hidden: ReadonlySet<string>,
  ids: ReadonlyArray<string>,
  id: string,
  only: boolean,
): ReadonlySet<string> {
  if (only) {
    const alone = ids.every((each) => (each === id) !== hidden.has(each));
    return alone ? new Set() : new Set(ids.filter((each) => each !== id));
  }
  const next = new Set(hidden);
  if (next.has(id)) {
    next.delete(id);
  } else if (ids.length - next.size > 1) {
    next.add(id);
  }
  return next;
}

/** The paints a ramp draws, faint (or better) end first. */
export function rampPaints(ramp: ChartLegendRamp): Array<ChartPaint> {
  const count =
    ramp.steps?.length ??
    (ramp.scale === "diff" ? DIFF_STEPS : ramp.empty ? HEAT_STEPS : HEAT_STEPS - 1);
  return Array.from({ length: count }, (_, index): ChartPaint => {
    if (ramp.scale === "diff") {
      return { diff: (index / Math.max(1, count - 1)) * 2 - 1 };
    }
    return {
      heat: ramp.empty ? index / Math.max(1, count - 1) : (index + 1) / count,
      hue: ramp.hue,
    };
  });
}

/**
 * A chart's legend in HTML, under the plot: a swatch in each item's color beside its name (and its
 * `value` and `note`, if it has them), in the order given, wrapping on a phone, after the `ramp`
 * of a chart colored by amount. The swatch is a small rounded square, like a column or a heatmap's
 * day, or with `mark`, drawn as the item's marks are. `align="start"` lines it up with a plot that
 * starts at the left, like a heatmap; charts that fill their width center it. Given `onToggle`,
 * each item is a button that hides its series, and Alt-click shows only that one; given `onLight`
 * too, pointing at an item or focusing it lights its marks in linked charts, and `lit` names the
 * items lit from elsewhere. Given `columns`, it's a table with the items' `values` under them.
 */
export function ChartLegend({
  items,
  ramp,
  align = "center",
  hidden,
  onToggle,
  onLight,
  lit,
  columns,
}: {
  items?: ReadonlyArray<ChartLegendItem> | undefined;
  ramp?: ChartLegendRamp | undefined;
  align?: "center" | "start" | undefined;
  /** The ids of the series hidden, for a legend that toggles them. */
  hidden?: ReadonlySet<string> | undefined;
  onToggle?: ((hidden: ReadonlySet<string>) => void) | undefined;
  /** Called with the item pointed at or focused, and null when it's left. */
  onLight?: ((id: string | null) => void) | undefined;
  /** Whether an item's marks are lit, by a linked chart's hover or selection. */
  lit?: ((id: string) => boolean) | undefined;
  /** The table's column headings, over each item's `values`. */
  columns?: ReadonlyArray<string> | undefined;
}) {
  const shown = items ?? [];
  const ids = shown.map((item) => item.id);
  const name = (item: ChartLegendItem, table: boolean): ReactElement => {
    const off = hidden?.has(item.id) ?? false;
    const entry = (
      // A note wraps under the swatch and name on a phone; the name itself never breaks.
      <Group
        key={item.id}
        gap="0 6px"
        wrap={item.note && !table ? "wrap" : "nowrap"}
        className={table ? classes.name : undefined}
      >
        <Swatch item={item} off={off} />
        <Text
          span
          size="xs"
          c={table ? "var(--mantine-color-text)" : "dimmed"}
          fw={lit?.(item.id) ? 600 : undefined}
          td={off ? "line-through" : undefined}
          truncate={table}
          style={table ? undefined : { whiteSpace: "nowrap" }}
        >
          {item.label}
        </Text>
        {item.value !== undefined && (
          <Text span size="xs" className={classes.value}>
            {item.value}
          </Text>
        )}
        {item.note ? <Note note={item.note} /> : null}
      </Group>
    );
    return onToggle ? (
      <LegendToggle
        key={item.id}
        off={off}
        onClick={(only) => onToggle(toggleLegendItem(hidden ?? new Set(), ids, item.id, only))}
        onLight={onLight ? (on) => onLight(on ? item.id : null) : undefined}
      >
        {entry}
      </LegendToggle>
    ) : (
      entry
    );
  };
  if (columns) {
    return (
      // On a phone the columns don't fit beside the names, so the table scrolls sideways.
      <Table.ScrollContainer minWidth={420} type="native">
        <Table
          className={classes.table}
          data-chart-legend={shown.length}
          withRowBorders={false}
          verticalSpacing={2}
          horizontalSpacing={8}
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th />
              {columns.map((column) => (
                <Table.Th key={column} className={classes.number}>
                  {column}
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {shown.map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td>{name(item, true)}</Table.Td>
                {columns.map((column, index) => (
                  <Table.Td key={column} className={classes.number}>
                    {item.values?.[index] ?? ""}
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    );
  }
  return (
    <Group
      gap="md"
      justify={align === "center" ? "center" : "flex-start"}
      className={classes.legend}
      data-chart-legend={shown.length}
    >
      {ramp ? <Ramp ramp={ramp} /> : null}
      {shown.map((item) => name(item, false))}
    </Group>
  );
}

function LegendToggle({
  off,
  onClick,
  onLight,
  children,
}: {
  off: boolean;
  onClick: (only: boolean) => void;
  onLight: ((on: boolean) => void) | undefined;
  children: ReactNode;
}) {
  return (
    <Tooltip label="Alt-click to show only this" openDelay={700}>
      <ChartButton
        aria-pressed={!off}
        className={classes.toggle}
        onClick={(event) => onClick(event.altKey)}
        onPointerEnter={onLight ? () => onLight(true) : undefined}
        onPointerLeave={onLight ? () => onLight(false) : undefined}
        onFocus={onLight ? () => onLight(true) : undefined}
        onBlur={onLight ? () => onLight(false) : undefined}
        style={{ opacity: off ? 0.45 : 1 }}
      >
        {children}
      </ChartButton>
    </Tooltip>
  );
}

/** What an item's marks say beyond its name: an icon in its paint, and dimmed words. */
function Note({ note }: { note: NonNullable<ChartLegendItem["note"]> }): ReactElement {
  const NoteIcon = note.icon;
  return (
    <>
      {NoteIcon ? (
        <NoteIcon
          size={14}
          aria-hidden
          style={{ flex: "none" }}
          color={paintCss(linePaint(note.paint ?? "axis"))}
        />
      ) : null}
      <Text span size="xs" c="dimmed">
        {note.text}
      </Text>
    </>
  );
}

/** A scale's steps between what its ends mean, each step named on hover and focus when it has a name. */
function Ramp({ ramp }: { ramp: ChartLegendRamp }): ReactElement {
  const paints = rampPaints(ramp);
  return (
    <Group gap="xs" wrap="nowrap">
      {ramp.title ? (
        <Text span size="xs" c="dimmed">
          {ramp.title}
        </Text>
      ) : null}
      {ramp.from ? (
        <Text span size="xs" c="dimmed">
          {ramp.from}
        </Text>
      ) : null}
      <Group gap={2} wrap="nowrap" aria-hidden={ramp.steps ? undefined : true}>
        {paints.map((paint, index) => {
          const step = ramp.steps?.[index];
          const swatch = (
            <span
              key={index}
              className={classes.step}
              style={{ background: paintCss(paint) }}
              tabIndex={step === undefined ? undefined : 0}
              role={step === undefined ? undefined : "img"}
              aria-label={step}
            />
          );
          return step === undefined ? (
            swatch
          ) : (
            <Tooltip key={index} label={step}>
              {swatch}
            </Tooltip>
          );
        })}
      </Group>
      {ramp.to ? (
        <Text span size="xs" c="dimmed">
          {ramp.to}
        </Text>
      ) : null}
    </Group>
  );
}

/** An item's swatch: its color, or drawn as its marks are; idle gray while its series is hidden. */
function Swatch({ item, off }: { item: ChartLegendItem; off: boolean }): ReactElement {
  const { mark } = item;
  if (off || !mark) {
    const color = item.color ?? "";
    return (
      <span
        className={classes.swatch}
        style={{
          background: off
            ? "var(--graffiti-chart-idle)"
            : isPaletteColor(color)
              ? seriesSwatch(color)
              : color,
        }}
      />
    );
  }
  if (mark.kind === "bar" || mark.kind === "fill") {
    const paint =
      mark.kind === "bar"
        ? rowBarPaint(mark.color, mark.hatched)
        : { fill: mark.paint, stroke: "text" as const, hatch: mark.hatched ?? false };
    const stroke = paintCss(paint.stroke);
    // A color, not the `background` shorthand, so the stripes from the class stay under it.
    const style: CSSProperties & { "--chart-legend-stripe": string } = {
      backgroundColor: paintCss(paint.fill),
      boxShadow: mark.kind === "bar" ? `inset 0 0 0 1px ${stroke}` : undefined,
      "--chart-legend-stripe": stroke,
    };
    return (
      <span
        className={paint.hatch ? `${classes.swatch} ${classes.hatched}` : classes.swatch}
        style={style}
      />
    );
  }
  if (mark.kind === "line") {
    const stroke = paintCss(linePaint(mark.paint));
    return (
      <svg aria-hidden width={20} height={8} viewBox="0 0 20 8" className={classes.line}>
        <line
          x1={0}
          y1={4}
          x2={mark.arrow ? 18 : 20}
          y2={4}
          stroke={stroke}
          strokeWidth={mark.arrow ? 1.5 : 2}
          strokeDasharray={mark.dashed ? (mark.arrow ? "3 2" : "4 3") : undefined}
        />
        {mark.arrow ? (
          <path
            d="M14 1 L19 4 L14 7"
            stroke={stroke}
            strokeWidth={1.5}
            fill={mark.dashed ? "none" : stroke}
            strokeLinejoin="round"
          />
        ) : null}
      </svg>
    );
  }
  if (mark.kind === "outline") {
    return (
      <span
        className={classes.outline}
        style={{
          outline: `2px ${mark.dashed ? "dashed" : "solid"} ${paintCss(linePaint(mark.paint))}`,
        }}
      />
    );
  }
  const { color, style, icon: MarkIcon } = mark;
  const look: CSSProperties =
    style === "ring"
      ? {
          background: paintCss({ color, part: "fill" }),
          boxShadow: `inset 0 0 0 1px ${paintCss({ color, part: "edge" })}`,
          color: paintCss({ color, part: "ink" }),
        }
      : {
          background: paintCss({ color, part: style === "dot" ? "solid" : "line" }),
          color: paintCss({ color, part: "fill" }),
        };
  return (
    <span className={style === "dot" ? classes.dot : classes.point} style={look}>
      {style !== "dot" && MarkIcon ? <MarkIcon size={9} weight="bold" /> : null}
    </span>
  );
}
