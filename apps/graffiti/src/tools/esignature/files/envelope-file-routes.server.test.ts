import { FieldType, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { PDF } from "@libpdf/core";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes, recipients } from "../../../../db/schema/index";
import { seedBlankDocument, seedCompletedDocument } from "../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { GET as downloadCertificate } from "../../../../routes/api/files/envelope/[envelopeId]/certificate.pdf";
import { GET as downloadVersion } from "../../../../routes/api/files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/download/[version]";
import { POST as replacePdf } from "../../../../routes/api/files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/replace-pdf";
import { callRouteAs } from "../../../server/call-route-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import {
  assertAccepted,
  completeSigning,
  sendDocument,
  signField,
} from "../testing/editor-document.server";
import {
  pdfFile,
  postEnvelope,
  readEnvelopePdf,
  sealInProcess,
  uploadDocument,
} from "../testing/uploaded-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess();
  sealInProcess();
});

afterAll(async () => {
  await testDb.dispose();
});

const signer = (positionY: number) => ({
  email: seedTestEmail(),
  name: "Signer",
  role: RecipientRole.SIGNER,
  fields: [
    {
      type: FieldType.SIGNATURE,
      page: 1,
      positionX: 5,
      positionY,
      width: 15,
      height: 5,
    },
  ],
});

const findItem = async (envelopeId: string) =>
  assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
    }),
    "envelope item",
  );

const startOf = (bytes: ArrayBuffer | Uint8Array) =>
  new TextDecoder().decode(new Uint8Array(bytes).subarray(0, 5));

const downloadVersionOf = async (userId: number, envelopeId: string, version: string) =>
  await callRouteAs(
    userId,
    {
      pattern: "/api/files/envelope/:envelopeId/envelopeItem/:envelopeItemId/download/:version",
      route: downloadVersion,
    },
    `/api/files/envelope/${envelopeId}/envelopeItem/${(await findItem(envelopeId)).id}/download/${version}`,
  );

const downloadCertificateOf = async (userId: number | null, envelopeId: string, estateId: number) =>
  await callRouteAs(
    userId,
    { pattern: "/api/files/envelope/:envelopeId/certificate.pdf", route: downloadCertificate },
    `/api/files/envelope/${envelopeId}/certificate.pdf?estateId=${estateId}`,
  );

const replacePdfOf = async (
  userId: number | null,
  { envelopeId, estateId }: { envelopeId: string; estateId: number },
  body?: BodyInit,
) => {
  const form = new FormData();

  form.append("estateId", String(estateId));
  form.append("file", pdfFile("a4-size.pdf"));

  return await callRouteAs(
    userId,
    {
      pattern: "/api/files/envelope/:envelopeId/envelopeItem/:envelopeItemId/replace-pdf",
      route: replacePdf,
    },
    `/api/files/envelope/${envelopeId}/envelopeItem/${(await findItem(envelopeId)).id}/replace-pdf`,
    {
      method: "POST",
      headers: {
        origin: "http://localhost",
      },
      body: body ?? form,
    },
  );
};

const readText = async (envelopeId: string) => {
  const pdf = await PDF.load(new Uint8Array(await readEnvelopePdf(envelopeId)));

  return {
    formFieldCount: pdf.getForm()?.fieldCount ?? 0,
    text: pdf
      .getPages()
      .map((page) => page.extractText().text)
      .join("\n"),
  };
};

const upload = async (asset: string, formValues?: Record<string, string | boolean>) => {
  const { user, team } = await seedUser();
  const envelopeId = await uploadDocument({ userId: user.id, estateId: team.id }, asset, {
    formValues,
  });
  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
  });

  return { formValues: envelope?.formValues, ...(await readText(envelopeId)) };
};

describe("downloading a document that isn't finished", () => {
  it("draws in what is signed so far without a certificate, until everyone has signed", async () => {
    const { user: owner, team } = await seedUser();
    const envelopeId = await uploadDocument(
      { userId: owner.id, estateId: team.id },
      "example.pdf",
      {
        recipients: [signer(5), signer(15)],
      },
    );

    assertAccepted(await sendDocument({ owner, team, envelopeId }));

    const signers = await db.query.recipients.findMany({
      where: eq(recipients.envelopeId, envelopeId),
      orderBy: asc(recipients.id),
      with: {
        fields: true,
      },
    });
    const sign = async ({ token, fields: [field] }: (typeof signers)[number]) => {
      await signField(token, field.id, { type: FieldType.SIGNATURE, value: "Signature" });
      await completeSigning(token, envelopeId);
    };

    await sign(signers[0]);

    const pending = await downloadVersionOf(owner.id, envelopeId, "pending");

    expect(pending.status).toBe(200);
    expect(pending.headers.get("content-type")).toBe("application/pdf");
    expect(pending.headers.get("cache-control")).toBe("private, no-store");
    expect(pending.headers.get("content-disposition")).toContain("_pending.pdf");

    const drawn = new Uint8Array(await pending.arrayBuffer());
    const original = await (
      await downloadVersionOf(owner.id, envelopeId, "original")
    ).arrayBuffer();

    expect(drawn.byteLength).toBeGreaterThan(original.byteLength);
    expect((await PDF.load(drawn)).getPageCount()).toBe(
      (await PDF.load(new Uint8Array(original))).getPageCount(),
    );

    await sign(signers[1]);

    const finished = await downloadVersionOf(owner.id, envelopeId, "pending");

    expect(finished.status).toBe(400);
    expect(await finished.json()).toMatchObject({ code: "ENVELOPE_COMPLETED" });
    expect(
      startOf(await (await downloadVersionOf(owner.id, envelopeId, "signed")).arrayBuffer()),
    ).toBe("%PDF-");
  });

  it("has nothing signed to draw on a draft", async () => {
    const { user: owner, team } = await seedUser();
    const { id } = await seedBlankDocument(owner, team.id);
    const answer = await downloadVersionOf(owner.id, id, "pending");

    expect(answer.status).toBe(400);
    expect(await answer.json()).toMatchObject({ code: "ENVELOPE_DRAFT" });
  });
});

