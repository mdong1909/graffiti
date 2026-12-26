import { Box, Container, Group, Stack, Title, VisuallyHidden } from "@mantine/core";
import type { ReactNode } from "react";

import type { ToolCopy } from "../tools.ts";
import { PAGE_WIDTH_SIZE } from "./pageWidth.ts";
import type { PageWidth } from "./pageWidth.ts";

export interface ToolHomePageProps {
  /** The tool this page is the home of; its name is the page's hidden heading. */
  tool: { name: ToolCopy };
  /**
   * Buttons for a page with no toolbar of its own (Add, Upload, a link to a related page), at the
   * right above its first section. A page with a filter or tabs puts them beside those instead,
   * in a `ToolHomeToolbar`.
   */
  actions?: ReactNode | undefined;
  /** What's new from the tool, at the top above its sections, such as the app's notifications. */
  notice?: ReactNode | undefined;
  /**
   * `narrow` for lists and sections; `wide` for grids and tables that show a whole collection.
   * `full` fills the space under the header edge to edge, with no padding, for a page that
   * lays itself out at full height, like a `SplitView`; it takes no `actions` or `notice`.
   */
  width?: PageWidth | "full" | undefined;
  children?: ReactNode | undefined;
}

/**
 * A tool's index page. It opens on its content: the shell's header already shows the tool's
 * name, icon, and stage, with its description as a tip on the name, so the page draws no title
 * or intro of its own (only a hidden heading for screen readers). An empty page says what the
 * tool is in its `ToolHomeEmpty`.
 */
export function ToolHomePage({
  tool,
  actions,
  notice,
  width = "narrow",
  children,
}: ToolHomePageProps) {
  const heading = (
    <VisuallyHidden>
      <Title order={1}>{tool.name()}</Title>
    </VisuallyHidden>
  );
  if (width === "full") {
    return (
      // `data-fills-page` tells the shell's <main> not to keep room for a scrollbar it never shows,
      // since the page scrolls inside itself.
      <Box
        data-fills-page
        style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
      >
        {heading}
        {children}
      </Box>
    );
  }
  return (
    <Container size={PAGE_WIDTH_SIZE[width]} py="xl" w="100%">
      {/* The theme's one section gap; Graffiti's theme sets it, 20px if an app's doesn't. */}
      <Stack gap="var(--graffiti-section-gap, 20px)">
        {heading}
        {actions && (
          <Group justify="flex-end" gap="xs">
            {actions}
          </Group>
        )}
        {notice}
        {children}
      </Stack>
    </Container>
  );
}
