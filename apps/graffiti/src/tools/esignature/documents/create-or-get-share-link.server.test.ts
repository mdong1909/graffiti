import { DocumentVisibility, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { seedPendingDocument } from "../../../../db/seed/documents";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const createShareLink = async (userId: number, envelopeId: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.createShareLink",
    input: {
      envelopeId,
    },
    select: ["id", "slug", "email"],
  });

describe("envelope.createShareLink", () => {
  it("gives the owner one link per document, and the same one again", async () => {
    const { user, team } = await seedUser();
    const document = await seedPendingDocument(user, team.id, ["signer@test.graffiti.test"]);

    const first = await createShareLink(user.id, document.id);

    expect(first).toMatchObject({
      ok: true,
      data: { slug: expect.stringMatching(/.+/), email: user.email },
    });
    expect(await createShareLink(user.id, document.id)).toEqual(first);
  });

  it("answers a user outside the team as if the document didn't exist", async () => {
    const { user, team } = await seedUser();
    const { user: outsider } = await seedUser();
    const document = await seedPendingDocument(user, team.id, ["signer@test.graffiti.test"]);

    expect(refusalCodeOf(await createShareLink(outsider.id, document.id))).toBe("NOT_FOUND");
  });

  it("refuses a team member who can't see the document", async () => {
    const { user, team } = await seedUser();
    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });
    const document = await seedPendingDocument(user, team.id, ["signer@test.graffiti.test"], {
      createDocumentOptions: { visibility: DocumentVisibility.ADMIN },
    });

    expect(refusalCodeOf(await createShareLink(member.id, document.id))).toBe("NOT_FOUND");
  });
});
