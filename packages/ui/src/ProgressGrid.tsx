import { SimpleGrid } from "@mantine/core";
import type { ReactNode } from "react";

/**
 * `ProgressLabel`s side by side in cells of one width, as many to a row as fit, so a set of
 * limits or quotas lines up whatever each cell holds. Mantine's `SimpleGrid` with its column
 * width and gaps fixed.
 */
export function ProgressGrid({ children }: { children: ReactNode }) {
  return (
    <SimpleGrid minColWidth="9rem" spacing="lg" verticalSpacing="sm" miw={0}>
      {children}
    </SimpleGrid>
  );
}
