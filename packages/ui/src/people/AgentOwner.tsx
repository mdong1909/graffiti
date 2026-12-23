/// <reference types="fbtee/ReactTypes.d.ts" />

import { firstName } from "@graffiti/shared/firstName.ts";
import { Group, Text } from "@mantine/core";
import type { ReactNode } from "react";

import type { IdentityPerson } from "./identity.tsx";
import { PersonName } from "./PersonName.tsx";

/**
 * Whose an agent is, after its name where that's news: "for", then the person's face and first
 * name, then anything about where it runs (a shared host's or Cloud's mark). Pass `you` on the
 * reader's own agent where owners always show, as in a room ("for you"). Where every agent is the
 * reader's, as in a private thread, leave it out.
 *
 * ```tsx
 * <AgentOwner person={evan} />
 * ```
 */
export function AgentOwner({
  person,
  you = false,
  presence = false,
  after,
}: {
  person: IdentityPerson;
  /** The reader's own agent: "for you", with no face. */
  you?: boolean | undefined;
  /** Whether their face carries their online dot. */
  presence?: boolean | undefined;
  /** After the owner: where it runs, when that isn't their own machine. */
  after?: ReactNode;
}) {
  const name = you ? (
    <Text span size="xs" c="dimmed">
      <fbt desc="Owner after an agent that is the reader's own">you</fbt>
    </Text>
  ) : (
    <PersonName
      person={person}
      presence={presence}
      size="xs"
      fw={400}
      c="dimmed"
      style={{ whiteSpace: "nowrap" }}
    >
      {firstName(person.name)}
    </PersonName>
  );
  return (
    <Group gap={4} wrap="nowrap" component="span" style={{ display: "inline-flex" }}>
      <fbt desc="Owner after an agent, naming the person it works for by their first name">
        <Text span size="xs" c="dimmed">
          for
        </Text>
        <fbt:param name="owner">{name}</fbt:param>
      </fbt>
      {after}
    </Group>
  );
}
