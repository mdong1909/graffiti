import type { AgentLook } from "@graffiti/shared/agentLook.ts";
import { Group } from "@mantine/core";
import type { ReactNode } from "react";

import { AgentFace } from "./AgentFace.tsx";
import { AgentName } from "./AgentName.tsx";

const AGENT_LINE_FACE = 16;

/**
 * An agent on a row's second line, or in a request's or a search result's: its face and name, then
 * whose it is where owners mix (`owner`, an `AgentOwner`). The row puts its state before it and its
 * time at its end. The harness and effort are left to the header and the card.
 *
 * ```tsx
 * <AgentLine name="Opus 5.5" look={opus} owner={<AgentOwner person={evan} />} />
 * ```
 */
export function AgentLine({
  name,
  look,
  owner,
}: {
  name: string;
  look: AgentLook;
  owner?: ReactNode;
}) {
  return (
    <Group gap={8} wrap="nowrap" component="span" miw={0} style={{ display: "inline-flex" }}>
      {/* At least its face, so whose it is never slides over it. */}
      <Group
        gap={5}
        wrap="nowrap"
        component="span"
        miw={AGENT_LINE_FACE}
        style={{ display: "inline-flex" }}
      >
        <AgentFace look={look} size={AGENT_LINE_FACE} />
        <AgentName name={name} look={look} size="xs" truncate />
      </Group>
      {owner}
    </Group>
  );
}
