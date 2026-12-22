import { DocumentStatus, DocumentVisibility, TeamMemberRole } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { envelopes } from "@graffiti/db/schema";
import { seedBlankDocument } from "@graffiti/db/seed/documents";
import { seedTeamMember } from "@graffiti/db/seed/teams";
import { seedUser } from "@graffiti/db/seed/users";
import { eq } from "drizzle-orm";

import { newAnonymousApi } from "../../fixtures/api-contexts";
import { apiSignInAs, apiUploadEnvelopeRaw, examplePdfBuffer } from "../../fixtures/api-seeds";
import { callFate } from "../../fixtures/fate";
import { fateDocuments, fateEnvelope, fateErrorCode } from "../../fixtures/fate-envelope";
import type { APIRequestContext } from "../../fixtures/test";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

const canReadEnvelope = async (api: APIRequestContext, teamUrl: string, envelopeId: string) => {
  const { result, envelope } = await fateEnvelope(api, { teamUrl, envelopeId });

  expect(result.ok, JSON.stringify(result)).toBe(true);

  return envelope !== null;
};

const findEnvelope = async (envelopeId: string) =>
  await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
  });

test("[DOCUMENTS]: a member cannot delete a document with restricted visibility", async () => {
  const { user: owner, team } = await seedUser();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  const envelope = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: {
      visibility: DocumentVisibility.ADMIN,
      status: DocumentStatus.DRAFT,
    },
  });

  // The member cannot read an ADMIN-visibility document, so they must not be
  // able to delete it either.
  const memberApi = await apiSignInAs(member, team);

  expect(await canReadEnvelope(memberApi, team.url, envelope.id)).toBe(false);

  const result = await callFate(memberApi, {
    kind: "mutation",
    name: "envelope.delete",
    input: {
      teamId: team.id,
      id: `${team.id}:${envelope.id}`,
    },
    select: ["id"],
  });

  expect(result.ok).toBe(false);
  expect(fateErrorCode(result)).not.toBe("INVALID_BODY");
  expect(await findEnvelope(envelope.id)).toBeDefined();
});

test("[DOCUMENTS]: a manager cannot cancel a document with restricted visibility", async () => {
  const { user: owner, team } = await seedUser();
  const manager = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MANAGER });

  const envelope = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: {
      visibility: DocumentVisibility.ADMIN,
      status: DocumentStatus.PENDING,
    },
  });

  // A manager outranks a member but still cannot read an ADMIN-visibility
  // document, so cancellation must be blocked despite the sufficient role.
  const managerApi = await apiSignInAs(manager, team);

  expect(await canReadEnvelope(managerApi, team.url, envelope.id)).toBe(false);

  const result = await callFate(managerApi, {
    kind: "mutation",
    name: "envelope.cancel",
    input: {
      teamId: team.id,
      envelopeId: envelope.id,
      reason: "test-cancel",
    },
    select: ["id"],
  });

  expect(result.ok).toBe(false);
  expect((await findEnvelope(envelope.id))?.status).toBe(DocumentStatus.PENDING);
});

test("[DOCUMENTS]: a member does not see documents their visibility hides in the documents list", async () => {
  const { user: owner, team } = await seedUser();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  await seedBlankDocument(owner, team.id, {
    createDocumentOptions: {
      title: "Visible to everyone",
      visibility: DocumentVisibility.EVERYONE,
      status: DocumentStatus.DRAFT,
    },
  });

  await seedBlankDocument(owner, team.id, {
    createDocumentOptions: {
      title: "Admins only",
      visibility: DocumentVisibility.ADMIN,
      status: DocumentStatus.DRAFT,
    },
  });

  const ownerList = await fateDocuments(await apiSignInAs(owner, team), { teamUrl: team.url });
  const memberList = await fateDocuments(await apiSignInAs(member, team), { teamUrl: team.url });

  expect(ownerList.data?.data.map((row) => row.title).sort()).toEqual([
    "Admins only",
    "Visible to everyone",
  ]);
  expect(memberList.data?.data.map((row) => row.title)).toEqual(["Visible to everyone"]);
});

