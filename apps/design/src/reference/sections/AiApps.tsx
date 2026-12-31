import { AiAppsSection } from "@graffiti/ui/ai-apps/AiAppsSection";
import { AllowAiApp } from "@graffiti/ui/ai-apps/AllowAiApp";
import { Box, Stack } from "@mantine/core";
import { useState } from "react";

import { AI_ADDRESS, AI_APPS } from "../../estate/settings/ai-apps";
import { EstateAiAccess } from "../../estate/settings/estate-ai-access";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

export const AiApps = () => (
  <Stack gap={48}>
    <SectionHeader
      title="AI apps"
      description="Letting someone’s own AI app read what they can, and stopping it."
      entries={["AllowAiApp", "AiAppsSection", "AiAccessSection"]}
    />

    <Entry
      name="AllowAiApp"
      from="@graffiti/ui/ai-apps/AllowAiApp"
      purpose="The question before an app gets in: what it can read, where that goes, and which website asks. The name is the app’s own claim, so the website is said apart from it."
    >
      <Variant label="From a website">
        <Box maw="32rem">
          <AllowAiApp
            appName="Claude"
            destination="ai.example"
            person="Namey McFakerson"
            onAnswer={async () => {}}
          />
        </Box>
      </Variant>
      <Variant label="When it fails">
        <Box maw="32rem">
          <AllowAiApp
            appName="Claude"
            destination="an app on this computer"
            person="Namey McFakerson"
            onAnswer={async () =>
              "That didn’t work. Go back to your AI app and connect Graffiti again."
            }
          />
        </Box>
      </Variant>
    </Entry>

    <Entry
      name="AiAppsSection"
      from="@graffiti/ui/ai-apps/AiAppsSection"
      purpose="A person’s own apps, in their settings, with the address and steps to connect one."
    >
      <Variant label="On">
        <OwnApps />
      </Variant>
      <Variant label="Off for the estate">
        <AiAppsSection isOn={false} address={AI_ADDRESS} apps={[]} onDisconnect={async () => {}} />
      </Variant>
    </Entry>

    <Entry
      name="AiAccessSection"
      from="@graffiti/ui/ai-apps/AiAccessSection"
      purpose="The estate’s switch, and everyone’s apps. Turning it off asks first, because it disconnects them all."
    >
      <Variant label="With two apps connected">
        <EstateAiAccess />
      </Variant>
    </Entry>
  </Stack>
);

const OwnApps = () => {
  const [apps, setApps] = useState(() => AI_APPS.slice(0, 1).map(({ person: _, ...app }) => app));

  return (
    <AiAppsSection
      isOn
      address={AI_ADDRESS}
      apps={apps}
      onDisconnect={async (id) => setApps((every) => every.filter((app) => app.id !== id))}
    />
  );
};
