import { logger } from "@graffiti/shared/utils/logger.ts";
import { createFateServer } from "@nkzw/fate/server";
import { getAuth, getSession } from "void/auth";

import { toSessionState } from "../../shared/session-state";
import { getRequestInfo } from "../request-state";
import { AREA_MUTATIONS, AREA_TYPES } from "./areas";
import { createFateContext } from "./context";
import { fateTypeServer } from "./define";

// fate's generated client (`.fate/client.generated.ts`) imports each type and data view by name from here.
export * from "./areas";

const { queries, roots, sources } = fateTypeServer(AREA_TYPES);

/**
 * Every root, for fate's client generator.
 *
 * @public
 */
export { roots as Root };

export const fateServer = createFateServer({
  context: ({ adapterContext }: { adapterContext?: Parameters<typeof getAuth>[0] }) =>
    createFateContext({
      sessionState: toSessionState(getSession()),
      requestMetadata: getRequestInfo().requestMetadata,
      auth: adapterContext
        ? {
            requestPasswordReset: async ({ email, redirectTo }) => {
              await getAuth(adapterContext).api.requestPasswordReset({
                body: {
                  email,
                  redirectTo,
                },
              });
            },
          }
        : null,
    }),
  complexity: {
    breadth: 300,
    complexity: 20_000,
    depth: 20,
  },
  // The browser only sees "Internal server error."; refusals (`FateRequestError`) are not reported here.
  onError: (error, failure) => {
    logger.child({ fate: failure }).error(error);
  },
  mutations: AREA_MUTATIONS,
  queries,
  roots,
  sources,
});
