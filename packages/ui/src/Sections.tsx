import { Stack } from "@mantine/core";
import type { StackProps } from "@mantine/core";

/**
 * The parts of a page, one above the next, spaced by the theme's one section gap
 * (`--graffiti-section-gap`), so no page picks its own. `ToolHomePage` and `EntityPage` already
 * space their children this way; use it for a page laid out without them.
 */
export function Sections(props: Omit<StackProps, "gap">) {
  return <Stack {...props} gap="var(--graffiti-section-gap)" />;
}
