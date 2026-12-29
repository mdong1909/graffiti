import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { defineEmail } from "void/email";
import { createInboundTestHarness } from "void/email/testing";

import { db } from "../../../db/client";
import { estateGlobalSettings, estateMembers, files, users } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { keepFilesInMemory } from "../../server/upload/keep-files-in-memory";
import { receiveFilesEmail } from "./receive-files-email.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  keepFilesInMemory();
});

afterAll(async () => {
  await testDb.dispose();
});

const REFUSED = "This address only takes files from the people the estate has picked.";
const PASSED = "mx.cloudflare.net; spf=pass; dkim=pass; dmarc=pass";
const ESTATE_EMAIL = "harbour-view@mail.example";
const LOGO = {
  name: "logo.png",
  body: "\u0089PNG\r\n\u001A\nlogo",
  disposition: "inline",
};

type Attached = { name: string; body: string; disposition?: string };

const send = async (
  from: string,
  attached: Array<Attached>,
  { results = PASSED, to = ESTATE_EMAIL }: { results?: string; to?: string } = {},
): Promise<ReadonlyArray<string>> => {
  const harness = createInboundTestHarness({
    routes: {
      _default: defineEmail(async (message) => await receiveFilesEmail(message, ESTATE_EMAIL)),
    },
    slug: "harbour-view",
  });

  const { handler } = await harness.deliver({
    from: "bounce@mailer.example",
    to,
    raw: writeEmail(from, attached, results),
  });

  expect(handler).toBe("_default");

  return harness.rejects;
};

const writeEmail = (from: string, attached: Array<Attached>, results: string) =>
  [
    `Authentication-Results: ${results}`,
    `From: Member <${from}>`,
    "To: harbour-view@mail.example",
    "Subject: Fwd: Lift contract",
    "MIME-Version: 1.0",
    'Content-Type: multipart/mixed; boundary="part"',
    "",
    "--part",
    "Content-Type: text/plain",
    "",
    "See attached.",
    ...attached.flatMap(({ name, body, disposition = "attachment" }) => [
      "--part",
      "Content-Type: application/octet-stream",
      `Content-Disposition: ${disposition}; filename="${name}"`,
      "Content-Transfer-Encoding: base64",
      "",
      btoa(body),
    ]),
    "--part--",
    "",
  ].join("\r\n");

const pdf = (name: string) => ({ name: `${name}.pdf`, body: `%PDF-1.7 ${name}` });

const seedCouncil = async () => {
  const { team } = await seedUser();
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

  await pickSenders(team.estateGlobalSettingsId, [council.id]);

  return { council, estateId: team.id, settingsId: team.estateGlobalSettingsId };
};

const pickSenders = async (settingsId: string, fileEmailSenderIds: Array<number>) => {
  await db
    .update(estateGlobalSettings)
    .set({
      fileEmailSenderIds,
    })
    .where(eq(estateGlobalSettings.id, settingsId));
};

const listFiles = async (estateId: number) =>
  await db
    .select({
      name: files.name,
      uploadedById: files.uploadedById,
    })
    .from(files)
    .where(eq(files.estateId, estateId))
    .orderBy(files.name);

describe("receiveFilesEmail", () => {
  it("adds a member's PDFs as theirs, and leaves out logos and what isn't a PDF or photo", async () => {
    const { council, estateId } = await seedCouncil();

    const rejects = await send(council.email, [
      pdf("Lift contract"),
      LOGO,
      { name: "fake.pdf", body: "<script>" },
      pdf("Quote"),
    ]);

    expect(rejects).toEqual([]);
    expect(await listFiles(estateId)).toEqual([
      { name: "Lift contract", uploadedById: council.id },
      { name: "Quote", uploadedById: council.id },
    ]);
  });

  it("adds nothing when the same email comes again", async () => {
    const { council, estateId } = await seedCouncil();

    await send(council.email, [pdf("Minutes")]);

    expect(await send(council.email, [pdf("Minutes")])).toEqual([]);
    expect(await listFiles(estateId)).toHaveLength(1);
  });

  it("refuses an email that only says it is from a member", async () => {
    const { council, estateId } = await seedCouncil();

    expect(
      await send(council.email, [pdf("Fake")], {
        results: "mx.cloudflare.net; spf=pass; dmarc=fail",
      }),
    ).toEqual([REFUSED]);
    expect(await listFiles(estateId)).toEqual([]);
  });

  it("refuses a stranger, someone who left and an unverified address, all with the same words", async () => {
    const { council: former, estateId, settingsId } = await seedCouncil();
    const unverified = await seedTeamMember({ estateId, role: EstateMemberRole.COUNCIL });

    await pickSenders(settingsId, [former.id, unverified.id]);
    await db
      .update(estateMembers)
      .set({
        endedAt: new Date("2026-01-01"),
      })
      .where(eq(estateMembers.userId, former.id));
    await db
      .update(users)
      .set({
        emailVerified: false,
      })
      .where(eq(users.id, unverified.id));

    for (const from of ["stranger@example.com", former.email, unverified.email]) {
      expect(await send(from, [pdf("Lease")])).toEqual([REFUSED]);
    }

    expect(await listFiles(estateId)).toEqual([]);
  });

  it("refuses a member nobody picked, even an admin", async () => {
    const { user: owner, team } = await seedUser();

    expect(await send(owner.email, [pdf("Lease")])).toEqual([REFUSED]);
    expect(await listFiles(team.id)).toEqual([]);
  });

  it("refuses an answer to the app's own emails", async () => {
    const { council, estateId } = await seedCouncil();

    expect(
      await send(council.email, [pdf("Lease")], { to: "harbour-view+noreply@mail.example" }),
    ).toEqual(["This address doesn't take email."]);
    expect(await listFiles(estateId)).toEqual([]);
  });

  it("tells a member when there is nothing to add", async () => {
    const { council } = await seedCouncil();

    expect(await send(council.email, [LOGO])).toEqual([
      "This email has no PDFs or photos attached.",
    ]);
  });
});
