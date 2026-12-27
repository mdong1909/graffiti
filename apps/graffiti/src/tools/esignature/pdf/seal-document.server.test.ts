import {
  DocumentStatus,
  FieldType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { SignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { PDF } from "@libpdf/core";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import {
  envelopeItems,
  envelopes,
  files,
  fileVersions,
  recipients,
  estateGlobalSettings,
  estates,
} from "../../../../db/schema/index";
import { seedPendingDocument } from "../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { jobs } from "../../../server/jobs/client";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { getDocumentHistory } from "../documents/get-document-certificate-audit-logs.server";
import { recordArchivedCompletion } from "../signing/csc/finalize-tsp-completion.server";
import {
  assertAccepted,
  completeSigning,
  sendDocument,
  signField,
} from "../testing/editor-document.server";
import {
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

const pageSizesOf = async (envelopeId: string) => {
  const pdf = await PDF.load(await readEnvelopePdf(envelopeId));

  return pdf.getPages().map(({ width, height }) => [Math.round(width), Math.round(height)]);
};

/** Uploads `asset` for one person to sign, who does, and answers with the size of each page before and after. */
const signAndSeal = async (asset: string, { hasCertificate = true } = {}) => {
  const { user: owner, team } = await seedUser();
  const { estateGlobalSettingsId } = assertFound(
    await db.query.estates.findFirst({
      where: eq(estates.id, team.id),
    }),
    "team",
  );

  await db
    .update(estateGlobalSettings)
    .set({
      includeSigningCertificate: hasCertificate,
    })
    .where(eq(estateGlobalSettings.id, estateGlobalSettingsId));

  const envelopeId = await uploadDocument({ userId: owner.id, estateId: team.id }, asset, {
    recipients: [
      {
        email: seedTestEmail(),
        name: "Signer",
        role: RecipientRole.SIGNER,
        fields: [
          {
            type: FieldType.SIGNATURE,
            fieldMeta: { type: "signature" },
            page: 1,
            positionX: 10,
            positionY: 10,
            width: 40,
            height: 10,
          },
        ],
      },
    ],
  });
  const uploaded = await pageSizesOf(envelopeId);

  assertAccepted(await sendDocument({ owner, team, envelopeId }));

  const signer = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.envelopeId, envelopeId),
      with: {
        fields: true,
      },
    }),
    "recipient",
  );

  await signField(signer.token, signer.fields[0].id, {
    type: FieldType.SIGNATURE,
    value: "Signer",
  });
  await completeSigning(signer.token, envelopeId);

  expect(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      with: {
        recipients: true,
      },
    }),
  ).toMatchObject({
    status: DocumentStatus.COMPLETED,
    recipients: [{ signingStatus: SigningStatus.SIGNED }],
  });

  return {
    envelopeId,
    uploaded,
    sealed: await pageSizesOf(envelopeId),
  };
};

const findVersionKinds = async (envelopeId: string) => {
  const { fileId } = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
    }),
    "envelope item",
  );
  const versions = await db.query.fileVersions.findMany({
    where: eq(fileVersions.fileId, fileId),
    orderBy: asc(fileVersions.createdAt),
  });

  return versions.map(({ kind }) => kind);
};

describe("sealing a document", () => {
  it.each([
    { asset: "letter-size.pdf", size: [612, 792] },
    { asset: "a4-size.pdf", size: [595, 842] },
    { asset: "tabloid-landscape.pdf", size: [1224, 792] },
  ])("adds a certificate as large as the pages of $asset", async ({ asset, size }) => {
    const { uploaded, sealed } = await signAndSeal(asset);

    expect(uploaded).toEqual([size]);
    expect(sealed).toEqual([size, size]);
  });

  it("records one completion time for the envelope and audit history", async () => {
    const { envelopeId } = await signAndSeal("letter-size.pdf");
    const event = (await getDocumentHistory(envelopeId)).find(
      (row) => row.type === "DOCUMENT_COMPLETED",
    );
    const envelope = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
    });
    expect(event?.createdAt).toBeInstanceOf(Date);
    expect(event?.createdAt).toEqual(envelope?.completedAt);
  });

  it("keeps the prepared completion time when remote signature archival finishes later", async () => {
    const { user, team } = await seedUser();
    const envelope = await seedPendingDocument(user, team.id, [seedTestEmail()], {
      createDocumentOptions: {
        signatureLevel: SignatureLevel.AES,
      },
    });
    const completedAt = new Date("2026-01-01T12:34:56.789Z");

    await recordArchivedCompletion({
      envelope,
      storageKey: "archived.pdf",
      contentPageCount: 1,
      completedAuditLog: {
        ...createDocumentAuditLogData({
          envelopeId: envelope.id,
          type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_COMPLETED,
          data: {
            transactionId: "archived-signature",
            sha256: "a".repeat(64),
          },
        }),
        createdAt: completedAt,
      },
    });

    const event = (await getDocumentHistory(envelope.id)).find(
      (row) => row.type === "DOCUMENT_COMPLETED",
    );
    const completed = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelope.id),
    });
    const file = await db.query.files.findFirst({
      where: eq(files.id, envelope.envelopeItems[0].fileId),
    });
    expect(event?.createdAt).toEqual(completedAt);
    expect(completed?.completedAt).toEqual(completedAt);
    expect(file?.signedAt).toEqual(completedAt);
  });

  it("adds no certificate when the estate turned it off", async () => {
    const { uploaded, sealed } = await signAndSeal("letter-size.pdf", { hasCertificate: false });

    expect(sealed).toEqual(uploaded);
  });

  it("adds a newer signed PDF to the file when it is sealed again", async () => {
    const { envelopeId, sealed } = await signAndSeal("letter-size.pdf");

    expect(await findVersionKinds(envelopeId)).toEqual(["UPLOADED", "SIGNED"]);

    // As the sweep finds one whose sealing stopped before it was completed.
    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.PENDING,
      })
      .where(eq(envelopes.id, envelopeId));
    await jobs.triggerJob({
      name: "internal.seal-document",
      payload: {
        envelopeId,
        isResealing: true,
      },
    });

    expect(await findVersionKinds(envelopeId)).toEqual(["UPLOADED", "SIGNED", "SIGNED"]);
    expect(await pageSizesOf(envelopeId)).toEqual(sealed);
    expect(
      await db.query.envelopes.findFirst({
        where: eq(envelopes.id, envelopeId),
      }),
    ).toMatchObject({ status: DocumentStatus.COMPLETED });
  });
});
