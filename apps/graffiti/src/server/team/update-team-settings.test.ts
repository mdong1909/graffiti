import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { estateGlobalSettings } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../fate/call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const pickSenders = async (userId: number, estateId: number, fileEmailSenderIds: Array<number>) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "team.updateSettings",
    input: {
      estateId,
      data: {
        fileEmailSenderIds,
      },
    },
    select: ["id"],
  });

const findSenders = async (settingsId: string) =>
  (
    await db.query.estateGlobalSettings.findFirst({
      where: eq(estateGlobalSettings.id, settingsId),
    })
  )?.fileEmailSenderIds;

describe("who may email files", () => {
  it("is picked by an admin, from the estate's members only", async () => {
    const { user: owner, team } = await seedUser();
    const member = await seedTeamMember({ estateId: team.id });
    const outsider = await seedUser();

    expect(await pickSenders(owner.id, team.id, [member.id, member.id])).toMatchObject({
      ok: true,
    });
    expect(await findSenders(team.estateGlobalSettingsId)).toEqual([member.id]);

    const withOutsider = await pickSenders(owner.id, team.id, [member.id, outsider.user.id]);
    const byMember = await pickSenders(member.id, team.id, []);

    expect(refusalCodeOf(withOutsider)).toBe("INVALID_REQUEST");
    expect(byMember).toMatchObject({ ok: false });
    expect(await findSenders(team.estateGlobalSettingsId)).toEqual([member.id]);

    expect(await pickSenders(owner.id, team.id, [])).toMatchObject({ ok: true });
    expect(await findSenders(team.estateGlobalSettingsId)).toEqual([]);
  });
});
