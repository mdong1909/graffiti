import { AiAccessSection } from "@graffiti/ui/ai-apps/AiAccessSection";
import { Button } from "@mantine/core";
import { useState } from "react";

import { AI_APPS } from "./ai-apps";

/** The estate's section with made-up apps, as its settings show it. */
export const EstateAiAccess = () => {
  const [isOn, setIsOn] = useState(true);
  const [apps, setApps] = useState(AI_APPS);

  return (
    <AiAccessSection
      isOn={isOn}
      apps={apps}
      history={
        <Button variant="default" size="xs" aria-label="See what the apps opened">
          See
        </Button>
      }
      onChange={async (next) => {
        setIsOn(next);

        if (!next) {
          setApps([]);
        }
      }}
      onDisconnect={async (id) => setApps((every) => every.filter((app) => app.id !== id))}
    />
  );
};
