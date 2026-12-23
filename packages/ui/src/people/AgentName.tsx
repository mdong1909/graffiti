import type { AgentLook } from "@graffiti/shared/agentLook.ts";
import { Text } from "@mantine/core";
import type { TextProps } from "@mantine/core";

/**
 * An agent's name, its role's or its model's ("Security reviewer", "Opus 5.5"), in the color of
 * the face beside it: pass the look its `AgentFace` draws, and the name takes that color's words
 * shade (`-text`, readable on every base). An unknown model, or a gray look, leaves it in the
 * default text color. People's names are never tinted, so a colored name is always an agent's.
 * Shown where a person's name would be, on one line.
 *
 * ```tsx
 * <AgentName name="Opus 5.5" look={opus} />
 * ```
 */
export function AgentName({
  name,
  look,
  size = "sm",
  fw = 650,
  ...text
}: Omit<TextProps, "children" | "c"> & {
  name: string;
  look?: AgentLook | undefined;
}) {
  const color = look?.color === "gray" ? undefined : look?.color;
  return (
    <Text
      span
      size={size}
      fw={fw}
      {...(color === undefined ? {} : { c: `var(--mantine-color-${color}-text)` })}
      style={{ whiteSpace: "nowrap" }}
      {...text}
    >
      {name}
    </Text>
  );
}
