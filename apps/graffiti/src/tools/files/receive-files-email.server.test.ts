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
import { findOrCreateVendor } from "../vendors/find-or-create-vendor.server";
import { receiveFilesEmail } from "./receive-files-email.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  keepFilesInMemory();
});

afterAll(async () => {
  await testDb.dispose();
});

const REFUSED = "This address only takes files from the estate's members.";
const PASSED = "mx.cloudflare.net; spf=pass; dkim=pass; dmarc=pass";
const LOGO = {
  name: "logo.png",
  body: "\u0089PNG\r\n\u001A\nlogo",
  disposition: "inline",
};

type Attached = { name: string; body: string; disposition?: string };

const send = async (
  from: string,
  attached: Array<Attached>,
  { results = PASSED, to }: { results?: string; to: string },
): Promise<ReadonlyArray<string>> => {
  const harness = createInboundTestHarness({
    routes: {
      _default: defineEmail(async (message) => await receiveFilesEmail(message)),
    },
    slug: to.split(/[+@]/)[0],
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
    "To: The estate <estate@mail.example>",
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

/** An estate that takes email, with a council member. Each has its own address, as the tests share a database. */
const seedCouncil = async () => {
  const { user: owner, team } = await seedUser();
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
  const slug = `estate-${team.id}`;
  const to = `${slug}@mail.example`;

  await db
    .update(estateGlobalSettings)
    .set({
      filesEmail: to,
    })
    .where(eq(estateGlobalSettings.id, team.estateGlobalSettingsId));

  return { owner, council, estateId: team.id, to };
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
    const { council, estateId, to } = await seedCouncil();

    const rejects = await send(
      council.email,
      [pdf("Lift contract"), LOGO, { name: "fake.pdf", body: "<script>" }, pdf("Quote")],
      { to },
    );

    expect(rejects).toEqual([]);
    expect(await listFiles(estateId)).toEqual([
      { name: "Lift contract", uploadedById: council.id },
      { name: "Quote", uploadedById: council.id },
    ]);
  });

  it("adds nothing when the same email comes again", async () => {
    const { council, estateId, to } = await seedCouncil();

    await send(council.email, [pdf("Minutes")], { to });

    expect(await send(council.email, [pdf("Minutes")], { to })).toEqual([]);
    expect(await listFiles(estateId)).toHaveLength(1);
  });

  it("refuses an email that only says it is from a member", async () => {
    const { council, estateId, to } = await seedCouncil();

    expect(
      await send(council.email, [pdf("Fake")], {
        to,
        results: "mx.cloudflare.net; spf=pass; dmarc=fail",
      }),
    ).toEqual([REFUSED]);
    expect(await listFiles(estateId)).toEqual([]);
  });

  it("refuses a stranger, someone who left and an unverified address, all with the same words", async () => {
    const { council: former, estateId, to } = await seedCouncil();
    const unverified = await seedTeamMember({ estateId, role: EstateMemberRole.COUNCIL });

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
      expect(await send(from, [pdf("Lease")], { to })).toEqual([REFUSED]);
    }

    expect(await listFiles(estateId)).toEqual([]);
  });

  it("takes files from every member, an admin and a contractor included", async () => {
    const { owner, estateId, to } = await seedCouncil();
    const vendorId = await db.transaction(
      async (tx) => await findOrCreateVendor(tx, estateId, "Lift Example"),
    );
    const contractor = await seedTeamMember({
      estateId,
      role: EstateMemberRole.CONTRACTOR,
      vendorId,
    });

    expect(await send(owner.email, [pdf("Budget")], { to: to.toUpperCase() })).toEqual([]);
    expect(await send(contractor.email, [pdf("Report")], { to })).toEqual([]);
    expect(await listFiles(estateId)).toEqual([
      { name: "Budget", uploadedById: owner.id },
      { name: "Report", uploadedById: contractor.id },
    ]);
  });

  it("refuses a member of another estate", async () => {
    const { estateId, to } = await seedCouncil();
    const { council: outsider, estateId: othersId } = await seedCouncil();

    expect(await send(outsider.email, [pdf("Lease")], { to })).toEqual([REFUSED]);
    expect(await listFiles(estateId)).toEqual([]);
    expect(await listFiles(othersId)).toEqual([]);
  });

  it("refuses all email while the estate has no address", async () => {
    const { user: owner, team } = await seedUser();

    expect(await send(owner.email, [pdf("Lease")], { to: "unset@mail.example" })).toEqual([
      "This address doesn't take email.",
    ]);
    expect(await listFiles(team.id)).toEqual([]);
  });

  it("refuses an answer to the app's own emails", async () => {
    const { council, estateId, to } = await seedCouncil();

    expect(await send(council.email, [pdf("Lease")], { to: to.replace("@", "+noreply@") })).toEqual(
      ["This address doesn't take email."],
    );
    expect(await listFiles(estateId)).toEqual([]);
  });

  it("tells a member when there is nothing to add", async () => {
    const { council, to } = await seedCouncil();

    expect(await send(council.email, [LOGO], { to })).toEqual([
      "This email has no PDFs or photos attached.",
    ]);
  });
});
