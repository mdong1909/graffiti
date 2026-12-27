import { DocumentStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes, estateMembers } from "../../../../db/schema/index";
import { seedPendingDocument } from "../../../../db/seed/documents";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { findMovedDocument } from "./find-moved-document.server";
import { findLastContract } from "./find-team-contract.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const find = async (userId: number, path: string) =>
  await findMovedDocument(userId, new URL(path, "http://localhost"));

const seedContract = async () => {
  const { user: owner, team } = await seedUser();
  const contract = await seedPendingDocument(owner, team.id, ["casey@vendor.test"]);

  return { owner, team, id: contract.id, fileId: contract.envelopeItems[0].fileId };
};

/** A file whose first request was refused, and that was sent again since. */
const seedSentAgain = async () => {
  const seeded = await seedContract();
  const again = await seedPendingDocument(seeded.owner, seeded.team.id, ["casey@vendor.test"]);

  await db
    .update(envelopes)
    .set({
      status: DocumentStatus.REJECTED,
      createdAt: new Date("2026-01-01"),
    })
    .where(eq(envelopes.id, seeded.id));
  await db
    .update(envelopeItems)
    .set({
      fileId: seeded.fileId,
    })
    .where(eq(envelopeItems.envelopeId, again.id));

  return { ...seeded, refusedId: seeded.id, lastId: again.id };
};

describe("findMovedDocument", () => {
  it("leads a contract's old pages to its file, and its editor to the file's", async () => {
    const { owner, id, fileId } = await seedContract();

    expect(await find(owner.id, `/esignature/${id}`)).toBe(`/files?file=${fileId}`);
    expect(await find(owner.id, `/esignature/${id}/logs`)).toBe(`/files?file=${fileId}`);
    expect(await find(owner.id, `/esignature/${id}/edit?step=addFields&x=1`)).toBe(
      `/files/${fileId}/edit?step=addFields`,
    );
  });

  it("opens the file, not its editor, for a request before the last", async () => {
    const { owner, refusedId, lastId, fileId } = await seedSentAgain();

    expect(await find(owner.id, `/esignature/${refusedId}/edit`)).toBe(`/files?file=${fileId}`);
    expect(await find(owner.id, `/esignature/${lastId}/edit`)).toBe(`/files/${fileId}/edit`);
  });

  it("tells another estate's member nothing, and sends someone with no estate home", async () => {
    const { id } = await seedContract();
    const { user: outsider } = await seedUser();
    const { team } = await seedUser();
    const former = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

    await db
      .update(estateMembers)
      .set({
        endedAt: new Date(),
      })
      .where(eq(estateMembers.userId, former.id));

    expect(await find(outsider.id, `/esignature/${id}`)).toBeNull();
    expect(await find(former.id, `/esignature/${id}`)).toBe("/");
  });

  it("leaves every other address alone", async () => {
    const { owner, id } = await seedContract();

    expect(await find(owner.id, "/esignature")).toBeNull();
    expect(await find(owner.id, `/files/${id}/edit`)).toBeNull();
    expect(await find(owner.id, `/esignature/${id}/other`)).toBeNull();
  });
});

describe("findLastContract", () => {
  it("finds a file's last request, only for its own team", async () => {
    const { team, lastId, fileId } = await seedSentAgain();
    const { team: otherTeam } = await seedUser();

    expect(await findLastContract(team.id, fileId)).toEqual({ envelopeId: lastId, fileId });
    expect(await findLastContract(otherTeam.id, fileId)).toBeUndefined();
  });
});
