import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { seedBlankDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { eq } from "drizzle-orm";

import { apiSignInAs, apiUploadEnvelopeRaw, examplePdfBuffer } from "../../fixtures/api-seeds";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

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
