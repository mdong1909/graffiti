import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Action } from "@graffiti/ui/actions";
import { ActionsButton } from "@graffiti/ui/ActionsButton";
import { Mark } from "@graffiti/ui/Mark";
import { Card, Group, Stack, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactElement, ReactNode } from "react";

/**
 * What a primitive's card says: its title, and the mark beside it. A primitive fills in its own icon
 * and color where they're left out.
 */
export interface ChartCardHeading {
  readonly title: string;
  readonly icon?: Icon | undefined;
  readonly color?: ToolColor | "gray" | undefined;
}

/**
 * How every primitive is named: drawn in a card, whose title also names it to screen readers unless
 * `label` says otherwise, or with no card and a `label` alone.
 */
export type ChartCardOrLabel =
  | { readonly card: ChartCardHeading; readonly label?: string | undefined }
  | { readonly card?: undefined; readonly label: string };

/** A primitive's own mark, for a card that leaves its icon or color out. */
export interface ChartCardMark {
  readonly icon: Icon;
  readonly color: ToolColor | "gray";
}

/**
 * What a primitive draws from its `ChartCardOrLabel`: its card with the mark filled in, or null for
 * none, and the label screen readers name the chart by.
 */
export interface ChartCardResolved {
  readonly card: (ChartCardMark & { readonly title: string }) | null;
  readonly label: string;
}

/** A primitive's card and label, its own mark filling in what the caller's card leaves out. */
export function resolveChartCard(named: ChartCardOrLabel, mark: ChartCardMark): ChartCardResolved {
  const { card } = named;
  if (!card) {
    return { card: null, label: named.label };
  }
  return {
    card: { title: card.title, icon: card.icon ?? mark.icon, color: card.color ?? mark.color },
    label: named.label ?? card.title,
  };
}

/**
 * A chart's card: its mark, title, and controls on one row, then the chart. `actions` is the
 * chart's ⋯ menu, the same items as a right-click on its empty space.
 */
export function ChartCard({
  title,
  icon,
  color,
  end,
  actions,
  children,
}: {
  title: ReactNode;
  icon: Icon;
  color: ToolColor | "gray";
  /** Controls at the end of the title row: a legend's switch, a zoom reset. */
  end?: ReactNode | undefined;
  actions?: (() => ReadonlyArray<Action>) | undefined;
  children: ReactNode;
}): ReactElement {
  return (
    <Card>
      <Stack gap="var(--graffiti-section-heading-gap)">
        {/* The ⋯ stays at the end of the first line; a long title truncates and controls wrap under it. */}
        <Group gap={8} wrap="nowrap" align="flex-start">
          <Group gap={8} wrap="wrap" justify="space-between" style={{ flex: 1, minWidth: 0 }}>
            <Group gap={8} wrap="nowrap" style={{ flex: "1 1 10rem", minWidth: 0, minHeight: 28 }}>
              <Mark color={color} icon={icon} size="xs" />
              <Text fz="sm" fw={600} truncate style={{ minWidth: 0 }}>
                {title}
              </Text>
            </Group>
            {end ? (
              <Group gap={8} wrap="nowrap">
                {end}
              </Group>
            ) : null}
          </Group>
          {actions ? (
            <Group h={28} wrap="nowrap">
              <ActionsButton actions={actions} label="Chart options" size="sm" />
            </Group>
          ) : null}
        </Group>
        {children}
      </Stack>
    </Card>
  );
}

/**
 * A primitive's chart in its card when it has one, with `end` on the title row and `actions` in
 * the ⋯. Without a card, the chart draws bare, with `end` in a row of controls above it and its
 * menu on a right-click alone.
 */
export function ChartCardOrBare({
  card,
  end,
  actions,
  children,
}: {
  card: ChartCardResolved["card"];
  end?: ReactNode | undefined;
  actions?: (() => ReadonlyArray<Action>) | undefined;
  children: ReactNode;
}): ReactElement {
  if (card) {
    return (
      <ChartCard title={card.title} icon={card.icon} color={card.color} end={end} actions={actions}>
        {children}
      </ChartCard>
    );
  }
  return (
    <Stack gap="var(--graffiti-section-heading-gap)">
      {end ? (
        <Group gap={8} wrap="wrap" justify="flex-end">
          {end}
        </Group>
      ) : null}
      {children}
    </Stack>
  );
}
