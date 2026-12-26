import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { DocumentStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../db/client";
import { envelopes, teamMembers } from "../../db/schema/index";
import { seedDraftDocument, seedPendingDocument } from "../../db/seed/documents";
import { seedTeamMember } from "../../db/seed/teams";
import { seedUser } from "../../db/seed/users";
import { createTestDb } from "../../db/testing/test-db";
import { GET as getCertificate } from "../../routes/api/files/envelope/[envelopeId]/certificate.pdf";
import { GET as downloadItem } from "../../routes/api/files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/download";
import { POST as replacePdf } from "../../routes/api/files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/replace-pdf";
import { POST as createEnvelope } from "../../routes/api/files/envelope/create";
import { callRouteAs } from "./call-route-as";
import { callFateAs, refusalCodeOf } from "./fate/call-fate-as";
import { runJobsInProcess } from "./jobs/run-jobs-in-process";

const VENDOR = "vendor@test.graffiti.test";
const PDF = "%PDF-stored";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });

  setStorageProvider({
    uploadFile: async () => ({ key: "unused" }),
    getFile: async () => new TextEncoder().encode(PDF),
    deleteFile: async () => {},
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const seedEstate = async (role: TeamMemberRole, isAdmin = false) => {
  const { user: owner, team } = await seedUser();
  const member = await seedTeamMember({ teamId: team.id, role, isAdmin });

  return {
    owner,
    team,
    member,
    pending: await seedPendingDocument(owner, team.id, [VENDOR, member]),
    draft: await seedDraftDocument(owner, team.id, [VENDOR]),
  };
};

type Estate = Awaited<ReturnType<typeof seedEstate>>;

const mutate = async (userId: number, name: string, input: unknown) =>
  await callFateAs(userId, {
    kind: "mutation",
    name,
    input,
    select: ["id"],
  });

const documentMutations = ({ team, pending, draft }: Estate) => {
  const target = {
    teamId: team.id,
    envelopeId: draft.id,
  };

  return [
    { name: "envelope.update", input: { ...target, data: { title: "Taken over" } } },
    { name: "envelope.setRecipients", input: { ...target, recipients: [] } },
    { name: "envelope.setFields", input: { ...target, fields: [] } },
    { name: "envelope.distribute", input: target },
    {
      name: "envelope.duplicate",
      input: { ...target, includeRecipients: true, includeFields: true },
    },
    { name: "envelope.cancel", input: { ...target, envelopeId: pending.id } },
    {
      name: "envelope.redistribute",
      input: { ...target, envelopeId: pending.id, recipients: [pending.recipients[0].id] },
    },
    { name: "envelope.delete", input: { teamId: team.id, id: `${team.id}:${draft.id}` } },
    { name: "envelope.bulkCancel", input: { teamId: team.id, envelopeIds: [pending.id] } },
    { name: "category.create", input: { name: "Planted", description: "Planted" } },
  ];
};

const estateMutations = ({ team, owner }: Estate) => [
  { name: "team.update", input: { teamId: team.id, data: { name: "Taken over" } } },
  {
    name: "team.updateSettings",
    input: { teamId: team.id, data: { includeSigningCertificate: false } },
  },
  {
    name: "teamEmail.sendVerification",
    input: { teamId: team.id, name: "Estate", email: VENDOR },
  },
  { name: "adminUser.update", input: { id: owner.id, name: "Taken over" } },
  { name: "adminUser.disable", input: { id: owner.id } },
];

const expectMutationsRefused = async (
  userId: number,
  mutations: Array<{ name: string; input: unknown }>,
) => {
  for (const { name, input } of mutations) {
    expect(refusalCodeOf(await mutate(userId, name, input)), name).toBe("UNAUTHORIZED");
  }
};

const expectDocumentsUntouched = async ({ team, pending, draft }: Estate) => {
  const stored = await db.query.envelopes.findMany({
    where: eq(envelopes.teamId, team.id),
    columns: {
      id: true,
      title: true,
      status: true,
      deletedAt: true,
    },
  });

  expect(new Map(stored.map(({ id, ...envelope }) => [id, envelope]))).toEqual(
    new Map([
      [pending.id, { title: pending.title, status: DocumentStatus.PENDING, deletedAt: null }],
      [draft.id, { title: draft.title, status: DocumentStatus.DRAFT, deletedAt: null }],
    ]),
  );
};

const uploadForm = (teamId: number, fields: Record<string, string> = {}) => {
  const form = new FormData();

  form.append("teamId", String(teamId));
  form.append("file", new File([PDF], "example.pdf", { type: "application/pdf" }));

  for (const [name, value] of Object.entries(fields)) {
    form.append(name, value);
  }

  return form;
};

const post = (body: FormData) => ({
  method: "POST",
  headers: {
    origin: "http://localhost",
  },
  body,
});

/** The status each document route answers with, the ones that write first. */
const callDocumentRoutes = async (userId: number, { team, draft }: Estate) => {
  const document = `/api/files/envelope/${draft.id}`;
  const item = `${document}/envelopeItem/${draft.envelopeItems[0].id}`;
  const create = await callRouteAs(
    userId,
    { pattern: "/api/files/envelope/create", route: createEnvelope },
    "/api/files/envelope/create",
    post(uploadForm(team.id, { payload: JSON.stringify({ title: "Planted" }) })),
  );
  const replace = await callRouteAs(
    userId,
    {
      pattern: "/api/files/envelope/:envelopeId/envelopeItem/:envelopeItemId/replace-pdf",
      route: replacePdf,
    },
    `${item}/replace-pdf`,
    post(uploadForm(team.id)),
  );
  const certificate = await callRouteAs(
    userId,
    { pattern: "/api/files/envelope/:envelopeId/certificate.pdf", route: getCertificate },
    `${document}/certificate.pdf?teamId=${team.id}`,
  );
  const download = await callRouteAs(
    userId,
    {
      pattern: "/api/files/envelope/:envelopeId/envelopeItem/:envelopeItemId/download",
      route: downloadItem,
    },
    `${item}/download`,
  );

  return {
    writes: [create.status, replace.status],
    reads: [certificate.status, download.status],
  };
};

describe("a council member", () => {
  it("reads every document and changes none of them", async () => {
    const estate = await seedEstate(TeamMemberRole.COUNCIL);
    const { member, draft } = estate;

    expect(
      await callFateAs(member.id, {
        kind: "query",
        name: "envelope",
        args: { id: draft.id },
        select: ["title"],
      }),
    ).toMatchObject({ ok: true, data: { title: draft.title } });

    await expectMutationsRefused(member.id, [
      ...documentMutations(estate),
      ...estateMutations(estate),
    ]);

    expect(await callDocumentRoutes(member.id, estate)).toEqual({
      writes: [404, 401],
      // They may read it, and an unfinished document has no certificate yet.
      reads: [400, 200],
    });
    await expectDocumentsUntouched(estate);
  });

  it("gets their own signing link and nobody else's", async () => {
    const { member, pending } = await seedEstate(TeamMemberRole.COUNCIL);
    const own = pending.recipients.find(({ email }) => email === member.email);

    const result = await callFateAs(member.id, {
      kind: "query",
      name: "envelope",
      args: { id: pending.id },
      select: ["recipients.email", "recipients.token"],
    });
    const answer = JSON.stringify(result);

    expect(own?.token).toBeTruthy();
    expect(answer).toContain(`"${own?.token}"`);
    expect(answer).toContain(VENDOR);

    for (const { email, token } of pending.recipients) {
      if (email !== member.email) {
        expect(answer).not.toContain(token);
      }
    }
  });

  it("may hide their copy of what they sign, which leaves the document alone", async () => {
    const estate = await seedEstate(TeamMemberRole.COUNCIL);
    const { member, team, pending } = estate;

    expect(
      await mutate(member.id, "envelope.delete", {
        teamId: team.id,
        id: `${team.id}:${pending.id}`,
      }),
    ).toMatchObject({ ok: true });
    await expectDocumentsUntouched(estate);
  });
});

describe("an agent", () => {
  it("changes documents but does not run the estate", async () => {
    const estate = await seedEstate(TeamMemberRole.AGENT);
    const { member, team, draft, pending } = estate;

    await expectMutationsRefused(member.id, estateMutations(estate));

    expect(
      refusalCodeOf(
        await callFateAs(member.id, {
          kind: "query",
          name: "adminUsers",
          args: {},
          select: ["count"],
        }),
      ),
    ).toBe("UNAUTHORIZED");

    expect(
      await mutate(member.id, "envelope.update", {
        teamId: team.id,
        envelopeId: draft.id,
        data: { title: "Renamed by the agent" },
      }),
    ).toMatchObject({ ok: true });
    expect(
      await mutate(member.id, "envelope.cancel", { teamId: team.id, envelopeId: pending.id }),
    ).toMatchObject({ ok: true });
  });
});

describe("a council member who is an admin", () => {
  it("changes documents and categories, and runs the estate", async () => {
    const estate = await seedEstate(TeamMemberRole.COUNCIL, true);
    const { member, team, draft, pending } = estate;

    for (const { name, input } of [
      {
        name: "envelope.update",
        input: { teamId: team.id, envelopeId: draft.id, data: { title: "Renamed by the chair" } },
      },
      { name: "envelope.cancel", input: { teamId: team.id, envelopeId: pending.id } },
      { name: "category.create", input: { name: "Parking", description: "Season parking" } },
      { name: "team.update", input: { teamId: team.id, data: { name: "Harbour View" } } },
    ]) {
      expect(await mutate(member.id, name, input), name).toMatchObject({ ok: true });
    }
  });
});

describe("a session still open after the membership ended", () => {
  it.each([
    { role: TeamMemberRole.AGENT, isAdmin: false },
    { role: TeamMemberRole.COUNCIL, isAdmin: false },
    { role: TeamMemberRole.AGENT, isAdmin: true },
  ])("does nothing for $role, admin $isAdmin", async ({ role, isAdmin }) => {
    const estate = await seedEstate(role, isAdmin);
    const { team, member, draft } = estate;

    await db
      .update(teamMembers)
      .set({
        endedAt: new Date(),
      })
      .where(eq(teamMembers.userId, member.id));

    await expectMutationsRefused(member.id, [
      ...documentMutations(estate),
      ...estateMutations(estate),
    ]);

    for (const { name, args, select } of [
      { name: "files", args: {}, select: ["categories.name"] },
      { name: "envelope", args: { id: draft.id }, select: ["title"] },
      { name: "people", args: {}, select: ["people.name"] },
      { name: "person", args: { id: String(member.id) }, select: ["name"] },
      { name: "teamMembers", args: { teamId: team.id }, select: ["count"] },
      { name: "adminUsers", args: {}, select: ["count"] },
    ]) {
      const result = await callFateAs(member.id, { kind: "query", name, args, select });

      expect(refusalCodeOf(result), name).toBe("UNAUTHORIZED");
    }

    const { writes, reads } = await callDocumentRoutes(member.id, estate);

    for (const status of [...writes, ...reads]) {
      expect(status).toBeGreaterThanOrEqual(400);
      expect(status).toBeLessThan(500);
    }

    await expectDocumentsUntouched(estate);
  });
});
