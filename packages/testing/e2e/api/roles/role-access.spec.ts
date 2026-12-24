import { db } from "@db/client";
import { envelopes, teamMembers } from "@db/schema/index";
import { seedCompletedDocument, seedDraftDocument, seedPendingDocument } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignInAs, apiUploadEnvelopeRaw, examplePdfBuffer } from "../../fixtures/api-seeds";
import { callFate } from "../../fixtures/fate";
import { fateGetEditorEnvelope } from "../../fixtures/fate-editor";
import { fateDocuments, fateEnvelope, fateErrorCode } from "../../fixtures/fate-envelope";
import type { APIRequestContext } from "../../fixtures/test";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

const VENDOR = "vendor@test.graffiti.test";

const seedEstate = async (role: TeamMemberRole) => {
  const { user: owner, team } = await seedUser();
  const member = await seedTeamMember({ teamId: team.id, role });
  const pending = await seedPendingDocument(owner, team.id, [VENDOR, member]);
  const draft = await seedDraftDocument(owner, team.id, [VENDOR]);

  return {
    owner,
    team,
    member,
    pending,
    draft,
    api: await apiSignInAs(member, team),
  };
};

type Estate = Awaited<ReturnType<typeof seedEstate>>;

const documentMutations = ({ team, pending, draft }: Estate) => {
  const target = {
    teamId: team.id,
    envelopeId: draft.id,
  };

  return [
    { name: "envelope.update", input: { ...target, data: { title: "Taken over" } } },
    {
      name: "envelope.setRecipients",
      input: { ...target, envelopeType: "DOCUMENT", recipients: [] },
    },
    { name: "envelope.setFields", input: { ...target, envelopeType: "DOCUMENT", fields: [] } },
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
    { name: "envelope.bulkDelete", input: { teamId: team.id, envelopeIds: [draft.id] } },
    { name: "envelope.bulkCancel", input: { teamId: team.id, envelopeIds: [pending.id] } },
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
  {
    name: "adminTeamMember.promoteToOwner",
    input: { teamId: team.id, userId: owner.id },
  },
];

const ADMIN_READS = [
  { name: "adminUsers", args: {}, select: ["count"] },
  { name: "adminDocuments", args: {}, select: ["count"] },
];

const expectMutationsRefused = async (
  api: APIRequestContext,
  mutations: Array<{ name: string; input: unknown }>,
) => {
  for (const { name, input } of mutations) {
    const result = await callFate(api, {
      kind: "mutation",
      name,
      input,
      select: ["id"],
    });

    expect(fateErrorCode(result), name).toBe(AppErrorCode.UNAUTHORIZED);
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
      [pending.id, { title: pending.title, status: "PENDING", deletedAt: null }],
      [draft.id, { title: draft.title, status: "DRAFT", deletedAt: null }],
    ]),
  );
};

/**
 * The status each document route answers with, the ones that write first.
 */
const callDocumentRoutes = async (api: APIRequestContext, { team, draft }: Estate) => {
  const [item] = draft.envelopeItems;
  const pdf = {
    name: "example.pdf",
    data: examplePdfBuffer,
  };
  const file = {
    name: pdf.name,
    mimeType: "application/pdf",
    buffer: pdf.data,
  };

  const create = await apiUploadEnvelopeRaw(
    api,
    { title: "Planted", type: "DOCUMENT" },
    pdf,
    team.id,
  );
  const replace = await api.post(
    `/api/files/envelope/${draft.id}/envelopeItem/${item.id}/replace-pdf`,
    {
      multipart: {
        teamId: String(team.id),
        file,
      },
    },
  );
  const certificate = await api.get(
    `/api/files/envelope/${draft.id}/certificate.pdf?teamId=${team.id}`,
  );
  const download = await api.get(
    `/api/files/envelope/${draft.id}/envelopeItem/${item.id}/download`,
  );
  const adminSearch = await api.get("/api/admin/search?query=example");
  const adminCertificate = await api.get(`/api/admin/envelopes/${draft.id}/certificate.pdf`);

  return {
    writes: [create, replace].map((response) => response.status()),
    reads: [certificate, download].map((response) => response.status()),
    admin: [adminSearch, adminCertificate].map((response) => response.status()),
  };
};

const tokensOf = (recipients: Array<{ email: string; token: string }> | undefined) =>
  recipients?.map(({ email, token }) => ({ email, token }));

