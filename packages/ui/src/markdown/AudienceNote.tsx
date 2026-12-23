/**
 * Who will see what's being written, as one dimmed line with an icon, beside an editor's send
 * button: a comment, a post, a note. One component, so every surface says it the same way.
 */
import { Box, Group, Text } from "@mantine/core";
import { GlobeHemisphereWestIcon, LockSimpleIcon, UsersThreeIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { useCompany } from "../company.tsx";

/**
 * `everyone`: anyone who can sign in to the app. `group`: some people, named by `label`
 * ("Members of +workers"). `private`: only the writer.
 */
export type Audience = "everyone" | "group" | "private";

const LOOKS: Record<Audience, { icon: Icon; label: (company: string | null) => string }> = {
  everyone: {
    icon: GlobeHemisphereWestIcon,
    label: (company) => (company ? `Anyone at ${company}` : "Anyone signed in"),
  },
  group: { icon: UsersThreeIcon, label: () => "Some people" },
  private: { icon: LockSimpleIcon, label: () => "Only you" },
};

/**
 * "Anyone at Cloudflare can see this" (the app's company, `useCompany`, or "Anyone signed in"
 * without one), with the audience's icon. `label` names who, in place of
 * the audience's default; a `group` should always pass one, or its whole sentence as `line`: "Private
 * to the team’s leads". `faces` are theirs, after it, where there's room.
 */
export function AudienceNote({
  audience,
  label,
  line,
  faces,
}: {
  audience: Audience;
  label?: string;
  line?: string | undefined;
  faces?: ReactNode | undefined;
}) {
  const look = LOOKS[audience];
  const company = useCompany();
  return (
    <Group gap={4} wrap="nowrap" c="dimmed" style={{ userSelect: "none" }}>
      <look.icon size={13} aria-hidden style={{ flexShrink: 0 }} />
      <Text size="xs" c="dimmed">
        {line ?? `${label ?? look.label(company?.name ?? null)} can see this`}
      </Text>
      {faces !== undefined && (
        <Box visibleFrom="sm" style={{ flexShrink: 0 }}>
          {faces}
        </Box>
      )}
    </Group>
  );
}
