import { db } from "@db/client";
import { teamMembers } from "@db/schema/index";
import { seedPendingDocument } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignInAs } from "../fixtures/api-seeds";
import { apiSignin, apiSignout } from "../fixtures/authentication";
import { findFileEditPath, findFilePath } from "../fixtures/file-paths";
import { expect, test } from "../fixtures/test";
import type { APIRequestContext, Page } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const VENDOR = "vendor@test.graffiti.test";
const TITLE = "Lift maintenance contract";

const TEAM_SETTINGS = ["/settings/team", "/settings/general", "/settings/members"];

const ACCOUNT_SETTINGS = [
  "/settings",
  "/settings/security/passkeys",
  "/settings/security/sessions",
];

const ADMIN_PAGES = ["/admin/stats", "/admin/users", "/admin/teams", "/admin/documents"];

const seedEstateDocument = async () => {
  const { user: owner, team } = await seedUser();
  const document = await seedPendingDocument(owner, team.id, [VENDOR], {
    createDocumentOptions: {
      title: TITLE,
    },
  });

  return {
    owner,
    team,
    /** Where emails already sent lead. */
    oldPath: `/esignature/${document.id}`,
    path: await findFilePath(document.id),
    editor: await findFileEditPath(document.id),
  };
};

/** Opens each page directly, following redirects, and says where each one ended up. */
const openDirectly = async (api: APIRequestContext, paths: Array<string>) => {
  const landed: Record<string, string> = {};

  for (const path of paths) {
    const response = await api.get(path);

    expect(response.status(), path).toBe(200);
    landed[path] = new URL(response.url()).pathname;
  }

  return landed;
};

const allLandOn = (paths: Array<string>, destination: string) =>
  Object.fromEntries(paths.map((path) => [path, destination]));

const allStay = (paths: Array<string>) => Object.fromEntries(paths.map((path) => [path, path]));

const signInOnPage = async (page: Page, email: string) => {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign In" }).click();
};

test("[ACCESS]: each role that opens a page directly gets it, or is sent where it may go", async () => {
  const { team, oldPath, editor } = await seedEstateDocument();
  const readPages = ["/esignature", "/files", "/feed"];
  const movedPages = [oldPath, `${oldPath}/logs`];

  const openAs = async (role: TeamMemberRole) => {
    const member = await seedTeamMember({ teamId: team.id, role });
    const api = await apiSignInAs(member, team);

    return await openDirectly(api, [
      "/",
      ...readPages,
      ...movedPages,
      editor,
      `${oldPath}/edit`,
      ...TEAM_SETTINGS,
      ...ACCOUNT_SETTINGS,
      ...ADMIN_PAGES,
    ]);
  };

  const everyone = {
    "/": "/esignature",
    ...allStay(readPages),
    ...allLandOn(movedPages, "/files"),
    ...allStay(ACCOUNT_SETTINGS),
  };

  expect(await openAs(TeamMemberRole.ADMIN)).toEqual({
    ...everyone,
    ...allStay([editor, ...ADMIN_PAGES]),
    [`${oldPath}/edit`]: editor,
    ...allLandOn(TEAM_SETTINGS, "/settings/team"),
  });
  expect(await openAs(TeamMemberRole.AGENT)).toEqual({
    ...everyone,
    ...allStay([editor]),
    [`${oldPath}/edit`]: editor,
    ...allLandOn([...TEAM_SETTINGS, ...ADMIN_PAGES], "/esignature"),
  });
  expect(await openAs(TeamMemberRole.COUNCIL)).toEqual({
    ...everyone,
    ...allLandOn([editor, `${oldPath}/edit`], "/files"),
    ...allLandOn([...TEAM_SETTINGS, ...ADMIN_PAGES], "/esignature"),
  });
});

test("[ACCESS]: a person whose membership ended, or was removed, gets their account and nothing else", async () => {
  for (const isRemoved of [false, true]) {
    const { team, oldPath, path, editor } = await seedEstateDocument();
    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.ADMIN });
    const api = await apiSignInAs(member, team);

    expect(await (await api.get("/esignature")).text()).toContain(TITLE);

    // Only a member can sign in, and ending a membership in the app closes the person's sessions. This keeps the
    // session, to check that the pages refuse without that.
    if (isRemoved) {
      await db.delete(teamMembers).where(eq(teamMembers.userId, member.id));
    } else {
      await db
        .update(teamMembers)
        .set({
          endedAt: new Date(),
        })
        .where(eq(teamMembers.userId, member.id));
    }

    const closed = [
      "/",
      "/esignature",
      oldPath,
      `${oldPath}/edit`,
      path,
      editor,
      "/files",
      "/feed",
      ...TEAM_SETTINGS,
      ...ADMIN_PAGES,
    ];

    expect(await openDirectly(api, [...closed, ...ACCOUNT_SETTINGS])).toEqual({
      ...allLandOn(closed, "/settings"),
      ...allStay(ACCOUNT_SETTINGS),
    });

    for (const page of closed) {
      expect(await (await api.get(page)).text(), page).not.toContain(TITLE);
    }
  }
});

test("[ACCESS]: a member of another team sees none of this team's documents", async () => {
  const { oldPath, path, editor } = await seedEstateDocument();
  const { user: outsider, team: outsiderTeam } = await seedUser();
  const api = await apiSignInAs(outsider, outsiderTeam);

  for (const page of ["/esignature", oldPath, `${oldPath}/edit`, path, editor, "/feed"]) {
    expect(await (await api.get(page)).text(), page).not.toContain(TITLE);
  }
});

test("[ACCESS]: a signed-out visitor to a deep link comes back to it after signing in", async ({
  page,
}) => {
  const { owner, oldPath, editor } = await seedEstateDocument();

  await page.goto(`${oldPath}/edit?step=addFields`);
  await expect(page).toHaveURL(/\/signin\?/);
  await signInOnPage(page, owner.email);

  await expect(page).toHaveURL(`${editor}?step=addFields`);
});

test("[ACCESS]: signing in from a link the role may not open lands on what it may", async ({
  page,
}) => {
  const { team } = await seedEstateDocument();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  await page.goto("/settings/team");
  await expect(page).toHaveURL(/\/signin\?/);
  await signInOnPage(page, council.email);

  await expect(page).toHaveURL("/esignature");
});

test("[ACCESS]: a link followed after the session ended comes back to that page, not to its data", async ({
  page,
}) => {
  const { owner, oldPath, path } = await seedEstateDocument();

  await apiSignin({ page, email: owner.email, redirectPath: "/esignature" });
  await apiSignout({ page });
  await page.getByRole("link", { name: TITLE }).click();

  await expect(page).toHaveURL(`/signin?returnTo=${encodeURIComponent(oldPath)}`);
  await signInOnPage(page, owner.email);
  await expect(page).toHaveURL(path);
});
