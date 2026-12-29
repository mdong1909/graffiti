import { EstateMemberInviteStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import { estateMemberInvites, estateMembers, files, users } from "../../../db/schema/index";
import { seedFile } from "../../../db/seed/files";
import { seedInvite, seedTeamMember } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { assertFound } from "../../../db/seed/utils";
import { createTestDb } from "../../../db/testing/test-db";
import { callAuth, cookieOf, sessionEmailOf } from "../../server/auth/call-auth";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { acceptTeamInvitation } from "../../server/team/accept-team-invitation";
import { registerFromInvite } from "../../server/team/register-from-invite";
import { createVendor } from "./change-vendor.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const addVendor = async (adminId: number, name: string) =>
  await createVendor(adminId, { name, uen: null, categoryIds: [], contacts: [] });

const seedEstate = async () => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const estateId = team.id;
  const vendorId = await addVendor(admin.id, "Example Consultants");

  return {
    admin,
    estateId,
    vendorId,
    council: await seedTeamMember({ estateId, role: EstateMemberRole.COUNCIL }),
    contractor: await seedTeamMember({
      estateId,
      name: "Casey Example",
      role: EstateMemberRole.CONTRACTOR,
      vendorId,
    }),
  };
};

const mutate = async (userId: number, name: string, input: unknown, select = ["id"]) =>
  await callFateAs(userId, { kind: "mutation", name, input, select });

const succeed = async (userId: number, name: string, input: unknown, select?: Array<string>) => {
  const result = await mutate(userId, name, input, select);

  expect(result).toMatchObject({ ok: true });

  return result.ok ? result.data : null;
};

const refuseCode = async (userId: number, name: string, input: unknown) =>
  refusalCodeOf(await mutate(userId, name, input));

const openIssue = async (userId: number, title: string) =>
  z.object({ id: z.string() }).parse(await succeed(userId, "issue.create", { title })).id;

const invite = async (adminId: number, vendorId: string, email: string) =>
  await succeed(adminId, "vendor.invite", { id: vendorId, emails: [email] });

const findInvite = async (email: string) =>
  await db.query.estateMemberInvites.findFirst({
    where: and(
      eq(estateMemberInvites.email, email.toLowerCase()),
      eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
    ),
    orderBy: desc(estateMemberInvites.createdAt),
  });

const tokenFor = async (email: string) => assertFound(await findInvite(email), "invite").token;

const accept = async (email: string) =>
  await acceptTeamInvitation({ token: await tokenFor(email) });

const register = async (email: string) =>
  await registerFromInvite({
    token: await tokenFor(email),
    name: "New Example",
    password: "Password123#",
    whatsappNumber: "+6500000001",
  });

const findMember = async (userId: number) =>
  await db.query.estateMembers.findFirst({ where: eq(estateMembers.userId, userId) });

const isSwitchedOff = async (userId: number) =>
  (await db.query.users.findFirst({ where: eq(users.id, userId) }))?.banned;

const canOpenIssue = async (userId: number, id: string) => {
  const result = await callFateAs(userId, {
    kind: "byId",
    type: "Issue",
    ids: [id],
    select: ["id"],
  });

  return result.ok && JSON.stringify(result.data).includes(id);
};

const canOpenFile = async (userId: number, id: string) => {
  const result = await callFateAs(userId, {
    kind: "byId",
    type: "File",
    ids: [id],
    select: ["id"],
  });

  return result.ok && JSON.stringify(result.data).includes(id);
};

const ZAccess = z.object({
  access: z
    .object({
      people: z.array(z.object({ email: z.string() })),
      invites: z.array(z.object({ email: z.string(), isExpired: z.boolean() })),
      pastIssues: z.array(z.object({ id: z.string(), newCommentCount: z.number() })),
    })
    .nullable(),
});

const readAccess = async (userId: number, vendorId: string) => {
  const result = await callFateAs(userId, {
    kind: "byId",
    type: "Vendor",
    ids: [vendorId],
    select: ["access"],
  });

  return z.array(ZAccess).parse(result.ok ? result.data : result.error)[0].access;
};

