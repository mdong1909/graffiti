import { db } from "@graffiti/db/node";
import { teams } from "@graffiti/db/schema";
import { seedUser } from "@graffiti/db/seed/users";
import type { APIRequestContext } from "@playwright/test";
import { eq } from "drizzle-orm";
import type { Page } from "../../../fixtures/test";
import { expect, test } from "../../../fixtures/test";

import { newAnonymousApi } from "../../../fixtures/api-contexts";
import { apiSignin } from "../../../fixtures/authentication";
import { callFate } from "../../../fixtures/fate";

test.describe.configure({ mode: "parallel" });

const findTeam = async (teamId: number) =>
  await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
  });

const callDeleteTeam = async (page: Page | APIRequestContext, input: unknown) =>
  await callFate(page, {
    kind: "mutation",
    name: "adminTeam.delete",
    input,
    select: ["id"],
  });

test("[ADMIN][FATE][DELETE_TEAM]: unauthenticated request is rejected", async () => {
  const { team } = await seedUser();

  const result = await callDeleteTeam(await newAnonymousApi(), {
    teamId: team.id,
    teamName: team.name,
    sendEmailToOwner: true,
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      code: "UNAUTHORIZED",
    },
  });

  expect(await findTeam(team.id)).toBeDefined();
});

test("[ADMIN][FATE][DELETE_TEAM]: non-admin authenticated user is rejected", async ({ page }) => {
  const { user: nonAdminUser } = await seedUser({ isAdmin: false });
  const { team } = await seedUser();

  await apiSignin({ page, email: nonAdminUser.email, redirectPath: null });

  const result = await callDeleteTeam(page, {
    teamId: team.id,
    teamName: team.name,
    sendEmailToOwner: true,
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      code: "UNAUTHORIZED",
    },
  });

  expect(await findTeam(team.id)).toBeDefined();
});

test("[ADMIN][FATE][DELETE_TEAM]: team owner (non-admin) cannot delete their own team via the admin mutation", async ({
  page,
}) => {
  // Owners can delete through the regular team delete, but the admin mutation must refuse them too.
  const { user: owner, team } = await seedUser();

  await apiSignin({ page, email: owner.email, redirectPath: null });

  const result = await callDeleteTeam(page, {
    teamId: team.id,
    teamName: team.name,
    sendEmailToOwner: true,
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      code: "UNAUTHORIZED",
    },
  });

  expect(await findTeam(team.id)).toBeDefined();
});

test("[ADMIN][FATE][DELETE_TEAM]: admin call with mismatched name is rejected and the team is preserved", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedUser();

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const result = await callDeleteTeam(page, {
    teamId: team.id,
    teamName: `${team.name}-WRONG`,
    sendEmailToOwner: true,
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      message: "Team name does not match",
    },
  });

  expect(await findTeam(team.id)).toBeDefined();
});

test("[ADMIN][FATE][DELETE_TEAM]: admin call against a non-existent team returns NOT_FOUND", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const result = await callDeleteTeam(page, {
    teamId: 999_999_999,
    teamName: "Anything",
    sendEmailToOwner: true,
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      code: "NOT_FOUND",
      message: "Team not found",
    },
  });
});

test("[ADMIN][FATE][DELETE_TEAM]: malformed input is rejected", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const result = await callDeleteTeam(page, {
    teamId: "whatever",
  });

  expect(result).toMatchObject({
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
    },
  });
});

test("[ADMIN][FATE][DELETE_TEAM]: admin can delete a team", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedUser();

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const result = await callDeleteTeam(page, {
    teamId: team.id,
    teamName: team.name,
    sendEmailToOwner: false,
  });

  expect(result).toMatchObject({
    ok: true,
  });

  // The deletion runs in a Workflow, so wait for the team to go.
  await expect
    .poll(async () => await findTeam(team.id), { timeout: 30_000, intervals: [250, 500, 1000] })
    .toBeUndefined();
});

test("[ADMIN][FATE][DELETE_TEAM]: a second delete after deletion answers NOT_FOUND", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedUser();

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const input = {
    teamId: team.id,
    teamName: team.name,
    sendEmailToOwner: false,
  };

  expect(await callDeleteTeam(page, input)).toMatchObject({
    ok: true,
  });

  await expect
    .poll(async () => (await findTeam(team.id)) === undefined, {
      timeout: 30_000,
      intervals: [250, 500, 1000],
    })
    .toBe(true);

  expect(await callDeleteTeam(page, input)).toMatchObject({
    ok: false,
    error: {
      code: "NOT_FOUND",
      message: "Team not found",
    },
  });
});
