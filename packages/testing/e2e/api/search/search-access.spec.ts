import { seedNonAdmin } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";

import { newAnonymousApi } from "../../fixtures/api-contexts";
import { apiSignInAs } from "../../fixtures/api-seeds";
import { callFate } from "../../fixtures/fate";
import { expect, test } from "../../fixtures/test";

test("[SEARCH]: file search refuses a signed-out caller, and admin search anyone but an admin", async () => {
  const { user, team } = await seedNonAdmin();
  const { user: admin, team: adminTeam } = await seedUser();
  const anonymousApi = await newAnonymousApi();
  const userApi = await apiSignInAs(user, team);
  const adminApi = await apiSignInAs(admin, adminTeam);

  const search = {
    kind: "query" as const,
    name: "fileSearch",
    args: { query: "anything" },
    select: ["total"],
  };
  const adminSearch = "/api/admin/search?query=anything";

  expect(await callFate(anonymousApi, search)).toMatchObject({
    ok: false,
    error: { code: "UNAUTHORIZED" },
  });
  expect(await callFate(userApi, search)).toMatchObject({ ok: true, data: { total: 0 } });

  expect((await anonymousApi.get(adminSearch)).status()).toBe(401);
  expect((await userApi.get(adminSearch)).status()).toBe(401);
  expect((await adminApi.get(adminSearch)).status()).toBe(200);
});
