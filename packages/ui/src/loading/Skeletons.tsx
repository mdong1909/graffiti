import { Group, Paper, SimpleGrid, Skeleton, Stack } from "@mantine/core";
import type { MantineSpacing, StyleProp } from "@mantine/core";

import { ListRow } from "../ListRow.tsx";
import { RowList } from "../RowList.tsx";
import { PlaceholderShape } from "./Placeholder.tsx";

import classes from "./Loading.module.css";

/**
 * The shapes a loading state draws where its content will go. Every placeholder is one of
 * these, so they share a corner, a color and a short delay before showing (a load that's
 * done in a moment never flashes them). Draw what you already know for real (a name, a
 * photo, a heading) and use these only for what you don't.
 */

type Width = StyleProp<React.CSSProperties["width"]>;

/** One line of text still to come. `height` is about the text's x-height: 10 for small text. */
export function SkeletonLine({ width = "100%", height = 10 }: { width?: Width; height?: number }) {
  return <Skeleton className={classes.bone} h={height} w={width} radius="sm" />;
}

/** Someone's photo still to come, the size and corner of the avatar it stands in for. */
export function SkeletonAvatar({ size = 32 }: { size?: number }) {
  return <PlaceholderShape width={size} />;
}

/**
 * A few lines of text, the last shorter, as a paragraph or a list of facts reads. `widths`
 * sets each line's width; by default the lines run full and the last stops at 70%.
 */
export function SkeletonLines({
  lines = 2,
  widths,
  height = 10,
  gap = 8,
}: {
  lines?: number | undefined;
  widths?: ReadonlyArray<Width> | undefined;
  height?: number | undefined;
  gap?: MantineSpacing | number | undefined;
}) {
  const shown =
    widths ?? Array.from({ length: lines }, (_, i) => (i === lines - 1 ? "70%" : "100%"));
  return (
    <Stack gap={gap}>
      {shown.map((width, index) => (
        <SkeletonLine key={index} width={width} height={height} />
      ))}
    </Stack>
  );
}

/**
 * A row of someone or something still to come: a photo or mark (`avatar`, its size), then its
 * name and a caption beside it, as `PersonRow` and team rows draw them. `lines` sets the text
 * lines' widths, the first being the name.
 */
export function SkeletonRow({
  avatar = 36,
  lines = [140, 100],
}: {
  avatar?: number | undefined;
  lines?: ReadonlyArray<Width> | undefined;
}) {
  return (
    <Group gap="sm" wrap="nowrap" align="center" mih={avatar}>
      <SkeletonAvatar size={avatar} />
      <Stack gap={8} flex={1} miw={0}>
        {lines.map((width, index) => (
          <SkeletonLine key={index} width={width} />
        ))}
      </Stack>
    </Group>
  );
}

/**
 * Several `SkeletonRow`s, in the grid their content takes: by default `PersonGrid`'s, one
 * column on phones, two from xs and three from lg. `columns={1}` stacks them as a list.
 */
export function SkeletonRows({
  count,
  columns = { base: 1, xs: 2, lg: 3 },
  avatar = 36,
  lines,
  spacing = "md",
}: {
  count: number;
  columns?: StyleProp<number> | undefined;
  avatar?: number | undefined;
  lines?: ReadonlyArray<Width> | undefined;
  spacing?: MantineSpacing | number | undefined;
}) {
  return (
    <SimpleGrid cols={columns} spacing={spacing} verticalSpacing={spacing}>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonRow key={index} avatar={avatar} lines={lines} />
      ))}
    </SimpleGrid>
  );
}

/** A line placeholder as tall as the line of text it stands in for, so a row keeps its height. */
function TextLine({ width }: { width: Width }) {
  return (
    <span style={{ display: "flex", alignItems: "center", height: "1lh" }}>
      <SkeletonLine width={width} />
    </span>
  );
}

const TITLE_WIDTHS = ["70%", "55%", "62%"];

/**
 * A `RowList` still to come: real `ListRow`s with a mark, a title and a summary line in
 * placeholder, so each is exactly as tall as the row it stands in for. Give it the card's
 * class, as `RowList` takes it. `children` are rows already known, like the list's closing
 * "View all" line, drawn for real after the placeholders.
 */
export function SkeletonListRows({
  count = 3,
  className,
  children,
}: {
  count?: number | undefined;
  className?: string | undefined;
  children?: React.ReactNode | undefined;
}) {
  return (
    <RowList className={className}>
      {Array.from({ length: count }, (_, index) => (
        <ListRow
          key={index}
          mark={<SkeletonAvatar size={28} />}
          title={<TextLine width={TITLE_WIDTHS[index % TITLE_WIDTHS.length]} />}
          summary={<TextLine width="40%" />}
        />
      ))}
      {children}
    </RowList>
  );
}

/**
 * Something still loading that has no parts to draw yet, like a picture or a graph: a gray shape
 * of its size, so it reads as loading and nothing moves when it arrives. Given `SkeletonLines`
 * as `children`, it's a card whose text is coming instead: its border and padding around them.
 */
export function SkeletonBlock({
  height,
  children,
}: {
  height?: number | string | undefined;
  children?: React.ReactNode | undefined;
}) {
  if (!children) {
    return <Skeleton className={classes.bone} h={height} radius="md" />;
  }
  return (
    <Paper withBorder radius="md" p="md" h={height}>
      {children}
    </Paper>
  );
}

/** How many of the y-axis' lines the empty grid draws, the baseline among them. */
const CHART_LINES = 4;

/**
 * A chart still loading, as tall as the one it stands in for: its empty grid, the y-axis' labels
 * as bars beside dashed lines over a baseline, then the x-axis' labels under it, so nothing moves
 * and nothing looks broken when the chart arrives. No made-up columns: an empty grid reads as
 * waiting, where gray bars read as data. `TimeChart` draws it while its code or its data loads.
 */
export function SkeletonChart({ height }: { height: number }) {
  const plot = height - 30;
  return (
    <div className={classes.chart} style={{ height }} aria-hidden>
      <div className={classes.chartGrid} style={{ height: plot }}>
        {Array.from({ length: CHART_LINES }, (_, index) => (
          // A fixed list, so the index is its identity.
          <div key={index} className={classes.chartLine}>
            <SkeletonLine width={20} height={8} />
          </div>
        ))}
      </div>
      <div className={classes.chartAxis}>
        <SkeletonLine width={44} height={8} />
        <SkeletonLine width={44} height={8} />
        <SkeletonLine width={44} height={8} />
      </div>
    </div>
  );
}
