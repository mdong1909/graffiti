import { Group } from "@mantine/core";
import { ArrowRightIcon, ArrowUpIcon } from "@phosphor-icons/react";
import type { ReactElement, ReactNode } from "react";

/**
 * What a plot's axis measures, in HTML around the chart: the y axis' name over the plot at the
 * left with an arrow up, and the x axis' name under it at the right with an arrow pointing along.
 */
export function ChartAxisTitle({
  axis,
  children,
}: {
  axis: "x" | "y";
  children: ReactNode;
}): ReactElement {
  return axis === "y" ? (
    <Group gap={4} c="dimmed" fz="xs">
      <ArrowUpIcon size={12} aria-hidden />
      {children}
    </Group>
  ) : (
    <Group gap={4} justify="flex-end" c="dimmed" fz="xs">
      {children}
      <ArrowRightIcon size={12} aria-hidden />
    </Group>
  );
}