test("[DOCUMENTS]: another team's envelope is invisible and cannot be changed", async () => {
  const { user: owner, team } = await seedUser();
  const { user: outsider, team: outsiderTeam } = await seedUser();

  const envelope = await seedBlankDocument(owner, team.id, {
    createDocumentOptions: {
      title: "Owner document",
      visibility: DocumentVisibility.EVERYONE,
      status: DocumentStatus.DRAFT,
    },
  });

  const outsiderApi = await apiSignInAs(outsider, outsiderTeam);

  // Neither through the outsider's own team nor by naming the owner's team.
  expect(await canReadEnvelope(outsiderApi, outsiderTeam.url, envelope.id)).toBe(false);

  const throughOwnerTeam = await fateEnvelope(outsiderApi, {
    teamUrl: team.url,
    envelopeId: envelope.id,
  });
  expect(throughOwnerTeam.envelope).toBeNull();

  const ownerTeamList = await fateDocuments(outsiderApi, { teamUrl: team.url });
  expect(ownerTeamList.data).toBeNull();

  for (const teamId of [outsiderTeam.id, team.id]) {
    const rename = await callFate(outsiderApi, {
      kind: "mutation",
      name: "envelope.update",
      input: {
        teamId,
        envelopeId: envelope.id,
        data: {
          title: "Taken over",
        },
      },
      select: ["id"],
    });

    const remove = await callFate(outsiderApi, {
      kind: "mutation",
      name: "envelope.delete",
      input: {
        teamId,
        id: `${teamId}:${envelope.id}`,
      },
      select: ["id"],
    });

    expect(rename.ok).toBe(false);
    expect(remove.ok).toBe(false);
    expect(fateErrorCode(remove)).not.toBe("INVALID_BODY");
  }

  const after = await findEnvelope(envelope.id);

  expect(after?.title).toBe("Owner document");
  expect(after?.deletedAt).toBeNull();
});

test("[DOCUMENTS]: a signed-out caller cannot read an envelope", async () => {
  const { user: owner, team } = await seedUser();

  const envelope = await seedBlankDocument(owner, team.id);

  const result = await callFate(await newAnonymousApi(), {
    kind: "query",
    name: "envelope",
    args: {
      teamUrl: team.url,
      id: envelope.id,
    },
    select: ["envelopeId", "title"],
  });

  expect(fateErrorCode(result)).toBe("UNAUTHORIZED");
});

test("[DOCUMENTS]: an outsider cannot upload into another team or download its envelope's PDFs", async () => {
  const { user: owner, team } = await seedUser();
  const { user: outsider, team: outsiderTeam } = await seedUser();

  const envelope = await seedBlankDocument(owner, team.id);
  const outsiderApi = await apiSignInAs(outsider, outsiderTeam);
  const pdf = {
    name: "example.pdf",
    data: examplePdfBuffer,
  };

  const created = await apiUploadEnvelopeRaw(
    outsiderApi,
    { title: "Planted", type: "DOCUMENT" },
    [pdf],
    team.id,
  );
  expect(created.ok()).toBe(false);

  const itemForm = new FormData();
  itemForm.append("teamId", String(team.id));
  itemForm.append(
    "files",
    new File([new Uint8Array(pdf.data)], pdf.name, { type: "application/pdf" }),
  );

  const items = await outsiderApi.post(`/api/files/envelope/${envelope.id}/items`, {
    multipart: itemForm,
  });
  expect(items.ok()).toBe(false);

  for (const teamId of [outsiderTeam.id, team.id]) {
    const auditLog = await outsiderApi.get(
      `/api/files/envelope/${envelope.id}/audit-log.pdf?teamId=${teamId}`,
    );

    expect(auditLog.ok()).toBe(false);
  }

  const ownerTeamEnvelopes = await db.query.envelopes.findMany({
    where: eq(envelopes.teamId, team.id),
  });

  expect(ownerTeamEnvelopes.map(({ id }) => id)).toEqual([envelope.id]);
});

test("[DOCUMENTS]: the owner downloads an envelope's audit log as a rate-limited PDF", async () => {
  const { user: owner, team } = await seedUser();

  const envelope = await seedBlankDocument(owner, team.id);
  const ownerApi = await apiSignInAs(owner, team);

  const auditLog = await ownerApi.get(
    `/api/files/envelope/${envelope.id}/audit-log.pdf?teamId=${team.id}`,
  );

  expect(auditLog.status()).toBe(200);
  expect(auditLog.headers()["content-type"]).toBe("application/pdf");
  expect(auditLog.headers()["x-ratelimit-limit"]).toBe("100");
  expect((await auditLog.body()).subarray(0, 5).toString()).toBe("%PDF-");
});
