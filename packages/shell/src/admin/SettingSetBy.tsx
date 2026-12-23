import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { Group, Text } from "@mantine/core";
import { CodeIcon, LockSimpleIcon, UserIcon } from "@phosphor-icons/react";
import type { ReactElement, ReactNode } from "react";

import type { SettingSetter } from "./types.ts";

/**
 * Who set a level and when, as the viewer may read it: the person, drawn the app's way, then
 * when; "Set by an admin" or "Set by an owner" where their name is kept from this viewer; or the
 * app's default for a value from code.
 */
export function SettingSetBy({
  setBy,
  setAt,
  appName,
  person,
}: {
  setBy: SettingSetter;
  setAt: number | null;
  appName: string;
  /** The app's drawing of a person, with their face. Defaults to the email address. */
  person?: ((email: string) => ReactNode) | undefined;
}): ReactElement {
  if (setBy.kind === "code") {
    return (
      <Group component="span" gap={6} wrap="nowrap">
        <CodeIcon size={14} />
        {appName}’s default
      </Group>
    );
  }
  if (setBy.email === null) {
    return (
      <Group component="span" gap={6} wrap="nowrap">
        {setBy.kind === "admin" ? <LockSimpleIcon size={12} /> : <UserIcon size={12} />}
        {setBy.kind === "admin" ? "Set by an admin" : "Set by an owner"}
      </Group>
    );
  }
  return (
    <Group component="span" gap={6} wrap="nowrap">
      {person ? person(setBy.email) : <span>{setBy.email}</span>}
      {setAt === null ? null : (
        <Text span inherit c="dimmed">
          <RelativeTime at={setAt} verb="Set" />
        </Text>
      )}
    </Group>
  );
}
