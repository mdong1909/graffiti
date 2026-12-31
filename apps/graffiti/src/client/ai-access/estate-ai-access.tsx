import { AiAccessSection } from "@graffiti/ui/ai-apps/AiAccessSection";
import { Button } from "@mantine/core";
import { Link } from "@void/react";
import { useFateClient, useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { unwrapMutation } from "../fate/unwrap-mutation";
import { toAiApp } from "./to-ai-app";
import { useDisconnectAiApp } from "./use-disconnect-ai-app";
import {
  AiConnectionListView,
  AiConnectionView,
  EstateAiAccessView,
  estateAiAccessRequest,
} from "./views";

/** The estate's switch for AI apps and everyone's apps, in its settings. Only for an admin. */
export const EstateAiAccess = ({ mode }: { mode: FatePageMode }) => {
  const { estateAiAccess: ref } = usePageRequest(estateAiAccessRequest(), { mode });
  const refetch = useRefetch(estateAiAccessRequest());
  const access = useView(EstateAiAccessView, ref);
  const [items = []] = useListView(AiConnectionListView, access?.connections);
  const connections = useViews(
    AiConnectionView,
    items.map(({ node }) => node),
  );
  const fate = useFateClient();
  const disconnect = useDisconnectAiApp(refetch);

  const onChange = async (isOn: boolean) => {
    try {
      await unwrapMutation(
        fate.mutations.estateAiAccess.set({
          input: { isOn },
          view: EstateAiAccessView,
        }),
      );
    } catch {
      return isOn
        ? "Couldn’t turn it on. Try again."
        : "Couldn’t turn it off, so AI apps still have access. Try again.";
    }

    await refetch();
  };

  return (
    access && (
      <AiAccessSection
        isOn={access.isOn}
        apps={connections.map((each) => toAiApp(each, { withPerson: true }))}
        history={
          <Button
            component={Link}
            href="/settings/estate/ai-apps"
            variant="default"
            size="xs"
            aria-label="See what the apps opened"
          >
            See
          </Button>
        }
        onChange={onChange}
        onDisconnect={disconnect}
      />
    )
  );
};
