import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { PDF } from "@libpdf/core";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { POST as createRoute } from "../../../../routes/api/files/envelope/create";
import { callRouteAs } from "../../../server/call-route-as";
import { callFateAs } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { getTeamSettings } from "../../../server/team/get-team-settings";

const ROUTE = "/api/files/envelope/create";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess();

  setStorageProvider({
    uploadFile: async ({ name }) => ({ key: `${crypto.randomUUID()}/${name}` }),
    getFile: async () => null,
    deleteFile: async () => {},
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const upload = async (userId: number, estateId: number, recipients: Array<unknown> = []) => {
  const pdf = PDF.create();
  const form = new FormData();

  pdf.addPage();
  form.append("estateId", String(estateId));
  form.append("payload", JSON.stringify({ title: "Lift contract", recipients }));
  form.append(
    "file",
    new File([new Uint8Array(await pdf.save())], "lift.pdf", { type: "application/pdf" }),
  );

  const response = await callRouteAs(userId, { pattern: ROUTE, route: createRoute }, ROUTE, {
    method: "POST",
    headers: {
      origin: "http://localhost",
    },
    body: form,
  });
  const { id } = z.object({ id: z.string() }).parse(await response.json());

  return assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, id),
      with: {
        documentMeta: true,
        recipients: true,
      },
    }),
    "envelope",
  );
};

const updateSettings = async (userId: number, estateId: number, data: unknown) => {
  expect(
    await callFateAs(userId, {
      kind: "mutation",
      name: "team.updateSettings",
      input: {
        estateId,
        data,
      },
      select: ["id"],
    }),
  ).toMatchObject({ ok: true });
};

describe("a new document", () => {
  it("takes its time zone and date format from the settings an admin saved", async () => {
    const { user: owner, team } = await seedUser();

    await updateSettings(owner.id, team.id, {
      documentTimezone: "Europe/London",
      documentDateFormat: "MM/dd/yyyy",
      includeSenderDetails: false,
    });

    expect(await getTeamSettings({ userId: owner.id, estateId: team.id })).toMatchObject({
      includeSenderDetails: false,
      includeSigningCertificate: true,
    });
    expect((await upload(owner.id, team.id)).documentMeta).toMatchObject({
      timezone: "Europe/London",
      dateFormat: "MM/dd/yyyy",
    });
  });

  it("gets the estate's default recipients beside its own", async () => {
    const { user: owner, team } = await seedUser();
    const member = await seedTeamMember({ estateId: team.id, name: "Copied Agent" });

    await updateSettings(owner.id, team.id, {
      defaultRecipients: [{ email: member.email, name: "Copied Agent", role: RecipientRole.CC }],
    });

    const { recipients } = await upload(owner.id, team.id, [
      { email: "vendor@test.graffiti.test", name: "Vendor", role: RecipientRole.SIGNER },
    ]);

    expect(new Map(recipients.map(({ email, role }) => [email, role]))).toEqual(
      new Map([
        ["vendor@test.graffiti.test", RecipientRole.SIGNER],
        [member.email, RecipientRole.CC],
      ]),
    );
  });
});
