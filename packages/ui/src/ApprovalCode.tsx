import { tint, tintText } from "@graffiti/shared/theme/color.ts";
import { Stack, Text } from "@mantine/core";
import type { ReactElement, ReactNode } from "react";

/** One line an approval card quotes: an added (`+`) or removed (`-`) line, or a command (`$`). */
export interface ApprovalCodeLine {
  readonly sign?: "+" | "-" | "$" | undefined;
  readonly text: ReactNode;
}

const SIGN_COLOR = {
  "+": tintText("positive"),
  "-": tintText("red"),
  $: "var(--mantine-color-dimmed)",
} as const;

/**
 * The lines an approval card quotes, such as a manifest change or the command it would run,
 * without a box around them: added lines in green, removed in red, a command after `$`.
 *
 * ```tsx
 * <ApprovalCode caption="package.json" lines={[{ sign: "+", text: '"puppeteer": "^24.2.0"' }]} />
 * ```
 */
export function ApprovalCode({
  caption,
  lines,
}: {
  caption?: string | undefined;
  lines: ReadonlyArray<ApprovalCodeLine>;
}): ReactElement {
  return (
    <Stack gap={2}>
      {caption === undefined ? null : (
        <Text size="xs" c="dimmed">
          {caption}
        </Text>
      )}
      {lines.map((line, index) => (
        <Text
          // Lines can repeat, and never move.
          key={index}
          size="xs"
          ff="monospace"
          px={8}
          py={3}
          style={{
            fontVariantLigatures: "none",
            whiteSpace: "pre-wrap",
            borderRadius: "var(--mantine-radius-sm)",
            overflowWrap: "anywhere",
            background:
              line.sign === "+"
                ? tint("positive", 10)
                : line.sign === "-"
                  ? tint("red", 10)
                  : "var(--mantine-color-default-hover)",
          }}
        >
          {line.sign === undefined ? null : (
            <Text span size="xs" ff="monospace" c={SIGN_COLOR[line.sign]} mr={8}>
              {line.sign}
            </Text>
          )}
          {line.text}
        </Text>
      ))}
    </Stack>
  );
}
