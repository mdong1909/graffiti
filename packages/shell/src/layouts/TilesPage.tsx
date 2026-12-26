import { Container } from "@mantine/core";
import type { ReactNode } from "react";

import { PAGE_WIDTH_SIZE } from "./pageWidth.ts";

/** A page of tiles under a bar of filters, or of one large thing with a column beside it, such as a map. */
export const TilesPage = ({ children }: { children: ReactNode }) => (
  <Container size={PAGE_WIDTH_SIZE.wide} w="100%" pt={16} pb={24}>
    {children}
  </Container>
);
