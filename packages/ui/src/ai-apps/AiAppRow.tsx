import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Text } from "@mantine/core";
import { PlugsIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ConfirmModal } from "../ConfirmModal.tsx";
import { RelativeTime } from "../RelativeTime.tsx";
import { SettingsRow } from "../SettingsRow.tsx";

export type AiApp = {
  id: string;
  /** What the app calls itself. */
  name: string;
  /** Whose it is, in a list of everyone's. */
  person?: string | undefined;
  /** In ms since the epoch. */
  approvedAt: number;
  /** Null when it hasn't read anything yet. */
  lastUsedAt: number | null;
};

/** One connected AI app, with the button that disconnects it. */
export const AiAppRow = ({
  app: { name, person, approvedAt, lastUsedAt },
  onDisconnect,
}: {
  app: AiApp;
  /** Resolves to why it didn't work, or nothing when it did. */
  onDisconnect: () => Promise<PendingActionOutcome>;
}) => {
  const [isAsking, setIsAsking] = useState(false);

  return (
    <>
      <SettingsRow
        label={name}
        description={
          <Text span inherit>
            {person && `${person} · `}
            Allowed <RelativeTime at={approvedAt} sentence />
            {" · "}
            {lastUsedAt === null ? (
              "Not used yet"
            ) : (
              <>
                Last used <RelativeTime at={lastUsedAt} sentence />
              </>
            )}
          </Text>
        }
        actions={
          <Button
            variant="default"
            size="xs"
            aria-label={person ? `Disconnect ${name} of ${person}` : `Disconnect ${name}`}
            onClick={() => setIsAsking(true)}
          >
            Disconnect
          </Button>
        }
      />
      <ConfirmModal
        opened={isAsking}
        onClose={() => setIsAsking(false)}
        icon={PlugsIcon}
        title={`Disconnect ${name}?`}
        action="Disconnect"
        loadingLabel="Disconnecting…"
        onConfirm={onDisconnect}
      >
        It can’t read anything here from now on. What it has read already stays with the AI company.
      </ConfirmModal>
    </>
  );
};
