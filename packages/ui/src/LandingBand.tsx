import { Box, Stack, Text, Title } from "@mantine/core";
import type { CSSProperties } from "@mantine/core";
import type { ReactElement, ReactNode } from "react";

// A light band's neutral floor, under its dots or grid.
const FLOOR = "light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-8))";
const GRID_LINE = "color-mix(in srgb, var(--mantine-color-default-border) 55%, transparent)";

/**
 * A landing page band's surface. Neighboring bands alternate between the quiet ones, so color
 * comes from what's drawn on them rather than full-width washes: the canvas, a dot field, or a
 * faint grid on a neutral floor. `night` is a step darker than the page in both schemes, for the
 * hero and other bands that are dark in light mode too (pair it with `NIGHT_TOKENS`).
 */
export const LANDING_SURFACES = {
  plain: "var(--graffiti-color-canvas)",
  dots: `radial-gradient(circle at 1px 1px, var(--mantine-color-default-border) 1px, transparent 0) 0 0 / 18px 18px, ${FLOOR}`,
  grid: `linear-gradient(${GRID_LINE} 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, ${GRID_LINE} 1px, transparent 1px) 0 0 / 32px 32px, ${FLOOR}`,
  night: "light-dark(var(--mantine-color-dark-8), var(--mantine-color-dark-9))",
} as const;

export type LandingSurface = keyof typeof LANDING_SURFACES;

/**
 * Mantine's dark-scheme tokens, for what's drawn straight on a surface that's dark in both schemes
 * (a `night` band). Mantine sets these only on the root, so in light mode an avatar's ring, a
 * border or dimmed text there would otherwise take the light page's colors.
 */
export const NIGHT_TOKENS: CSSProperties = {
  "--mantine-color-body": "var(--mantine-color-dark-7)",
  "--mantine-color-text": "var(--mantine-color-dark-0)",
  "--mantine-color-bright": "var(--mantine-color-white)",
  "--mantine-color-dimmed": "var(--mantine-color-dark-2)",
  "--mantine-color-default": "var(--mantine-color-dark-6)",
  "--mantine-color-default-border": "var(--mantine-color-dark-4)",
  "--graffiti-color-control-border": "var(--mantine-color-dark-4)",
  "--mantine-color-default-color": "var(--mantine-color-white)",
  "--mantine-color-default-hover": "var(--mantine-color-dark-5)",
  "--mantine-color-placeholder": "var(--mantine-color-dark-3)",
  // The focus ring's color, ink in light mode, which can't be seen on night.
  "--mantine-primary-color-filled": "var(--mantine-color-gray-0)",
  "--mantine-primary-color-contrast": "var(--mantine-color-dark-8)",
  colorScheme: "dark",
};

/**
 * The hairline that opens each band, so neighbors with close shades still read as separate. For a
 * band drawn without `LandingBand`, like a full-bleed scene.
 */
export const LANDING_BAND_EDGE = "1px solid var(--mantine-color-default-border)";

/**
 * One section of a landing page: its surface, a heading that fits on one line on a desktop and
 * wraps evenly on a phone, an optional sentence under it, then its picture, all within one width.
 *
 * ```tsx
 * <LandingBand surface="dots" title="Work on it together." line="Teammates read the same thread live.">
 *   <TeamScene />
 * </LandingBand>
 * ```
 */
export function LandingBand({
  surface,
  title,
  line,
  children,
}: {
  surface: LandingSurface;
  title: string;
  line?: string | undefined;
  children: ReactNode;
}): ReactElement {
  const night = surface === "night";
  return (
    <Box
      component="section"
      bg={LANDING_SURFACES[surface]}
      c={night ? "var(--mantine-color-gray-0)" : "var(--mantine-color-text)"}
      px={{ base: 16, sm: 40 }}
      py={{ base: 40, sm: 64 }}
      style={{ borderTop: LANDING_BAND_EDGE }}
    >
      <Stack gap="xl" maw={1080} mx="auto">
        <Stack gap="var(--graffiti-section-heading-gap)">
          <Title order={2}>{title}</Title>
          {line === undefined ? null : (
            <Text c={night ? "var(--mantine-color-dark-1)" : "dimmed"} maw={820}>
              {line}
            </Text>
          )}
        </Stack>
        {children}
      </Stack>
    </Box>
  );
}