describe("downloading a certificate", () => {
  it("gives the owner a PDF, and an outsider nothing whichever team they name", async () => {
    const { user: owner, team } = await seedUser();
    const { user: outsider, team: outsiderTeam } = await seedUser();
    const { id } = await seedCompletedDocument(owner, team.id, [seedTestEmail()]);

    const certificate = await downloadCertificateOf(owner.id, id, team.id);

    expect(certificate.status).toBe(200);
    expect(certificate.headers.get("content-type")).toBe("application/pdf");
    expect(certificate.headers.get("x-ratelimit-limit")).toBe("100");
    expect(startOf(await certificate.arrayBuffer())).toBe("%PDF-");

    for (const estateId of [team.id, outsiderTeam.id]) {
      expect((await downloadCertificateOf(outsider.id, id, estateId)).ok).toBe(false);
    }
  });
});

describe("replacing a PDF", () => {
  it("swaps a draft's file for its owner, and refuses a body that isn't a form", async () => {
    const { user: owner, team } = await seedUser();
    const { id: envelopeId } = await seedBlankDocument(owner, team.id);
    const { documentDataId } = await findItem(envelopeId);
    const target = { envelopeId, estateId: team.id };

    const malformed = await replacePdfOf(owner.id, target, JSON.stringify({ estateId: team.id }));

    expect(malformed.status).toBe(400);
    expect(await malformed.json()).toMatchObject({ appError: { code: "INVALID_BODY" } });
    expect((await findItem(envelopeId)).documentDataId).toBe(documentDataId);

    const replaced = await replacePdfOf(owner.id, target);

    expect(replaced.status).toBe(200);
    expect(replaced.headers.get("x-ratelimit-limit")).toBe("100");
    expect((await findItem(envelopeId)).documentDataId).not.toBe(documentDataId);
  });

  it("refuses someone outside the team, whichever team they name, and anyone signed out", async () => {
    const { user: owner, team } = await seedUser();
    const { user: outsider, team: outsiderTeam } = await seedUser();
    const { id: envelopeId } = await seedBlankDocument(owner, team.id);
    const { documentDataId } = await findItem(envelopeId);

    for (const estateId of [team.id, outsiderTeam.id]) {
      expect((await replacePdfOf(outsider.id, { envelopeId, estateId })).ok).toBe(false);
    }

    expect((await replacePdfOf(null, { envelopeId, estateId: team.id })).status).toBe(401);
    expect((await findItem(envelopeId)).documentDataId).toBe(documentDataId);
  });
});

describe("uploading a document", () => {
  const FORM = "form-fields-test.pdf";

  it("draws the values it came with into the page and leaves no form to fill", async () => {
    const formValues = {
      test_text_field: "Hello World",
      company_name: "Graffiti Inc.",
      accept_terms: true,
      country: "Germany",
    };
    const uploaded = await upload(FORM, formValues);

    expect(uploaded).toMatchObject({ formValues, formFieldCount: 0 });

    for (const value of ["Hello World", "Graffiti Inc.", "Germany"]) {
      expect(uploaded.text).toContain(value);
    }
  });

  it("leaves no form to fill when it came with no values", async () => {
    expect((await upload(FORM)).formFieldCount).toBe(0);
    expect((await upload(FORM, {})).formFieldCount).toBe(0);
  });

  it("takes values for fields the PDF doesn't have", async () => {
    const formValues = { nonexistent_field: "Some Value" };

    expect(await upload("example.pdf", formValues)).toMatchObject({ formValues });
  });

  it("refuses an outsider, and adds nothing to the team they named", async () => {
    const { team } = await seedUser();
    const { user: outsider } = await seedUser();

    const planted = await postEnvelope(outsider.id, {
      estateId: team.id,
      payload: { title: "Planted" },
      file: pdfFile("example.pdf"),
    });

    expect(planted.status).toBe(404);
    expect(
      await db.query.envelopes.findMany({
        where: eq(envelopes.estateId, team.id),
      }),
    ).toEqual([]);
  });
});
