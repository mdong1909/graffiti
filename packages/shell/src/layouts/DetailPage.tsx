import { PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { Box, Container, Group, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

import { PAGE_MAX_WIDTH } from "./pageWidth.ts";

export interface DetailPageProps {
  /**
   * The page's heading: what it's about. `undefined` while it isn't known draws a bar, inside a
   * `Placeholder`. Leave it out, with `heading={false}`, when the content brings its own, like an
   * article's byline.
   */
  title?: string | undefined;
  /** Beside the title: a `Mark`, an avatar, or a picture. */
  mark?: ReactNode | undefined;
  /**
   * The ID people paste for it (`FLOW-412`, `+checkout`), dimmed under the title; drawn only where
   * it differs from the title. Never a kind word: the mark already says what it is.
   */
  handle?: string | null | undefined;
  /**
   * A dimmed sentence under the title, for what neither `handle` nor a chip says ("Run 14, owned
   * by Ana"). Facts that look different go in `badges` and `involves` instead.
   */
  subtitle?: ReactNode | undefined;
  /** A row under the heading: `Badge`s for its state, and how long it's been in it (`LiveFor`). */
  badges?: ReactNode | undefined;
  /**
   * A row under the badges: the people, teams, services, and places it involves, each linked with
   * its mark (`PersonName size="sm"`, `TeamName mark size="sm"`, or a `PageHeadingChip`).
   */
  involves?: ReactNode | undefined;
  /** A line or a short paragraph under the heading saying what it is. */
  description?: ReactNode | undefined;
  /** Its buttons, in a row under the heading: Open, Edit, then an `ActionsButton`. */
  actions?: ReactNode | undefined;
  /** Draw no heading: the content has its own `h1`. */
  heading?: false | undefined;
  /**
   * `default` for a page that reads as one column; `reading` for text with a column beside it, whose
   * lines stay short enough to read; `wide` for grids and tables with a column beside them.
   */
  width?: "default" | "reading" | "wide" | undefined;
  children?: ReactNode | undefined;
}

// The widest each page gets. `reading` leaves about 720px beside a 280px side column.
const WIDTHS = {
  default: PAGE_MAX_WIDTH.narrow,
  reading: PAGE_MAX_WIDTH.reading,
  wide: PAGE_MAX_WIDTH.wide,
} as const;

/**
 * The page of one thing that has no column of facts beside it (`EntityPage` in an app, for a
 * person or a team): an app, a blog series, an article. Its heading comes first (the mark and
 * title, the ID people paste, its state as badges, what it involves as chips, what it is, and its
 * buttons), then its sections, a section gap apart. The header's tool name already leads back to the tool's home, so it draws no back link.
 */
export function DetailPage({
  title,
  mark,
  handle,
  subtitle,
  badges,
  involves,
  description,
  actions,
  heading,
  width = "default",
  children,
}: DetailPageProps) {
  return (
    <Container size={WIDTHS[width]} py="xl" w="100%">
      <Stack gap="var(--graffiti-section-gap, 20px)">
        {heading !== false && (
          <Stack gap="var(--graffiti-section-heading-gap, 10px)">
            <Group gap="md" wrap="nowrap">
              {/* A mark sits on the first line of a title that wraps, and a short title in the middle of its mark. */}
              {mark && <Box style={{ alignSelf: "flex-start", flex: "none" }}>{mark}</Box>}
              <Box miw={0}>
                <Title order={1} size="h2" style={{ overflowWrap: "anywhere" }}>
                  <PlaceholderText width={220}>{title}</PlaceholderText>
                </Title>
                {handle && handle !== title && (
                  <Text size="sm" c="dimmed">
                    {handle}
                  </Text>
                )}
                {subtitle && (
                  <Text size="sm" c="dimmed">
                    {subtitle}
                  </Text>
                )}
              </Box>
            </Group>
            {badges && <Group gap={8}>{badges}</Group>}
            {involves && <Group gap="8px 16px">{involves}</Group>}
            {description && <Text>{description}</Text>}
            {actions && <Group gap="sm">{actions}</Group>}
          </Stack>
        )}
        {children}
      </Stack>
    </Container>
  );
}
