import type { BrandColor, ToolColor } from "@graffiti/shared/theme/color.ts";
import { Box, Group, Stack, Text } from "@mantine/core";
import { PhosphorLogoIcon } from "@phosphor-icons/react";
import type { Icon, IconWeight } from "@phosphor-icons/react";
import type { ReactElement } from "react";

import { Badge } from "./Badge.tsx";
import { Mark } from "./Mark.tsx";

const GLYPH_WEIGHTS: ReadonlyArray<IconWeight> = [
  "thin",
  "light",
  "regular",
  "bold",
  "fill",
  "duotone",
];

const GLYPH_SIZES = [32, 24, 20, 16] as const;

const CELL = { width: 36, display: "flex", justifyContent: "center" } as const;

export interface GlyphComparisonProps {
  /** What the glyph stands for, as its concept is named. */
  label: string;
  /** The glyph, and the color its mark takes. */
  look: { icon: Icon; color: ToolColor | BrandColor | "gray" };
  /** Phosphor's nearest icon, the one the glyph is drawn instead of. */
  nearest: Icon;
  /** Why Phosphor's icon doesn't read right, in one line. */
  reason: string;
}

/**
 * A glyph of our own in every weight at each size it's drawn at, each size over Phosphor's nearest
 * icon, so its weight and size can be checked against Phosphor's. It draws no card: lay it out in
 * a page's own.
 */
export function GlyphComparison({
  label,
  look,
  nearest: Nearest,
  reason,
}: GlyphComparisonProps): ReactElement {
  const Glyph = look.icon;
  return (
    <Stack gap={12}>
      <Group gap={10} wrap="nowrap">
        <Mark color={look.color} icon={Glyph} size="md" />
        <Stack gap={2}>
          <Group gap={8}>
            <Text fz="sm" fw={600}>
              {label}
            </Text>
            <Badge size="xs" tone="info">
              Own glyph
            </Badge>
          </Group>
          <Text fz="xs" c="dimmed">
            {reason}
          </Text>
        </Stack>
      </Group>
      <Box style={{ overflowX: "auto" }}>
        <Stack gap={8} w="fit-content">
          <Group gap={4} wrap="nowrap" pl={44}>
            {GLYPH_WEIGHTS.map((weight) => (
              <Text key={weight} fz={10} c="dimmed" ta="center" style={CELL}>
                {weight}
              </Text>
            ))}
          </Group>
          {GLYPH_SIZES.map((size) => (
            <Stack key={size} gap={4}>
              <Group gap={4} wrap="nowrap" align="center">
                <Text fz="xs" c="dimmed" ff="monospace" w={40}>
                  {size}
                </Text>
                {GLYPH_WEIGHTS.map((weight) => (
                  <Box key={weight} style={CELL}>
                    <Glyph size={size} weight={weight} />
                  </Box>
                ))}
              </Group>
              <Group gap={4} wrap="nowrap" align="center" c="dimmed">
                <Box w={40}>
                  <PhosphorLogoIcon size={14} aria-label="Phosphor" />
                </Box>
                {GLYPH_WEIGHTS.map((weight) => (
                  <Box key={weight} style={CELL}>
                    <Nearest size={size} weight={weight} />
                  </Box>
                ))}
              </Group>
            </Stack>
          ))}
        </Stack>
      </Box>
    </Stack>
  );
}
