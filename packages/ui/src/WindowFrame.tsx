import { Box, Group, Stack } from "@mantine/core";
import type { ReactElement, ReactNode } from "react";

// macOS's close, minimize and zoom buttons.
const TRAFFIC_LIGHTS = ["#ff5f57", "#febc2e", "#28c840"];

/** A macOS window's three buttons, drawn small. */
export function TrafficLights(): ReactElement {
  return (
    <Group gap={4} wrap="nowrap" aria-hidden>
      {TRAFFIC_LIGHTS.map((color) => (
        <Box
          key={color}
          w={7}
          h={7}
          bg={color}
          style={{ borderRadius: "50%", cornerShape: "round" }}
        />
      ))}
    </Group>
  );
}

/**
 * A desktop window as macOS draws it, for pictures of a program: its buttons and its title, then
 * what's in it, laid out by the caller. `dark` draws a terminal's dark window in both schemes;
 * otherwise it follows the page, with a rule under its title bar.
 *
 * ```tsx
 * <WindowFrame dark title={<Text ff="monospace" fz={11}>Terminal — ~/vite</Text>}>
 *   <Stack gap={3} px={12} py={10}>
 *     <Text ff="monospace" fz={12}>$ claude</Text>
 *   </Stack>
 * </WindowFrame>
 * ```
 */
export function WindowFrame({
  dark = false,
  title,
  children,
}: {
  dark?: boolean | undefined;
  title: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <Stack
      gap={0}
      bg={dark ? "#15161a" : "var(--mantine-color-body)"}
      c={dark ? "var(--mantine-color-gray-1)" : "var(--mantine-color-text)"}
      style={{
        border: dark ? "1px solid #2a2c33" : "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
        overflow: "hidden",
        boxShadow: "var(--mantine-shadow-sm)",
        minWidth: 0,
      }}
    >
      <Group
        gap={8}
        wrap="nowrap"
        px={10}
        py={6}
        bg={dark ? "#24262d" : "var(--mantine-color-default-hover)"}
        style={dark ? undefined : { borderBottom: "1px solid var(--mantine-color-default-border)" }}
      >
        <TrafficLights />
        <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
          {title}
        </Group>
      </Group>
      {children}
    </Stack>
  );
}
