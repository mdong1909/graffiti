import { seedUser } from "@graffiti/db/seed/users";
import { request as playwrightRequest } from "@playwright/test";

import { apiSignInAs } from "./api-seeds";
import { getAppUrl } from "./app-url";
import { WEBAPP_ORIGIN_HEADERS } from "./authentication";

/** A request context with no session, the way a recipient opens their signing link. */
export const newAnonymousApi = async () =>
  await playwrightRequest.newContext({
    baseURL: getAppUrl(),
    extraHTTPHeaders: WEBAPP_ORIGIN_HEADERS,
  });

/** Signs in a fresh platform admin, for the `admin.*` procedures. */
export const newAdminApi = async () => {
  const { user } = await seedUser({ isAdmin: true });

  return await apiSignInAs(user);
};
