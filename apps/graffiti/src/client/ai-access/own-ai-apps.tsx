import { AiAppsSection } from "@graffiti/ui/ai-apps/AiAppsSection";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { toAiApp } from "./to-ai-app";
import { useDisconnectAiApp } from "./use-disconnect-ai-app";
import { AiAccessView, aiAccessRequest, AiConnectionListView, AiConnectionView } from "./views";

/** The viewer's own AI apps, in their settings. Only for someone who may connect one. */
export const OwnAiApps = () => {
  const { aiAccess: ref } = usePageRequest(aiAccessRequest());
  const refetch = useRefetch(aiAccessRequest());
  const access = useView(AiAccessView, ref);
  const [items = []] = useListView(AiConnectionListView, access?.connections);
  const connections = useViews(
    AiConnectionView,
    items.map(({ node }) => node),
  );
  const disconnect = useDisconnectAiApp(refetch);

  return (
    access && (
      <AiAppsSection
        isOn={access.isOn}
        address={access.address}
        apps={connections.map((each) => toAiApp(each, { withPerson: false }))}
        onDisconnect={disconnect}
      />
    )
  );
};
