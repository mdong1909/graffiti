import type { Action } from "@graffiti/ui/actions";
import { ActionIcon, Anchor, Group, Tooltip } from "@mantine/core";
import { ArrowSquareOutIcon, SelectionIcon, XIcon } from "@phosphor-icons/react";
import type { ReactElement, ReactNode } from "react";

import { paintCss } from "../paint.ts";
import type { ChartBox } from "../scene.ts";
import { squircle } from "./draw.ts";
import type { ChartTheme } from "./theme.ts";
import type { ChartTransform } from "./transform.ts";

/** Where a dragged region's marks open together: "Show these requests". */
export interface ChartRegionLink {
  readonly label: string;
  readonly href: string;
}

/** Draws the region someone dragged over a plot, for `Chart`'s `overlay`. */
export function drawChartRegion(
  ctx: CanvasRenderingContext2D,
  t: ChartTransform,
  theme: ChartTheme,
  region: ChartBox,
): void {
  const [x0, x1] = [t.x(region.x), t.x(region.x + region.w)];
  const [y0, y1] = [t.y(region.y), t.y(region.y + region.h)];
  ctx.beginPath();
  squircle(ctx, Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0), 3);
  ctx.fillStyle = theme.paint("selection");
  ctx.fill();
  ctx.strokeStyle = theme.paint("focus");
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** A region's items in its chart's menu: open its marks, the chart's `own`, and clear it. */
export function chartRegionActions(
  link: ChartRegionLink | null,
  own: ReadonlyArray<Action>,
  onClear: () => void,
): Array<Action> {
  return [
    ...(link
      ? [
          {
            group: "primary" as const,
            label: link.label,
            icon: ArrowSquareOutIcon,
            href: link.href,
          },
        ]
      : []),
    ...own,
    { group: "other", label: "Clear selection", icon: XIcon, onSelect: onClear },
  ];
}

/** The line under a plot about its dragged region: what's in it, its link, and a button to clear it. */
export function ChartRegionLine({
  link,
  onClear,
  children,
}: {
  link: ChartRegionLink | null;
  onClear: () => void;
  children: ReactNode;
}): ReactElement {
  return (
    <Group gap={12} wrap="wrap">
      <SelectionIcon size={14} color={paintCss("focus")} />
      {children}
      {link ? (
        <Anchor href={link.href} fz="sm">
          <Group gap={4} wrap="nowrap">
            <ArrowSquareOutIcon size={14} />
            {link.label}
          </Group>
        </Anchor>
      ) : null}
      <Tooltip label="Clear selection">
        <ActionIcon
          size="sm"
          variant="subtle"
          color="gray"
          aria-label="Clear selection"
          onClick={onClear}
        >
          <XIcon size={14} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}