describe("inviting a vendor's people", () => {
  it("makes whoever registers a contractor of that vendor, and nothing else", async () => {
    const { admin, estateId, vendorId } = await seedEstate();
    const email = seedTestEmail();

    await invite(admin.id, vendorId, email);

    expect(await readAccess(admin.id, vendorId)).toMatchObject({
      invites: [{ email, isExpired: false }],
    });
    expect(await findMember((await register(email)).id)).toMatchObject({
      estateId,
      vendorId,
      role: EstateMemberRole.CONTRACTOR,
      isAdmin: false,
    });
  });

  it("is only for admins, who alone see who has access", async () => {
    const { admin, council, contractor, vendorId } = await seedEstate();
    const elsewhere = await seedEstate();
    const input = { id: vendorId, emails: [seedTestEmail()] };

    for (const { id } of [council, contractor]) {
      expect(await refuseCode(id, "vendor.invite", input)).toBe("UNAUTHORIZED");
      expect(await refuseCode(id, "vendor.endAccess", { id: vendorId })).toBe("UNAUTHORIZED");
    }

    expect(await refuseCode(elsewhere.admin.id, "vendor.invite", input)).toBe("NOT_FOUND");
    expect(await refuseCode(elsewhere.admin.id, "vendor.endAccess", { id: vendorId })).toBe(
      "NOT_FOUND",
    );
    expect(await readAccess(council.id, vendorId)).toBeNull();
    expect((await readAccess(admin.id, vendorId))?.people).toHaveLength(1);
  });

  it("refuses the estate's own people, past ones too, and whoever has access already", async () => {
    const { admin, council, contractor, estateId, vendorId } = await seedEstate();
    const former = await seedTeamMember({ estateId, role: EstateMemberRole.AGENT });
    const otherId = await addVendor(admin.id, "Other Example");

    await succeed(admin.id, "adminUser.disable", { id: former.id });

    for (const [id, email] of [
      [vendorId, council.email],
      [vendorId, former.email],
      [vendorId, contractor.email],
      [otherId, contractor.email.toUpperCase()],
    ]) {
      expect(await refuseCode(admin.id, "vendor.invite", { id, emails: [email] })).toBe(
        "INVALID_REQUEST",
      );
      expect(await findInvite(email)).toBeUndefined();
    }
  });
});

describe("ending a vendor's access", () => {
  it("signs its people out, withdraws invites and hides every issue, theirs too", async () => {
    const { admin, council, contractor, estateId, vendorId } = await seedEstate();
    const invited = seedTestEmail();
    const theirs = await openIssue(contractor.id, "Weekly updates");
    const shared = await openIssue(council.id, "Lobby tiles");
    const cookie = cookieOf(
      await callAuth("/sign-in/email", {
        body: { email: contractor.email, password: "password" },
      }),
    );

    await succeed(council.id, "issue.share", { id: shared, vendorId });
    await invite(admin.id, vendorId, invited);

    const token = await tokenFor(invited);

    expect(await sessionEmailOf(cookie)).toBe(contractor.email);
    await succeed(admin.id, "vendor.endAccess", { id: vendorId });

    expect(await sessionEmailOf(cookie)).toBeNull();
    expect(await isSwitchedOff(contractor.id)).toBe(true);
    await expect(
      registerFromInvite({
        token,
        name: "Late",
        password: "Password123#",
        whatsappNumber: "+6500000001",
      }),
    ).rejects.toThrow();
    expect(await readAccess(admin.id, vendorId)).toMatchObject({
      people: [],
      invites: [],
      pastIssues: [{ id: shared }, { id: theirs }],
    });

    // What they opened stays, with whoever gets new ones.
    expect(await canOpenIssue(council.id, theirs)).toBe(true);
    expect(
      (
        await db.query.issues.findFirst({
          where: (issue) => and(eq(issue.id, theirs), eq(issue.estateId, estateId)),
        })
      )?.ownerId,
    ).not.toBe(contractor.id);
  });

  it("hides what was shared with someone who was only invited", async () => {
    const { admin, council } = await seedEstate();
    const vendorId = await addVendor(admin.id, "Late Example");
    const id = await openIssue(council.id, "Lobby tiles");

    await invite(admin.id, vendorId, seedTestEmail());
    await succeed(council.id, "issue.share", { id, vendorId });
    await succeed(admin.id, "vendor.endAccess", { id: vendorId });

    expect(await readAccess(admin.id, vendorId)).toMatchObject({
      invites: [],
      pastIssues: [{ id }],
    });
  });

  it("happens when it is archived, which then takes an admin", async () => {
    const { admin, council, contractor, vendorId } = await seedEstate();
    const input = { id: vendorId, isArchived: true };

    expect(await refuseCode(council.id, "vendor.setArchived", input)).toBe("INVALID_REQUEST");
    expect(await isSwitchedOff(contractor.id)).toBeFalsy();

    await succeed(admin.id, "vendor.setArchived", input);

    expect(await isSwitchedOff(contractor.id)).toBe(true);
    expect(
      await refuseCode(admin.id, "vendor.invite", { id: vendorId, emails: [contractor.email] }),
    ).toBe("INVALID_REQUEST");
  });

  it("happens when its last person is removed, but not while a colleague stays", async () => {
    const { admin, council, contractor, estateId, vendorId } = await seedEstate();
    const colleague = await seedTeamMember({
      estateId,
      role: EstateMemberRole.CONTRACTOR,
      vendorId,
    });
    const id = await openIssue(council.id, "Lobby tiles");

    await succeed(council.id, "issue.share", { id, vendorId });
    await succeed(admin.id, "adminUser.disable", { id: colleague.id });
    expect(await canOpenIssue(contractor.id, id)).toBe(true);

    await succeed(admin.id, "adminUser.disable", { id: contractor.id });
    expect(await readAccess(admin.id, vendorId)).toMatchObject({ pastIssues: [{ id }] });
  });
});

