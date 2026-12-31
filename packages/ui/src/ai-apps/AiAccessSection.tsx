import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Switch } from "@mantine/core";
import { PlugsIcon, SparkleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { ConfirmModal } from "../ConfirmModal.tsx";
import { FormRow } from "../FormRow.tsx";
import { Notice } from "../Notice.tsx";
import { Section } from "../Section.tsx";
import { SettingsRow } from "../SettingsRow.tsx";
import { AiAppRow } from "./AiAppRow.tsx";
import type { AiApp } from "./AiAppRow.tsx";

/** Whether the estate's people can connect AI apps, and everyone's, in the estate's settings. Each change saves at once. */
export const AiAccessSection = ({
  isOn,
  apps,
  history,
  onChange,
  onDisconnect,
}: {
  isOn: boolean;
  apps: ReadonlyArray<AiApp>;
  /** The button that opens what the apps have read. */
  history: ReactNode;
  /** Each resolves to why it didn't work, or nothing when it did. */
  onChange: (isOn: boolean) => Promise<PendingActionOutcome>;
  onDisconnect: (id: string) => Promise<PendingActionOutcome>;
}) => {
  const [isAsking, setIsAsking] = useState(false);
  const turnOn = usePendingAction(async () => await onChange(true));

  return (
    <Section id="ai-access" title="AI access" icon={SparkleIcon} card>
      <FormRow
        label="Let people connect AI apps"
        description="Agents and council members can let their own AI app read what they can see here. What it reads goes to the company that runs the app. Phone numbers and email addresses kept in Graffiti are left out."
      >
        {({ labelId, descriptionId }) => (
          <Switch
            aria-labelledby={labelId}
            aria-describedby={descriptionId}
            checked={isOn || turnOn.pending}
            disabled={turnOn.pending}
            onChange={({ currentTarget }) => {
              if (currentTarget.checked) {
                turnOn.run();
              } else {
                setIsAsking(true);
              }
            }}
          />
        )}
      </FormRow>
      {turnOn.error && <Notice tone="danger">{turnOn.error}</Notice>}
      <SettingsRow
        label="What the apps opened"
        description="Which files and issues each person’s apps read in the last 90 days. The questions aren’t kept."
        actions={history}
      />
      {apps.map((app) => (
        <AiAppRow key={app.id} app={app} onDisconnect={async () => await onDisconnect(app.id)} />
      ))}
      <ConfirmModal
        opened={isAsking}
        onClose={() => setIsAsking(false)}
        icon={PlugsIcon}
        title="Turn off AI access?"
        action="Turn off"
        loadingLabel="Turning off…"
        onConfirm={async () => await onChange(false)}
      >
        Everyone’s AI apps are disconnected at once. If you turn it on again, each person has to
        connect theirs again.
      </ConfirmModal>
    </Section>
  );
};
