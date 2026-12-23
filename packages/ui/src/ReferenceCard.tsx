import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Box, Divider, Group, Stack, Text } from "@mantine/core";
import { LockSimpleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import type { ReferenceState } from "./InlineReference.tsx";
import { Mark } from "./Mark.tsx";

/**
 * The card every kind of reference shares, in a hover card or on its own: its mark, title, id
 * and state; a line of summary; a few facts; and a note when it can't say more (missing, not
 * connected). It draws what's known at once, so a card built from fate's cache needs no
 * skeleton; pass `loading` for the facts still on their way.
 */
export function ReferenceCard({
  mark,
  markColor = "gray",
  title,
  subtitle,
  summary,
  facts,
  note,
  loading,
  actions,
  state = "ready",
}: {
  /** The kind's or state's icon, drawn at 18px in an `md` mark; a lock when `missing`. */
  mark: ReactNode;
  /** The mark's color. */
  markColor?: ToolColor | "gray" | undefined;
  title: ReactNode;
  /** Under the title: its id and state (`workerd#6123 · Open pull request`), or the service. */
  subtitle?: ReactNode | undefined;
  summary?: ReactNode | undefined;
  facts?: ReadonlyArray<ReactNode> | undefined;
  /** Why it can't say more: missing, not connected, or a service Graffiti can't read. */
  note?: ReactNode | undefined;
  /** Placeholders for what's still loading, like `<SkeletonLines />`. */
  loading?: ReactNode | undefined;
  /** Buttons along the bottom, like Connect or Open. */
  actions?: ReactNode | undefined;
  state?: ReferenceState | undefined;
}) {
  const ready = state === "ready";
  const shownFacts = facts?.filter(Boolean) ?? [];
  return (
    <Stack gap="sm">
      <Group gap="sm" wrap="nowrap" align="flex-start">
        <Mark color={ready ? markColor : "gray"} size="md">
          {state === "missing" ? <LockSimpleIcon size={20} weight="bold" /> : mark}
        </Mark>
        <Box miw={0}>
          <Text fw={600} lh={1.3} lineClamp={2} {...(!ready && { c: "dimmed" })}>
            {title}
          </Text>
          {subtitle && (
            <Text size="xs" c="dimmed" mt={2}>
              {subtitle}
            </Text>
          )}
        </Box>
      </Group>
      {summary && (
        <Text size="sm" c="dimmed" lineClamp={3}>
          {summary}
        </Text>
      )}
      {(shownFacts.length > 0 || loading) && <Divider />}
      {shownFacts.length > 0 && (
        <Group fz="xs" c="dimmed" style={{ columnGap: 12, rowGap: 4 }}>
          {shownFacts.map((fact, index) => (
            <span key={index}>{fact}</span>
          ))}
        </Group>
      )}
      {loading}
      {note && (
        <Text size="xs" c="dimmed">
          {note}
        </Text>
      )}
      {actions && <Group gap="xs">{actions}</Group>}
    </Stack>
  );
}
