import type { SettingDecision, SettingSource } from "@graffiti/shared/admin/scopes.ts";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { Anchor, Group, Paper, Stack, Text } from "@mantine/core";
import { FingerprintIcon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

import { SettingLevelMark } from "./SettingLevelMark.tsx";
import { SettingNote } from "./SettingNote.tsx";

export interface LimitExplanationProps {
  /** From `settings.check`: nothing is drawn when it's allowed. */
  decision: SettingDecision;
  /**
   * Admins only: where a setting's history is in the audit log, so each level links to who
   * changed it. Everyone else reads the rule and why, never who set it.
   */
  historyHref?: ((key: string) => string) | undefined;
}

/**
 * Why something hit a limit: each level that blocked it, narrowest first, with its mark, the
 * level's name, when it was set, the note saying why, and when it ends. Never the admin who set
 * it. The app says what's blocked above it in its own words ("Vite team's limit is 10 containers
 * at once."). It draws its own card, so it sits on the page, never inside another card.
 */
export function LimitExplanation({
  decision,
  historyHref,
}: LimitExplanationProps): ReactElement | null {
  if (decision.allowed) {
    return null;
  }
  return (
    <Paper withBorder radius="lg" p="var(--graffiti-card-padding)">
      <Stack gap="var(--graffiti-card-padding)">
        {decision.blockedBy.map((source) => (
          <LimitSource
            key={`${source.scope}:${source.id ?? ""}`}
            source={source}
            historyHref={historyHref?.(source.key)}
          />
        ))}
      </Stack>
    </Paper>
  );
}

function LimitSource({
  source,
  historyHref,
}: {
  source: SettingSource;
  historyHref: string | undefined;
}): ReactElement {
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <SettingLevelMark source={source} />
      <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
        <Group gap={8} wrap="wrap">
          <Text size="sm" fw={600}>
            {source.name}
          </Text>
          {source.setAt === null ? null : (
            <Text span size="sm" c="dimmed">
              <RelativeTime at={source.setAt} verb="Set" />
            </Text>
          )}
          {historyHref ? (
            <Anchor href={historyHref} size="sm">
              <Group component="span" gap={4} wrap="nowrap">
                <FingerprintIcon size={14} />
                Who changed it
              </Group>
            </Anchor>
          ) : null}
        </Group>
        {source.note ? <SettingNote note={source.note} /> : null}
      </Stack>
      {source.expiresAt === null ? null : (
        <Text size="xs" c="dimmed" style={{ flex: "none" }}>
          Ends <RelativeTime at={source.expiresAt} verb="Ends" sentence />
        </Text>
      )}
    </Group>
  );
}
