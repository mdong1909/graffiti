import { useFateClient } from "react-fate";

import { useSession } from "~/client/auth/session";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import { ViewerProfileView } from "./views";

/** Saves what it's given and leaves the rest as it is. */
export const useUpdateProfile = () => {
  const { refreshSession } = useSession();
  const fate = useFateClient();

  return async (input: { name?: string; signature?: string; whatsappNumber?: string }) => {
    await unwrapMutation(
      fate.mutations.viewer.updateProfile({
        input,
        view: ViewerProfileView,
      }),
    );

    await refreshSession();
  };
};
