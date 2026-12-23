import { Group, Stack, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactElement, ReactNode } from "react";

import { Badge } from "./Badge.tsx";
import type { BadgeTone } from "./Badge.tsx";

/** A tag under an approval card's subject, saying what kind of request it is. */
export interface ApprovalTag {
  readonly label: string;
  readonly icon?: Icon | undefined;
  readonly tone?: BadgeTone | undefined;
}

/**
 * What an approval card is about, at its top: its mark, its name large with the version beside
 * it, and tags saying what kind of request it is.
 *
 * ```tsx
 * <ApprovalHeading mark={<Mark icon={NpmIcon} color="red" />} name="puppeteer" version="24.2.0" tags={[{ label: "dev" }]} />
 * ```
 */
export function ApprovalHeading({
  mark,
  name,
  version,
  tags,
}: {
  mark: ReactNode;
  name: string;
  version: string | null;
  tags: ReadonlyArray<ApprovalTag>;
}): ReactElement {
  return (
    <Group gap={12} wrap="nowrap" align="flex-start">
      {mark}
      <Stack gap={4} style={{ minWidth: 0 }}>
        <Group gap={8} align="baseline" wrap="wrap" style={{ rowGap: 0 }}>
          <Text fz={22} fw={700} lh={1.15} style={{ overflowWrap: "anywhere" }}>
            {name}
          </Text>
          {version === null ? null : (
            <Text fz={16} ff="monospace" c="dimmed" style={{ fontVariantLigatures: "none" }}>
              {version}
            </Text>
          )}
        </Group>
        <Group gap={6} style={{ rowGap: 4 }}>
          {tags.map((tag) => (
            <Badge
              key={tag.label}
              size="xs"
              tone={tag.tone ?? "neutral"}
              {...(tag.icon === undefined ? {} : { icon: <tag.icon size={11} /> })}
            >
              {tag.label}
            </Badge>
          ))}
        </Group>
      </Stack>
    </Group>
  );
}
