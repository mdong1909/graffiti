import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopeAttachments } from "../../../../db/schema/index";
import { seedBlankDocument } from "../../../../db/seed/documents";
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

const createAttachment = async (userId: number, teamId: number, envelopeId: string, url: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelopeAttachment.create",
    input: {
      teamId,
      envelopeId,
      data: {
        label: "Terms",
        data: url,
      },
    },
    select: ["id"],
  });

const findAttachments = async (envelopeId: string) =>
  await db.query.envelopeAttachments.findMany({
    where: eq(envelopeAttachments.envelopeId, envelopeId),
  });

describe("envelope attachments", () => {
  // The signing page renders them as links.
  it("take only http and https URLs", async () => {
    const { user, team } = await seedUser();
    const { id } = await seedBlankDocument(user, team.id);

    for (const url of [
      "javascript:alert(document.cookie)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
    ]) {
      expect(refusalCodeOf(await createAttachment(user.id, team.id, id, url))).toBe(
        "VALIDATION_ERROR",
      );
    }

    expect(await createAttachment(user.id, team.id, id, "https://example.com/a.pdf")).toMatchObject(
      { ok: true },
    );
    expect(await findAttachments(id)).toMatchObject([{ data: "https://example.com/a.pdf" }]);
  });

  it("can be read but not added or deleted by a council member", async () => {
    const { user: owner, team } = await seedUser();
    const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
    const { id } = await seedBlankDocument(owner, team.id);

    await createAttachment(owner.id, team.id, id, "https://example.com/original");

    const before = await findAttachments(id);

    const read = async (userId: number) =>
      await callFateAs(userId, {
        kind: "query",
        name: "envelope",
        args: {
          teamUrl: team.url,
          id,
        },
        select: ["id", "attachments.data"],
      });

    expect(JSON.stringify(await read(owner.id))).toContain("https://example.com/original");
    expect(JSON.stringify(await read(council.id))).toContain("https://example.com/original");

    const deleted = await callFateAs(council.id, {
      kind: "mutation",
      name: "envelopeAttachment.delete",
      input: {
        teamId: team.id,
        id: before[0].id,
      },
      select: ["id"],
    });

    expect(refusalCodeOf(deleted)).toBe("UNAUTHORIZED");
    expect(
      refusalCodeOf(await createAttachment(council.id, team.id, id, "https://example.com/new")),
    ).toBe("UNAUTHORIZED");
    expect(await findAttachments(id)).toEqual(before);
  });
});
