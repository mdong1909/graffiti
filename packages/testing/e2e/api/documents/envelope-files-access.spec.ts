import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { seedBlankDocument, seedCompletedDocument } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";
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
    pdf,
    team.id,
  );
  expect(created.ok()).toBe(false);

  for (const teamId of [outsiderTeam.id, team.id]) {
    const certificate = await outsiderApi.get(
      `/api/files/envelope/${envelope.id}/certificate.pdf?teamId=${teamId}`,
    );

    expect(certificate.ok()).toBe(false);
  }

  const ownerTeamEnvelopes = await db.query.envelopes.findMany({
    where: eq(envelopes.teamId, team.id),
  });

  expect(ownerTeamEnvelopes.map(({ id }) => id)).toEqual([envelope.id]);
});

test("[DOCUMENTS]: the owner downloads a completed envelope's certificate as a rate-limited PDF", async () => {
  const { user: owner, team } = await seedUser();

  const envelope = await seedCompletedDocument(owner, team.id, [seedTestEmail()]);
  const ownerApi = await apiSignInAs(owner, team);

  const certificate = await ownerApi.get(
    `/api/files/envelope/${envelope.id}/certificate.pdf?teamId=${team.id}`,
  );

  expect(certificate.status()).toBe(200);
  expect(certificate.headers()["content-type"]).toBe("application/pdf");
  expect(certificate.headers()["x-ratelimit-limit"]).toBe("100");
  expect((await certificate.body()).subarray(0, 5).toString()).toBe("%PDF-");
});
