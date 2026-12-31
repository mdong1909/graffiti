import { useFateClient } from "react-fate";
import type { useRefetch } from "react-fate";

import { unwrapMutation } from "../fate/unwrap-mutation";
import { ENDED_CONNECTION_SELECTION } from "./views";

/** Disconnects an app, then runs `refetch` to draw what is left. Resolves to why it didn't work. */
export const useDisconnectAiApp = (refetch: ReturnType<typeof useRefetch>) => {
  const fate = useFateClient();

  return async (id: string) => {
    try {
      await unwrapMutation(
        fate.mutations.aiConnection.end({
          input: { id: Number(id) },
          view: ENDED_CONNECTION_SELECTION,
        }),
      );
    } catch {
      return "Couldn’t disconnect it. Try again.";
    }

    await refetch();
  };
};
