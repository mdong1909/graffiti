import { useMatches } from "@mantine/core";
import type { ReactElement } from "react";

import type { ChartAxisSpec, ChartCategorySpec } from "../../core/axes.ts";
import { Chart } from "../../core/Chart.tsx";
import type { ChartProps } from "../../core/Chart.tsx";
import type { ChartColor } from "../../core/paint.ts";
import type { ChartInterval } from "../../internal/scale.ts";
import type { DistributionGroup, GroupOrientation } from "../distribution.ts";

export interface GroupChartProps<D extends { readonly id: string }> extends Omit<
  ChartProps<D>,
  "x" | "y" | "height" | "width" | "children"
> {
  /** The groups in the order shown: group i spans i to i + 1 along the group axis. */
  groups: ReadonlyArray<DistributionGroup>;
  /** Each shown group's color, for the dot beside its name; null for none, where color means something else. */
  colors: ReadonlyArray<ChartColor | null>;
  orientation: GroupOrientation;
  /** The value axis' extent in its data space, and how it reads. */
  domain: ChartInterval;
  axis: ChartAxisSpec;
  /** Pixels per group as rows. */
  band?: number | undefined;
  /**
   * The plot's height with its value labels when its groups are columns, whose names go under it
   * as tall as they need; as rows, it's as tall as its groups.
   */
  height?: number | undefined;
  /** Room over the first row, in rows, for shapes that rise above their own (a ridgeline's). */
  headroom?: number | undefined;
  /** Where a row's name sits: in its middle, or on its baseline, for shapes that stand on it. */
  nameAlign?: "center" | "baseline" | undefined;
  /**
   * Which group a mark belongs to, from its id (a mark's id is its datum's), so the group's name
   * lights while the mark is hovered or selected, including a selection given as an id.
   */
  groupOf: (id: string) => string;
}

const VALUE_LABELS = 22;
const VALUE_GUTTER = 52;

/**
 * The frame the box plot, violin, and ridgeline share: groups down the side as rows or along the
 * bottom as columns, a category axis naming each as text people can copy, lit while its marks are
 * hovered or selected here or in a linked chart, and values along the other axis on a linear or
 * log scale that zooms. Everything else passes through to `Chart`.
 */
export function GroupChart<D extends { readonly id: string }>({
  groups,
  colors,
  orientation,
  domain,
  axis,
  band = 36,
  height = 240,
  headroom = 0,
  nameAlign = "center",
  groupOf,
  ...chart
}: GroupChartProps<D>): ReactElement {
  const nameWidth = useMatches({ base: 120, sm: 176 });
  const rows = orientation === "horizontal";
  const names: ChartCategorySpec = {
    type: "category",
    categories: groups.map((group, index) => ({
      id: group.id,
      label: group.label,
      color: colors[index],
    })),
    of: groupOf,
    font: "mono",
    // A long name wraps between its parts, on up to two lines beside a row and three under a column.
    lines: rows ? 2 : 3,
    align: rows ? "start" : "center",
    baseline: nameAlign === "baseline",
  };
  if (rows) {
    return (
      <Chart<D>
        {...chart}
        height={(groups.length + headroom) * band + VALUE_LABELS}
        x={{ domain, spec: axis, zoom: true, labels: VALUE_LABELS, grid: true }}
        y={{
          domain: [-headroom, groups.length],
          direction: "down",
          spec: names,
          labels: nameWidth,
        }}
      />
    );
  }
  return (
    <Chart<D>
      {...chart}
      height={height}
      x={{ domain: [0, groups.length], spec: names }}
      y={{ domain, spec: axis, zoom: true, labels: VALUE_GUTTER, grid: true }}
    />
  );
}
