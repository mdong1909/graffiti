import { logger } from "@graffiti/shared/utils/logger.ts";
import { createFateServer } from "@nkzw/fate/server";
import { getSession } from "void/auth";

import { toSessionState } from "../../shared/session-state";
import { getRequestInfo } from "../request-state";
import { getActiveMembership } from "../team/get-active-team";
import { AREA_MUTATIONS, AREA_TYPES } from "./areas";
import { createFateContext } from "./context";
import { fateTypeServer, withMutationPolicy } from "./define";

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
  context: () => {
    const authState = getSession();

    return createFateContext({
      sessionState: toSessionState(authState),
      sessionCreatedAt: authState ? new Date(authState.session.createdAt) : null,
      requestMetadata: getRequestInfo().requestMetadata,
      loadMembership: getActiveMembership,
    });
  },
  complexity: {
    breadth: 300,
    complexity: 20_000,
    depth: 20,
  },
  // The browser only sees "Internal server error."; refusals (`FateRequestError`) are not reported here.
  onError: (error, failure) => {
    logger.child({ fate: failure }).error(error);
  },
  mutations: withMutationPolicy(AREA_MUTATIONS),
  queries,
  roots,
  sources,
});
