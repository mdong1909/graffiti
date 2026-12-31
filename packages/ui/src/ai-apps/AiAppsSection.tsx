import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { SparkleIcon } from "@phosphor-icons/react";

import { CopyButton } from "../CopyButton.tsx";
import { NumberedSteps } from "../NumberedSteps.tsx";
import { Section } from "../Section.tsx";
import { SettingsRow } from "../SettingsRow.tsx";
import { AiAppRow } from "./AiAppRow.tsx";
import type { AiApp } from "./AiAppRow.tsx";

/** A person's own AI apps, in their settings: the address and steps to connect one, and the ones connected. */
export const AiAppsSection = ({
  isOn,
  address,
  apps,
  onDisconnect,
}: {
  /** Whether an admin lets the estate's people connect them. */
  isOn: boolean;
  address: string;
  apps: ReadonlyArray<AiApp>;
  onDisconnect: (id: string) => Promise<PendingActionOutcome>;
}) => (
  <Section id="ai-apps" title="AI apps" icon={SparkleIcon} card>
    {isOn ? (
      <SettingsRow
        label="Address"
        description="Connects Claude, ChatGPT or another AI app. The app can read what you can, and change nothing."
        value={address}
        actions={<CopyButton value={address} label="Copy address" />}
        detail={<NumberedSteps steps={STEPS} />}
      />
    ) : (
      <SettingsRow
        label="Connect an AI app"
        description="An AI app you use, like Claude or ChatGPT, could answer questions from the estate’s files and issues."
        value="Off for this estate. An admin can turn it on."
      />
    )}
    {apps.map((app) => (
      <AiAppRow key={app.id} app={app} onDisconnect={async () => await onDisconnect(app.id)} />
    ))}
  </Section>
);

const STEPS = [
  "Copy the address above.",
  "In your AI app’s settings, add a custom connector and paste the address. In Claude, it’s under Connectors. Leave any client ID and secret empty.",
  "Connect it, sign in to Graffiti and choose Allow.",
  "Start a new chat with Graffiti turned on, and ask. Naming Graffiti in a chat doesn’t connect it.",
];
