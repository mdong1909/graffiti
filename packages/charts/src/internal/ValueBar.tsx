import "@graffiti/ui/theme/chart-colors.css";
import { Box } from "@mantine/core";
import type { ReactElement } from "react";

/** A thin bar under a value in a list or a table: its share of the largest, never too thin to see. */
export function ValueBar({ share, color }: { share: number; color: string }): ReactElement {
  return (
    <Box
      aria-hidden
      h={3}
      w={`${Math.max(2, share * 100)}%`}
      style={{ background: color, borderRadius: "var(--graffiti-chart-radius)" }}
    />
  );
}
