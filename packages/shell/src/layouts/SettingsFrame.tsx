import { Container, VisuallyHidden } from "@mantine/core";
import type { ReactNode } from "react";

import { PAGE_WIDTH_SIZE } from "./pageWidth.ts";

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
  <Container size={PAGE_WIDTH_SIZE.wide} w="100%">
    <VisuallyHidden component="h1">{title}</VisuallyHidden>
    {children}
  </Container>
);
