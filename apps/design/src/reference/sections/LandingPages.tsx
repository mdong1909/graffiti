import { useScenePlay } from "@graffiti/client/useScenePlay.ts";
import { Badge } from "@graffiti/ui/Badge";
import { Depiction } from "@graffiti/ui/Depiction";
import { LANDING_SURFACES, LandingBand, NIGHT_TOKENS } from "@graffiti/ui/LandingBand";
import type { LandingSurface } from "@graffiti/ui/LandingBand";
import { PlatformMark } from "@graffiti/ui/PlatformMark";
import type { Platform } from "@graffiti/ui/PlatformMark";
import { WindowFrame } from "@graffiti/ui/WindowFrame";
import { Box, Button, Group, Paper, SimpleGrid, Stack, Text } from "@mantine/core";
import { CheckCircleIcon, CircleNotchIcon } from "@phosphor-icons/react";
import type { CSSProperties } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const SURFACES: ReadonlyArray<LandingSurface> = ["plain", "dots", "grid", "night"];
const PLATFORM_LIST: ReadonlyArray<Platform> = ["macos", "windows", "linux"];

// The scene's three steps, one every 900ms.
const SCENE_MS = 2700;
const sceneStep = (ms: number): number => Math.min(2, Math.floor(ms / 900));

function Scene() {
  const [ref, step] = useScenePlay(SCENE_MS, sceneStep);
  return (
    <Paper ref={ref} withBorder radius="md" p="md">
      <Stack gap="xs">
        {["Clone vite", "Install with pnpm", "Run the tests"].map((label, index) => (
          <Group key={label} gap={8} wrap="nowrap">
            {index < step ? (
              <CheckCircleIcon size={16} weight="fill" color="var(--mantine-color-teal-6)" />
            ) : (
              <CircleNotchIcon size={16} color="var(--mantine-color-dimmed)" />
            )}
            <Text size="sm" c={index <= step ? "var(--mantine-color-text)" : "dimmed"}>
              {label}
            </Text>
          </Group>
        ))}
      </Stack>
    </Paper>
  );
}

const SURFACE_SWATCH: CSSProperties = {
  borderRadius: "var(--mantine-radius-md)",
  border: "1px solid var(--mantine-color-default-border)",
};

export function LandingPages() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Landing pages"
        description="A public page that shows the product as pictures: bands with their own surfaces, real components drawn inert, scenes that play once, and the frames and marks around them."
      />

      <Entry
        name="LandingBand"
        from="@graffiti/ui/LandingBand"
        wide
        purpose="One section of a landing page: its surface, a heading on one line at desktop width, an optional sentence, then its picture, all within one width. Neighbors alternate surfaces so color comes from the pictures. A night band is dark in both schemes: set NIGHT_TOKENS on what’s drawn straight on it."
        props={[
          ["surface", "plain, dots, grid, or night (LANDING_SURFACES)"],
          ["line", "one sentence under the heading"],
        ]}
      >
        <Variant label="A dots band">
          <LandingBand
            surface="dots"
            title="Work on it together."
            line="Teammates read the same thread live."
          >
            <Paper withBorder radius="md" p="md">
              <Text size="sm">The band’s picture.</Text>
            </Paper>
          </LandingBand>
        </Variant>
        <Variant label="Each surface">
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
            {SURFACES.map((surface) => (
              <Box
                key={surface}
                h={72}
                p="xs"
                bg={LANDING_SURFACES[surface]}
                style={
                  surface === "night" ? { ...SURFACE_SWATCH, ...NIGHT_TOKENS } : SURFACE_SWATCH
                }
              >
                <Text size="xs" fw={600} c="var(--mantine-color-text)">
                  {surface}
                </Text>
              </Box>
            ))}
          </SimpleGrid>
        </Variant>
      </Entry>

      <Entry
        name="Depiction"
        from="@graffiti/ui/Depiction"
        purpose="Real components drawn as a picture: no cursor, hover, selection or typing, keyboard focus skips them, and screen readers read its label. Keep the page’s own links and buttons outside it."
        insteadOf="a screenshot of the app, or copies of its components that do nothing"
      >
        <Variant label="A button and a badge, inert">
          <Depiction label="A request with its answer button">
            <Group gap="xs">
              <Badge tone="warning">Waiting on you</Badge>
              <Button size="xs">Answer</Button>
            </Group>
          </Depiction>
        </Variant>
      </Entry>

      <Entry
        name="useScenePlay"
        from="@graffiti/client/useScenePlay.ts"
        purpose="The clock for a scripted scene that plays once and holds on its end. It renders finished on the server, in print and with reduced motion, and plays only when it’s on screen as the page loads or comes into view from below."
      >
        <Variant label="Three steps, played once as it comes into view">
          <Scene />
        </Variant>
      </Entry>

      <Entry
        name="WindowFrame"
        from="@graffiti/ui/WindowFrame"
        imports={'import { TrafficLights, WindowFrame } from "@graffiti/ui/WindowFrame";'}
        purpose="A desktop window as macOS draws it, for pictures of a program: its buttons, its title, then what’s in it. dark draws a terminal in both schemes."
      >
        <Variant label="A terminal, then an app">
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            <WindowFrame
              dark
              title={
                <Text fz={11} ff="monospace" c="var(--mantine-color-gray-5)" truncate>
                  Terminal — ~/repos/vite
                </Text>
              }
            >
              <Text ff="monospace" fz={12} px={12} py={10}>
                $ claude
              </Text>
            </WindowFrame>
            <WindowFrame
              title={
                <Text fz={12} fw={650}>
                  Codex
                </Text>
              }
            >
              <Text size="sm" px={12} py={10}>
                Find the slowest lint rule
              </Text>
            </WindowFrame>
          </SimpleGrid>
        </Variant>
      </Entry>

      <Entry
        name="PlatformMark"
        from="@graffiti/ui/PlatformMark"
        purpose="An operating system’s mark, so everywhere that says where something runs draws macOS, Windows and Linux alike: Apple’s and Windows’ marks solid, Linux’s drawn. named adds its name."
      >
        <Variant label="Marks, then named">
          <Stack gap="xs">
            <Group gap="sm">
              {PLATFORM_LIST.map((platform) => (
                <PlatformMark key={platform} platform={platform} size={20} />
              ))}
            </Group>
            <Group gap="md">
              {PLATFORM_LIST.map((platform) => (
                <Text key={platform} size="sm">
                  <PlatformMark platform={platform} size={14} named />
                </Text>
              ))}
            </Group>
          </Stack>
        </Variant>
      </Entry>
    </Stack>
  );
}
