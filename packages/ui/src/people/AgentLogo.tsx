import type { AgentLook } from "@graffiti/shared/agentLook.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import { Text } from "@mantine/core";
import { RobotIcon } from "@phosphor-icons/react";

/**
 * An agent's logo alone, in its look's color as a tool's icon takes it: its icon, its letter, or a
 * robot for an unknown model. For a model named where it isn't an agent (a picker, a route, a
 * card's facts), and inside an `AgentFace`'s corner. An agent itself is an `AgentFace`.
 *
 * ```tsx
 * <AgentLogo look={opus} size={12} /> Opus 5.5
 * ```
 */
export function AgentLogo({
  look,
  size,
  color,
}: {
  look: AgentLook;
  size: number;
  /** In place of its look's color, where a parent sets it (`currentColor`). */
  color?: string | undefined;
}) {
  const ink = color ?? tintText(look.color ?? "gray");
  const Glyph = look.icon ?? (look.letter === undefined ? RobotIcon : undefined);
  const hidden = { "aria-hidden": true as const };
  return Glyph === undefined ? (
    <Text
      span
      fz={Math.round(size * 0.9)}
      fw={800}
      c={ink}
      lh={1}
      {...(look.label === undefined ? hidden : { role: "img", "aria-label": look.label })}
    >
      {look.letter}
    </Text>
  ) : (
    // Icons read their `alt` out as their title.
    <Glyph
      size={size}
      weight="bold"
      color={ink}
      style={{ flex: "none" }}
      {...(look.label === undefined ? hidden : { alt: look.label })}
    />
  );
}