test("[ROLES]: a council member reads every document and changes none of them", async () => {
  const estate = await seedEstate(TeamMemberRole.COUNCIL);
  const { api, draft } = estate;

  expect((await fateEnvelope(api, { envelopeId: draft.id })).envelope?.title).toBe(draft.title);

  await expectMutationsRefused(api, [...documentMutations(estate), ...estateMutations(estate)]);

  const routes = await callDocumentRoutes(api, estate);

  expect(routes.writes).toEqual([404, 401]);
  // They may read it, and an unfinished document has no certificate yet.
  expect(routes.reads).toEqual([400, 200]);
  expect(routes.admin).toEqual([401, 401]);

  await expectDocumentsUntouched(estate);
});

test("[ROLES]: a council member downloads a completed document's certificate", async () => {
  const { api, owner, team } = await seedEstate(TeamMemberRole.COUNCIL);
  const completed = await seedCompletedDocument(owner, team.id, [VENDOR]);

  const certificate = await api.get(
    `/api/files/envelope/${completed.id}/certificate.pdf?teamId=${team.id}`,
  );

  expect(certificate.status()).toBe(200);
  expect(certificate.headers()["content-type"]).toBe("application/pdf");
});

test("[ROLES]: a council member gets their own signing link and nobody else's", async () => {
  const { api, member, pending } = await seedEstate(TeamMemberRole.COUNCIL);

  const ownToken = pending.recipients.find((recipient) => recipient.email === member.email)?.token;
  const expected = [
    { email: VENDOR, token: "" },
    { email: member.email, token: ownToken },
  ];

  const list = await fateDocuments(api);
  const { envelope } = await fateGetEditorEnvelope(api, {
    envelopeId: pending.id,
  });

  expect(
    tokensOf(list.data?.data.find((row) => row.envelopeId === pending.id)?.recipients),
  ).toEqual(expect.arrayContaining(expected));
  expect(tokensOf(envelope?.recipients)).toEqual(expect.arrayContaining(expected));
});

test("[ROLES]: a council member asked to sign may hide their copy, which leaves the document alone", async () => {
  const estate = await seedEstate(TeamMemberRole.COUNCIL);
  const { api, team, pending } = estate;

  const result = await callFate(api, {
    kind: "mutation",
    name: "envelope.delete",
    input: {
      teamId: team.id,
      id: `${team.id}:${pending.id}`,
    },
    select: ["id"],
  });

  expect(result.ok).toBe(true);
  await expectDocumentsUntouched(estate);
});

test("[ROLES]: an agent sends documents but does not run the estate", async () => {
  const estate = await seedEstate(TeamMemberRole.AGENT);
  const { api, team, draft, pending } = estate;

  await expectMutationsRefused(api, estateMutations(estate));

  for (const read of ADMIN_READS) {
    const result = await callFate(api, {
      kind: "query",
      ...read,
    });

    expect(fateErrorCode(result), read.name).toBe(AppErrorCode.UNAUTHORIZED);
  }

  expect((await callDocumentRoutes(api, estate)).admin).toEqual([401, 401]);

  const rename = await callFate(api, {
    kind: "mutation",
    name: "envelope.update",
    input: {
      teamId: team.id,
      envelopeId: draft.id,
      data: {
        title: "Renamed by the agent",
      },
    },
    select: ["id"],
  });
  const cancel = await callFate(api, {
    kind: "mutation",
    name: "envelope.cancel",
    input: {
      teamId: team.id,
      envelopeId: pending.id,
    },
    select: ["id"],
  });

  expect(rename.ok).toBe(true);
  expect(cancel.ok).toBe(true);
});

test("[ROLES]: an open session does nothing once the membership has ended, whatever the role was", async () => {
  for (const role of Object.values(TeamMemberRole)) {
    const estate = await seedEstate(role);
    const { api, team, member, draft } = estate;

    // Ending a membership in the app also closes the person's sessions. This keeps the session, to check that the
    // rules hold without that.
    await db
      .update(teamMembers)
      .set({
        endedAt: new Date(),
      })
      .where(eq(teamMembers.userId, member.id));

    await expectMutationsRefused(api, [...documentMutations(estate), ...estateMutations(estate)]);

    for (const read of [
      { name: "documents", args: {}, select: ["count"] },
      { name: "envelope", args: { id: draft.id }, select: ["title"] },
      { name: "teamMembers", args: { teamId: team.id }, select: ["count"] },
      ...ADMIN_READS,
    ]) {
      const result = await callFate(api, {
        kind: "query",
        ...read,
      });

      expect(fateErrorCode(result), `${role} ${read.name}`).toBe(AppErrorCode.UNAUTHORIZED);
    }

    const { writes, reads, admin } = await callDocumentRoutes(api, estate);

    for (const status of [...writes, ...reads, ...admin]) {
      expect(status, role).toBeGreaterThanOrEqual(400);
      expect(status, role).toBeLessThan(500);
    }

    await expectDocumentsUntouched(estate);
  }
});
