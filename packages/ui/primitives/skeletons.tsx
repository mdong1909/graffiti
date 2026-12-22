import { Group, Paper, SimpleGrid, Skeleton, Stack } from "@mantine/core";
import type { MantineSpacing, StyleProp } from "@mantine/core";
import type { CSSProperties, ReactNode } from "react";

import classes from "./skeletons.module.css";

// Gravity's loading shapes. They share a corner, a colour and a short delay before showing, so a
// load that's done in a moment never flashes them. Draw what you already know for real (a name, a
// heading) and use these only for what you don't.

type Width = StyleProp<CSSProperties["width"]>;

/** One line of text still to come. `height` is about the text's x-height: 10 for small text. */
export const SkeletonLine = ({
  width = "100%",
  height = 10,
}: {
  width?: Width;
  height?: number;
}) => {
  return <Skeleton className={classes.bone} h={height} w={width} radius="sm" />;
};

/** A photo or mark still to come, the size and corner of what it stands in for. */
export const SkeletonAvatar = ({ size = 32 }: { size?: number }) => {
  return (
    <Skeleton
      className={classes.bone}
      w={size}
      h={size}
      radius="md"
      style={{ flex: "none" }}
      aria-hidden
    />
  );
};

type SkeletonLinesProps = {
  lines?: number;
  widths?: ReadonlyArray<Width>;
  height?: number;
  gap?: MantineSpacing | number;
};

/** A few lines of text, the last shorter, as a paragraph or a list of facts reads. */
export const SkeletonLines = ({ lines = 2, widths, height = 10, gap = 8 }: SkeletonLinesProps) => {
  const shown =
    widths ?? Array.from({ length: lines }, (_, index) => (index === lines - 1 ? "70%" : "100%"));

  return (
    <Stack gap={gap}>
      {shown.map((width, index) => (
        <SkeletonLine key={index} width={width} height={height} />
      ))}
    </Stack>
  );
};

type SkeletonRowProps = {
  avatar?: number;
  lines?: ReadonlyArray<Width>;
};

/** A row of someone or something still to come: a photo or mark, then a name and a caption. */
const SkeletonRow = ({ avatar = 36, lines = [140, 100] }: SkeletonRowProps) => {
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
};

type SkeletonRowsProps = SkeletonRowProps & {
  count: number;
  columns?: StyleProp<number>;
  spacing?: MantineSpacing | number;
};

/** Several `SkeletonRow`s, one column by default; pass `columns` for a grid. */
export const SkeletonRows = ({
  count,
  columns = 1,
  avatar = 36,
  lines,
  spacing = "md",
}: SkeletonRowsProps) => {
  return (
    <SimpleGrid cols={columns} spacing={spacing} verticalSpacing={spacing}>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonRow key={index} avatar={avatar} lines={lines} />
      ))}
    </SimpleGrid>
  );
};

/**
 * Something still loading with no parts to draw yet, like a picture or a document page: a gray
 * shape of its size. Given `SkeletonLines` as `children`, it's a card whose text is coming.
 */
export const SkeletonBlock = ({
  height,
  children,
}: {
  height?: number | string;
  children?: ReactNode;
}) => {
  if (!children) {
    return <Skeleton className={classes.bone} h={height} radius="md" />;
  }

  return (
    <Paper withBorder radius="md" p="md" h={height}>
      {children}
    </Paper>
  );
};
