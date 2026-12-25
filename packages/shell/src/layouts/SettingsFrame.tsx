import { Box, VisuallyHidden } from "@mantine/core";
import type { ReactNode } from "react";

import { PAGE_MAX_WIDTH } from "./pageWidth.ts";

type SettingsFrameProps = {
  /** Read out only: the header already names the page. */
  title: string;
  children: ReactNode;
};

/**
 * The column a settings or admin page sits in, wide enough for its list of sections beside them. Put a
 * `SettingsLayout` in it.
 */
export const SettingsFrame = ({ title, children }: SettingsFrameProps) => (
  <Box
    px={{
      base: "md",
      sm: "xl",
    }}
    maw={PAGE_MAX_WIDTH.settings}
    mx="auto"
    w="100%"
  >
    <VisuallyHidden component="h1">{title}</VisuallyHidden>
    {children}
  </Box>
);
