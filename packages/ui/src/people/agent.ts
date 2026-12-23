import type { AgentLook } from "@graffiti/shared/agentLook.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import type { CSSProperties } from "react";

/**
 * The custom properties an agent's parts draw with: its tint (`--agent-tint`), its logo's shade,
 * as a tool's icon takes it (`--agent-logo`), and its words' shade (`--agent-text`, readable on
 * every base). Gray's light shade nearly vanishes on a dark page, so gray mixes from the text
 * color instead.
 */
export function agentStyle(
  look: AgentLook,
): CSSProperties & Record<"--agent-tint" | "--agent-logo" | "--agent-text", string> {
  const color = look.color ?? "gray";
  return color === "gray"
    ? {
        "--agent-tint": "color-mix(in srgb, var(--mantine-color-text) 9%, transparent)",
        "--agent-logo": "var(--mantine-color-dimmed)",
        "--agent-text": "var(--mantine-color-text)",
      }
    : {
        "--agent-tint": `var(--mantine-color-${color}-light)`,
        "--agent-logo": tintText(color),
        "--agent-text": `var(--mantine-color-${color}-text)`,
      };
}
