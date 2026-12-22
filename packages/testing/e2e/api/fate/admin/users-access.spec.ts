import { seedUser } from "@graffiti/db/seed/users";
import type { APIRequestContext } from "@playwright/test";

import { newAdminApi, newAnonymousApi } from "../../../fixtures/api-contexts";
import { apiSignInAs } from "../../../fixtures/api-seeds";
import { callFate } from "../../../fixtures/fate";
import { expect, test } from "../../../fixtures/test";

test.describe.configure({ mode: "parallel" });

const adminUserQueries = (userId: number) => [
  {
    name: "adminUser",
    args: {
      id: userId,
    },
    select: ["id", "email"],
  },
  {
    name: "adminUsers",
    args: {
      page: 1,
    },
    select: ["count", "users.email"],
  },
  {
    name: "adminUserTeams",
    args: {
      userId,
    },
    select: ["count", "teams.name"],
  },
];

const adminUserMutations = (userId: number) => [
  {
    name: "adminUser.create",
    input: {
      email: `refused-${userId}@test.graffiti.com`,
      name: "Refused",
    },
  },
  {
    name: "adminUser.update",
    input: {
      id: userId,
      name: "Taken over",
    },
  },
  {
    name: "adminUser.delete",
    input: {
      id: userId,
    },
  },
  {
    name: "adminUser.enable",
    input: {
      id: userId,
    },
  },
  {
    name: "adminUser.disable",
    input: {
      id: userId,
    },
  },
  {
    name: "adminUser.resetTwoFactor",
    input: {
      userId,
    },
  },
  {
    name: "siteSetting.update",
    input: {
      id: "site.banner",
      enabled: true,
      data: {
        content: "Taken over",
        bgColor: "#000000",
        textColor: "#FFFFFF",
      },
    },
  },
];

const expectRefusedEverywhere = async (api: APIRequestContext, userId: number) => {
  for (const query of adminUserQueries(userId)) {
    const result = await callFate(api, {
      kind: "query",
      ...query,
    });

    expect(result, query.name).toMatchObject({
      ok: false,
      error: {
        code: "UNAUTHORIZED",
      },
    });
  }

  for (const mutation of adminUserMutations(userId)) {
    const result = await callFate(api, {
      kind: "mutation",
      ...mutation,
      select: ["id"],
    });

    expect(result, mutation.name).toMatchObject({
      ok: false,
      error: {
        code: "UNAUTHORIZED",
      },
    });
  }
};

test("[FATE_ADMIN_USERS]: a signed-out caller is refused every admin user root and mutation", async () => {
  const { user } = await seedUser();

  await expectRefusedEverywhere(await newAnonymousApi(), user.id);
});

test("[FATE_ADMIN_USERS]: a non-admin is refused every admin user root and mutation", async () => {
  const { user: nonAdmin } = await seedUser({ isAdmin: false });
  const { user } = await seedUser();

  await expectRefusedEverywhere(await apiSignInAs(nonAdmin), user.id);

  const admin = await newAdminApi();

  const untouched = await callFate(admin, {
    kind: "query",
    name: "adminUser",
    args: {
      id: user.id,
    },
    select: ["name", "banned"],
  });

  expect(untouched).toMatchObject({
    ok: true,
    data: {
      id: user.id,
      name: user.name,
      banned: false,
    },
  });
});

test("[FATE_ADMIN_USERS]: an admin lists only admins when filtering by the admin role", async () => {
  const { user: nonAdmin } = await seedUser({ isAdmin: false });
  const admin = await newAdminApi();

  const result = await callFate(admin, {
    kind: "query",
    name: "adminUsers",
    args: {
      query: nonAdmin.email,
      role: "admin",
    },
    select: ["count", "users.email"],
  });

  expect(result).toMatchObject({
    ok: true,
    data: {
      count: 0,
    },
  });
});
