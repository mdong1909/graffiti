import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../db/client";
import { accounts, envelopeItems, teamMembers, users } from "../../db/schema/index";
import {
  seedBlankDocument,
  seedCompletedDocument,
  seedPendingDocument,
} from "../../db/seed/documents";
import { seedTeamMember } from "../../db/seed/teams";
import { seedUser } from "../../db/seed/users";
import { assertFound } from "../../db/seed/utils";
import { createTestDb } from "../../db/testing/test-db";
import { landOnPageAs, openPageAs } from "./open-page-as";

const VENDOR = "vendor@test.graffiti.test";
const TITLE = "Lift maintenance contract";

const TEAM_SETTINGS = [
  "/settings/estate",
  "/settings/team",
  "/settings/general",
  "/settings/members",
  "/admin/users",
];

const ACCOUNT_SETTINGS = [
  "/settings",
  "/settings/security/passkeys",
  "/settings/security/sessions",
];

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const findPagesOf = async (envelopeId: string) => {
  const { fileId } = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
    }),
    "envelope item",
  );

  return {
    /** Where emails already sent lead. */
    oldPath: `/esignature/${envelopeId}`,
    path: `/files?file=${fileId}`,
    editor: `/files/${fileId}/edit`,
  };
};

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
    ...(await findPagesOf(document.id)),
  };
};

/** Opens each page, following redirects, and says where each one ended up. */
const openEach = async (userId: number | null, paths: Array<string>) => {
  const landed: Record<string, string> = {};

  for (const path of paths) {
    const page = await landOnPageAs(userId, path);

    expect(page.status, path).toBe(200);
    landed[path] = page.path;
  }

  return landed;
};

const readPage = async (userId: number, path: string) => {
  const landed = await landOnPageAs(userId, path);

  return await (await openPageAs(userId, landed.path)).text();
};

const signInFrom = async (page: string) => (await openPageAs(null, page)).headers.get("location");

const allLandOn = (paths: Array<string>, destination: string) =>
  Object.fromEntries(paths.map((path) => [path, destination]));

const allStay = (paths: Array<string>) => Object.fromEntries(paths.map((path) => [path, path]));

describe("someone who joined through a provider", () => {
  it("gives a WhatsApp number before opening any page, then goes on to the one they asked for", async () => {
    const { user } = await seedUser();

    await db.update(accounts).set({ providerId: "google" }).where(eq(accounts.userId, user.id));

    const welcome = "/welcome?returnTo=%2Ffiles%3Fquery%3Dlift";

    expect((await landOnPageAs(user.id, "/files?query=lift")).path).toBe(welcome);
    expect((await landOnPageAs(user.id, "/settings")).path).toBe("/welcome?returnTo=%2Fsettings");

    await db
      .update(users)
      .set({
        whatsappNumber: "+6500000001",
      })
      .where(eq(users.id, user.id));

    expect((await landOnPageAs(user.id, welcome)).path).toBe("/files?query=lift");
  });

  it("isn't asked with a password, or when signed out, and never sent to another site", async () => {
    const { user } = await seedUser();

    expect((await landOnPageAs(user.id, "/welcome?returnTo=https%3A%2F%2Fevil.example")).path).toBe(
      "/",
    );
    expect(await signInFrom("/welcome")).toBe("/signin?returnTo=%2Fwelcome");
  });
});

