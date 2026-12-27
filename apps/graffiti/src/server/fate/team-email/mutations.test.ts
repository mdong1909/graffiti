import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { estateEmails } from "../../../../db/schema/index";
import { seedTeamEmailVerification, seedTeamMember } from "../../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { POST as verifyRoute } from "../../../../routes/api/team-email/verify";
import { callRouteAs } from "../../call-route-as";
import { runJobsInProcess } from "../../jobs/run-jobs-in-process";
import { openPageAs } from "../../open-page-as";
import { callFateAs } from "../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const findTeamEmail = async (estateId: number) =>
  await db.query.estateEmails.findFirst({
    where: eq(estateEmails.estateId, estateId),
  });

const verify = async (token: unknown) =>
  await callRouteAs(
    null,
    { pattern: "/api/team-email/verify", route: verifyRoute },
    "/api/team-email/verify",
    {
      method: "POST",
      headers: {
        origin: "http://localhost",
        "content-type": "application/json",
      },
      body: JSON.stringify({ token }),
    },
  );

const readPage = async (token: string) =>
  await (await openPageAs(null, `/team/verify/email/${token}`)).json();

describe("the link that verifies a team's email", () => {
  it("works once, for the token it was sent with, and opening its page verifies nothing", async () => {
    const { team } = await seedUser();
    const { email, token } = await seedTeamEmailVerification({
      email: seedTestEmail(),
      estateId: team.id,
    });

    expect((await verify(42)).status).toBe(400);
    expect(await (await verify(`${token}-forged`)).json()).toMatchObject({ code: "NOT_FOUND" });
    expect(await readPage(token)).toMatchObject({ state: "Pending", email });
    expect(await findTeamEmail(team.id)).toBeUndefined();

    expect((await verify(token)).status).toBe(200);
    expect(await findTeamEmail(team.id)).toMatchObject({ email });

    expect(await (await verify(token)).json()).toMatchObject({ code: "INVALID_REQUEST" });
    expect(await readPage(token)).toMatchObject({ state: "AlreadyCompleted" });
  });
});

const remove = async (userId: number, estateId: number) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "teamEmail.delete",
    input: {
      estateId,
    },
    select: ["id"],
  });

describe("teamEmail.delete", () => {
  it("takes the address off for an admin, or for the person whose address it is", async () => {
    for (const isOwnAddress of [false, true]) {
      const { user: holder } = await seedUser();
      const { user: admin, team } = await seedUser({ teamEmail: holder.email });

      expect(await findTeamEmail(team.id)).toMatchObject({ email: holder.email });
      expect(await remove(isOwnAddress ? holder.id : admin.id, team.id)).toMatchObject({
        ok: true,
      });
      expect(await findTeamEmail(team.id)).toBeUndefined();
    }
  });

  it("refuses an agent and someone from another estate", async () => {
    const { team } = await seedUser({ teamEmail: seedTestEmail() });
    const agent = await seedTeamMember({ estateId: team.id });
    const { user: outsider } = await seedUser();

    for (const { id } of [agent, outsider]) {
      expect((await remove(id, team.id)).ok).toBe(false);
    }

    expect(await findTeamEmail(team.id)).toBeDefined();
  });
});
