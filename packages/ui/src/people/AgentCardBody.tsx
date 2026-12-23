import type { AgentLook } from "@graffiti/shared/agentLook.ts";
import { Group, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { AgentFace } from "./AgentFace.tsx";
import { AgentName } from "./AgentName.tsx";

/** One of an agent card's facts: what it is ("Model"), then its value, drawn by the app. */
export interface AgentCardFact {
  readonly label: string;
  readonly value: ReactNode;
}

/**
 * Everything about an agent that its shapes leave out, as its hover card shows it: its face and
 * name over what it's working on (`subtitle`), then its facts, one per line (its model and
 * effort, harness, owner, where it runs, what it's doing). The app draws each fact's value, since
 * this package knows no models or hosts. A `HoverCard` or `ReferenceHoverCard` holds it.
 *
 * ```tsx
 * <AgentCardBody name="Opus 5.5" look={opus} subtitle="Fix the SSR reload" facts={facts} />
 * ```
 */
export function AgentCardBody({
  name,
  look,
  corner,
  subtitle,
  facts,
}: {
  name: string;
  look: AgentLook;
  /** The model under a role, on the face's corner. */
  corner?: AgentLook | undefined;
  subtitle?: ReactNode;
  facts: ReadonlyArray<AgentCardFact>;
}) {
  return (
    <Stack gap={12} w={300} maw="100%">
      <Group gap={12} wrap="nowrap">
        <AgentFace look={look} corner={corner} size={40} />
        <Stack gap={0} miw={0}>
          <AgentName name={name} look={look} />
          {subtitle === undefined ? null : (
            <Text size="xs" c="dimmed" truncate>
              {subtitle}
            </Text>
          )}
        </Stack>
      </Group>
      {facts.length === 0 ? null : (
        <Stack gap={6}>
          {facts.map((fact) => (
            <Group key={fact.label} gap={10} wrap="nowrap" align="flex-start">
              <Text size="xs" c="dimmed" w={64} style={{ flex: "none" }}>
                {fact.label}
              </Text>
              <Group gap={6} wrap="nowrap" miw={0} fz="xs">
                {fact.value}
              </Group>
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