describe("opening a page", () => {
  it("gives each role the page, or sends them where they may go", async () => {
    const { team, oldPath, path, editor } = await seedEstateDocument();
    const movedPages = [oldPath, `${oldPath}/logs`];

    const openAs = async (role: TeamMemberRole, isAdmin = false) => {
      const member = await seedTeamMember({ teamId: team.id, role, isAdmin });

      return await openEach(member.id, [
        "/",
        "/files",
        "/feed",
        "/esignature",
        ...movedPages,
        editor,
        `${oldPath}/edit`,
        ...TEAM_SETTINGS,
        ...ACCOUNT_SETTINGS,
      ]);
    };

    const everyone = {
      ...allStay(["/", "/files", ...ACCOUNT_SETTINGS]),
      "/feed": "/",
      "/esignature": "/files",
      ...allLandOn(movedPages, path),
    };

    expect(await openAs(TeamMemberRole.AGENT, true)).toEqual({
      ...everyone,
      ...allStay([editor]),
      [`${oldPath}/edit`]: editor,
      ...allLandOn(TEAM_SETTINGS, "/settings/estate"),
    });
    expect(await openAs(TeamMemberRole.AGENT)).toEqual({
      ...everyone,
      ...allStay([editor]),
      [`${oldPath}/edit`]: editor,
      ...allLandOn(TEAM_SETTINGS, "/settings/estate"),
    });
    expect(await openAs(TeamMemberRole.COUNCIL, true)).toEqual({
      ...everyone,
      ...allStay([editor]),
      [`${oldPath}/edit`]: editor,
      ...allLandOn(TEAM_SETTINGS, "/settings/estate"),
    });
    expect(await openAs(TeamMemberRole.COUNCIL)).toEqual({
      ...everyone,
      ...allLandOn([editor, `${oldPath}/edit`], path),
      ...allLandOn(TEAM_SETTINGS, "/"),
    });
  });

  it.each(["ended", "removed"])(
    "leaves a person whose membership was %s their account and nothing else",
    async (change) => {
      const { team, oldPath, path, editor } = await seedEstateDocument();
      const member = await seedTeamMember({ teamId: team.id, isAdmin: true });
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
      ];

      expect(await readPage(member.id, "/")).toContain(TITLE);

      if (change === "removed") {
        await db.delete(teamMembers).where(eq(teamMembers.userId, member.id));
      } else {
        await db
          .update(teamMembers)
          .set({
            endedAt: new Date(),
          })
          .where(eq(teamMembers.userId, member.id));
      }

      expect(await openEach(member.id, [...closed, ...ACCOUNT_SETTINGS])).toEqual({
        ...allLandOn(closed, "/settings"),
        ...allStay(ACCOUNT_SETTINGS),
      });

      for (const page of closed) {
        const answers = [await openPageAs(member.id, page), await openPageAs(member.id, "/")];

        for (const answer of answers) {
          expect(await answer.text(), page).not.toContain(TITLE);
        }
      }
    },
  );

  it("shows someone from another team nothing of a document, whatever its status", async () => {
    const { user: owner, team } = await seedUser();
    const { user: outsider } = await seedUser();
    const options = {
      createDocumentOptions: {
        title: TITLE,
      },
    };

    const documents = [
      await seedBlankDocument(owner, team.id, options),
      await seedPendingDocument(owner, team.id, [VENDOR], options),
      await seedCompletedDocument(owner, team.id, [VENDOR], options),
    ];

    for (const document of documents) {
      const { oldPath, path, editor } = await findPagesOf(document.id);

      for (const page of [path, editor, oldPath, `${oldPath}/edit`, `${oldPath}/logs`]) {
        expect(await readPage(owner.id, page), page).toContain(TITLE);
        expect(await readPage(outsider.id, page), page).not.toContain(TITLE);
      }
    }
  });

  it("gives an agent the categories in the estate's settings, and nothing about its people", async () => {
    const { owner, team } = await seedEstateDocument();
    const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });

    expect(await readPage(owner.id, "/settings/estate")).toContain(owner.email);

    const page = await readPage(agent.id, "/settings/estate");

    expect(page).toContain("Finance");
    expect(page).not.toContain(owner.email);
  });

  it("leads a search saved when the files were home to the files", async () => {
    const { owner } = await seedEstateDocument();

    expect(await landOnPageAs(owner.id, "/?q=roof")).toEqual({
      status: 200,
      path: "/files?q=roof",
    });
  });

  it("sends a signed-out visitor to sign in, with the page to come back to", async () => {
    const { editor } = await seedEstateDocument();
    expect(await signInFrom("/")).toBe("/signin");

    for (const page of ["/files", "/settings/estate", editor]) {
      expect(await signInFrom(page)).toBe(`/signin?returnTo=${encodeURIComponent(page)}`);
    }
  });
});