describe("hiring a vendor again", () => {
  it("gives the invited their account back, with the vendor's files and none of its issues", async () => {
    const { admin, council, contractor, estateId, vendorId } = await seedEstate();
    const other = await seedTeamMember({ estateId, role: EstateMemberRole.CONTRACTOR, vendorId });
    const id = await openIssue(contractor.id, "Weekly updates");
    const { id: fileId } = await seedFile({ estateId, name: "Inspection report" });

    await db.update(files).set({ uploadedByVendorId: vendorId }).where(eq(files.id, fileId));
    await succeed(council.id, "issue.comment", { id, text: "Read by them", fileIds: [] });
    await succeed(admin.id, "vendor.endAccess", { id: vendorId });
    await succeed(council.id, "issue.comment", { id, text: "Between us", fileIds: [] });

    await invite(admin.id, vendorId, contractor.email);
    // Being invited alone gives nothing back.
    expect(await isSwitchedOff(contractor.id)).toBe(true);
    await accept(contractor.email);

    const newcomerEmail = seedTestEmail();

    await invite(admin.id, vendorId, newcomerEmail);

    const newcomer = await register(newcomerEmail);

    expect(await isSwitchedOff(contractor.id)).toBe(false);
    expect(await isSwitchedOff(other.id)).toBe(true);

    for (const userId of [contractor.id, newcomer.id]) {
      expect(await canOpenFile(userId, fileId)).toBe(true);
      expect(await canOpenIssue(userId, id)).toBe(false);
    }

    expect(await readAccess(admin.id, vendorId)).toMatchObject({
      pastIssues: [{ id, newCommentCount: 1 }],
    });

    await succeed(admin.id, "vendor.shareAgain", { id: vendorId, issueIds: [id] });

    expect(await canOpenIssue(newcomer.id, id)).toBe(true);
    expect(await readAccess(admin.id, vendorId)).toMatchObject({ pastIssues: [] });
  });

  it("shows nothing of the first vendor to someone who moves to another", async () => {
    const { admin, council, contractor, estateId, vendorId } = await seedEstate();
    const nextId = await addVendor(admin.id, "Next Example");
    const colleague = await seedTeamMember({
      estateId,
      role: EstateMemberRole.CONTRACTOR,
      vendorId,
    });
    const id = await openIssue(council.id, "Lobby tiles");
    const { id: fileId } = await seedFile({ estateId, name: "Inspection report" });

    await db
      .update(files)
      .set({ uploadedByVendorId: vendorId, uploadedById: contractor.id })
      .where(eq(files.id, fileId));
    await succeed(council.id, "issue.share", { id, vendorId });
    await succeed(admin.id, "adminUser.disable", { id: contractor.id });
    await invite(admin.id, nextId, contractor.email);
    await accept(contractor.email);

    expect(await findMember(contractor.id)).toMatchObject({ vendorId: nextId, endedAt: null });
    expect(await canOpenIssue(colleague.id, id)).toBe(true);
    expect(await canOpenIssue(contractor.id, id)).toBe(false);
    expect(await canOpenFile(contractor.id, fileId)).toBe(false);
  });

  it.each(["another invite", "the same one sent again"])(
    "hides what was shared before an invite expired, after %s",
    async (how) => {
      const { admin, council, estateId } = await seedEstate();
      const vendorId = await addVendor(admin.id, "Late Example");
      const [first, second] = [seedTestEmail(), seedTestEmail()];
      const id = await openIssue(council.id, "Lobby tiles");

      await invite(admin.id, vendorId, first);
      await succeed(council.id, "issue.share", { id, vendorId });

      const { id: invitationId } = assertFound(await findInvite(first), "invite");
      const resend = async () =>
        await succeed(admin.id, "team.resendInvite", { estateId, invitationId });

      // One that still works keeps what was shared.
      await resend();
      expect(await readAccess(admin.id, vendorId)).toMatchObject({ pastIssues: [] });

      await db
        .update(estateMemberInvites)
        .set({ expiresAt: new Date("2020-01-01") })
        .where(eq(estateMemberInvites.id, invitationId));

      const isAnother = how === "another invite";

      await (isAnother ? invite(admin.id, vendorId, second) : resend());

      const { id: userId } = await register(isAnother ? second : first);

      expect(await canOpenIssue(userId, id)).toBe(false);
    },
  );

  it("never happens by switching the account on, nor by an invite to join the estate", async () => {
    const { admin, contractor, estateId, vendorId } = await seedEstate();

    await succeed(admin.id, "vendor.endAccess", { id: vendorId });

    expect(await refuseCode(admin.id, "adminUser.enable", { id: contractor.id })).toBe(
      "INVALID_REQUEST",
    );
    expect(
      await refuseCode(admin.id, "team.inviteMembers", {
        estateId,
        invitations: [{ email: contractor.email, role: EstateMemberRole.COUNCIL, isAdmin: false }],
      }),
    ).toBe("INVALID_REQUEST");

    const { token } = await seedInvite({ email: contractor.email, estateId });

    await expect(acceptTeamInvitation({ token })).rejects.toMatchObject({
      code: "ACCOUNT_DISABLED",
    });
    expect(await isSwitchedOff(contractor.id)).toBe(true);
  });
});
