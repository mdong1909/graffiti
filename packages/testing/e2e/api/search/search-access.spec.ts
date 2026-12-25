import { seedNonAdmin } from "@db/seed/teams";

import { newAnonymousApi } from "../../fixtures/api-contexts";
import { apiSignInAs } from "../../fixtures/api-seeds";
import { callFate } from "../../fixtures/fate";
import { expect, test } from "../../fixtures/test";

test("[SEARCH]: file search refuses a signed-out caller", async () => {
  const { user, team } = await seedNonAdmin();
  const anonymousApi = await newAnonymousApi();
  const userApi = await apiSignInAs(user, team);

  const search = {
    kind: "query" as const,
    name: "fileSearch",
    args: { query: "anything" },
    select: ["total"],
  };

  expect(await callFate(anonymousApi, search)).toMatchObject({
    ok: false,
    error: { code: "UNAUTHORIZED" },
  });
  expect(await callFate(userApi, search)).toMatchObject({ ok: true, data: { total: 0 } });
});
