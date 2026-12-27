import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { DocumentStatus, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { PDF } from "@libpdf/core";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../../db/client";
import {
  documentAuditLogs,
  documentDatas,
  envelopeItems,
  envelopes,
  files,
  fileVersions,
  vendors,
} from "../../../../db/schema/index";
import { seedFile } from "../../../../db/seed/files";
import { seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { addUploadedPdf } from "../../files/add-file.server";
import { addSignedFile } from "../pdf/add-signed-file.server";
import { deleteDraftDocument } from "./delete-draft-document.server";
import { linkFile } from "./link-file.server";
import { UNSAFE_replaceEnvelopeItemPdf } from "./replace-envelope-item-pdf.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const stored = new Map<string, Uint8Array>();

beforeAll(async () => {
  testDb = await createTestDb();

  setStorageProvider({
    uploadFile: async ({ name, body }) => {
      const key = `${stored.size}/${name}`;

      stored.set(key, new Uint8Array(body));

      return { key };
    },
    getFile: async (key) => stored.get(key) ?? null,
    deleteFile: async (key) => {
      stored.delete(key);
    },
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const createPdf = async (password?: string) => {
  const pdf = PDF.create();

  pdf.addPage();

  if (password) {
    pdf.setProtection({
      userPassword: password,
    });
  }

  return await pdf.save();
};

const seedUpload = async (bytes?: Uint8Array) => {
  const { user: owner, team } = await seedUser();
  const upload = bytes ?? (await createPdf());
  const { id } = await addUploadedPdf(owner.id, {
    name: "Lift contract.pdf",
    bytes: upload,
    preview: null,
    sample: null,
  });

  return { owner, estateId: team.id, fileId: id, upload };
};

const request = async (userId: number, estateId: number, fileId: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.requestSignatures",
    input: {
      estateId,
      fileId,
    },
    select: ["envelopeId"],
  });

const findItems = async (fileId: string) =>
  await db.query.envelopeItems.findMany({
    where: eq(envelopeItems.fileId, fileId),
  });

/** Where signing's own copy of the PDF is stored. */
const findCopy = async (documentDataId: string) =>
  assertFound(
    await db.query.documentDatas.findFirst({
      where: eq(documentDatas.id, documentDataId),
    }),
    "working copy",
  ).data;

const findVersions = async (fileId: string) =>
  await db.query.fileVersions.findMany({
    where: eq(fileVersions.fileId, fileId),
    orderBy: asc(fileVersions.createdAt),
  });

/** The SHA-256 each event about a file recorded, oldest first. */
const findHashes = async (envelopeId: string) =>
  (
    await db.query.documentAuditLogs.findMany({
      where: eq(documentAuditLogs.envelopeId, envelopeId),
      orderBy: asc(documentAuditLogs.createdAt),
    })
  ).map(({ type, data }) => [type, z.object({ sha256: z.string() }).parse(data).sha256]);

const requestItem = async ({ owner, estateId, fileId }: Awaited<ReturnType<typeof seedUpload>>) => {
  expect(await request(owner.id, estateId, fileId)).toMatchObject({ ok: true });

  return assertFound((await findItems(fileId))[0], "envelope item");
};

describe("envelope.requestSignatures", () => {
  it("starts a draft named after the file, and leaves the upload as it was", async () => {
    const seeded = await seedUpload();
    const { envelopeId, title } = await requestItem(seeded);

    const envelope = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
    });
    const [version, ...others] = await findVersions(seeded.fileId);

    expect(envelope).toMatchObject({ status: "DRAFT", title: "Lift contract" });
    expect(title).toBe("Lift contract");
    expect(others).toEqual([]);
    expect(stored.get(version.storageKey)).toEqual(seeded.upload);
  });

  it.each([DocumentStatus.DRAFT, DocumentStatus.PENDING, DocumentStatus.COMPLETED])(
    "refuses a file whose request is %s",
    async (status) => {
      const seeded = await seedUpload();
      const { owner, estateId, fileId } = seeded;
      const { envelopeId } = await requestItem(seeded);

      await db.update(envelopes).set({ status }).where(eq(envelopes.id, envelopeId));

      expect(refusalCodeOf(await request(owner.id, estateId, fileId))).toBe("INVALID_REQUEST");
      expect(await findItems(fileId)).toHaveLength(1);
    },
  );

  it.each([DocumentStatus.REJECTED, DocumentStatus.CANCELLED])(
    "starts again from the upload after a request was %s",
    async (status) => {
      const seeded = await seedUpload();
      const { owner, estateId, fileId } = seeded;
      const { envelopeId } = await requestItem(seeded);

      await db.update(envelopes).set({ status }).where(eq(envelopes.id, envelopeId));

      expect(await request(owner.id, estateId, fileId)).toMatchObject({ ok: true });
      expect(await findItems(fileId)).toHaveLength(2);
    },
  );

  it("refuses another estate's agent, and a signed file, and starts nothing", async () => {
    const { estateId, fileId, owner } = await seedUpload();
    const other = await seedUser();
    const signed = await seedFile({ estateId });

    stored.set(
      assertFound((await findVersions(signed.id))[0], "version").storageKey,
      new Uint8Array(),
    );

    const results = [
      await request(other.user.id, estateId, fileId),
      await request(other.user.id, other.team.id, fileId),
      await request(owner.id, estateId, signed.id),
    ];

    expect(results.map(({ ok }) => ok)).toEqual(Array(3).fill(false));
    expect([...(await findItems(fileId)), ...(await findItems(signed.id))]).toEqual([]);
  });

  it("keeps a refused request beside the one sent after it", async () => {
    const seeded = await seedUpload();
    const refused = await requestItem(seeded);

    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.REJECTED,
        createdAt: new Date("2026-01-01"),
      })
      .where(eq(envelopes.id, refused.envelopeId));
    await request(seeded.owner.id, seeded.estateId, seeded.fileId);

    const items = await findItems(seeded.fileId);
    const again = items.find(({ id }) => id !== refused.id);

    expect(
      await callFateAs(seeded.owner.id, {
        kind: "query",
        name: "files",
        select: ["files.envelopeId", "files.envelopeStatus", "files.earlierEnvelopeIds"],
      }),
    ).toMatchObject({
      data: {
        files: {
          items: [
            {
              node: {
                envelopeId: again?.envelopeId,
                envelopeStatus: "DRAFT",
                earlierEnvelopeIds: [refused.envelopeId],
              },
            },
          ],
        },
      },
    });
  });

  it("refuses a photo, even when an envelope is made with it directly", async () => {
    const { owner, estateId, fileId } = await seedUpload();

    await db
      .update(files)
      .set({
        contentType: "image/jpeg",
      })
      .where(eq(files.id, fileId));

    expect(await request(owner.id, estateId, fileId)).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    await expect(
      db.transaction(
        async (tx) =>
          await linkFile(tx, {
            estateId,
            uploadedById: owner.id,
            file: { fileId },
          }),
      ),
    ).rejects.toThrow("Only a PDF can be signed");
    expect(await findItems(fileId)).toEqual([]);
  });

  it("refuses a new photo upload even with a PDF filename", async () => {
    const { user, team } = await seedUser();

    await expect(
      db.transaction(
        async (tx) =>
          await linkFile(tx, {
            estateId: team.id,
            uploadedById: user.id,
            file: {
              name: "Photo.pdf",
              contentType: "image/png",
              storageKey: "photo",
              previewKey: null,
              sampleKey: null,
            },
          }),
      ),
    ).rejects.toThrow("Only a PDF can be signed");
  });

  it("refuses a PDF that needs a password", async () => {
    const { owner, estateId, fileId } = await seedUpload(await createPdf("secret"));

    expect(refusalCodeOf(await request(owner.id, estateId, fileId))).toBe("INVALID_DOCUMENT_FILE");
    expect(await findItems(fileId)).toEqual([]);
  });
});

describe("a draft request's file", () => {
  it("stays when the draft is thrown away, and can be asked for again", async () => {
    const seeded = await seedUpload();
    const { owner, estateId, fileId } = seeded;
    const { envelopeId, documentDataId } = await requestItem(seeded);
    const copy = await findCopy(documentDataId);

    expect(stored.has(copy)).toBe(true);

    await deleteDraftDocument(envelopeId);

    expect(stored.has(copy)).toBe(false);
    expect((await findVersions(fileId)).map(({ storageKey }) => stored.get(storageKey))).toEqual([
      seeded.upload,
    ]);
    expect(await request(owner.id, estateId, fileId)).toMatchObject({ ok: true });
  });

  it("keeps its first upload when the PDF is replaced, and the hashes of both", async () => {
    const seeded = await seedUpload();
    const item = await requestItem(seeded);
    const replacement = await createPdf();

    // Two empty PDFs could be the same bytes.
    expect(hashBytes(replacement)).not.toBe(hashBytes(seeded.upload));

    const copy = await findCopy(item.documentDataId);

    await UNSAFE_replaceEnvelopeItemPdf({
      envelope: {
        id: item.envelopeId,
        status: "DRAFT",
        formValues: null,
      },
      envelopeItemId: item.id,
      oldDocumentDataId: item.documentDataId,
      data: {
        file: new File([new Uint8Array(replacement)], "Newer.pdf", { type: "application/pdf" }),
        parts: { preview: null, sample: null },
      },
      user: seeded.owner,
      apiRequestMetadata: { requestMetadata: {}, source: "app", auth: "session" },
    });

    const versions = await findVersions(seeded.fileId);

    expect(stored.has(copy)).toBe(false);
    expect(await findHashes(item.envelopeId)).toEqual([
      ["DOCUMENT_CREATED", hashBytes(seeded.upload)],
      ["ENVELOPE_ITEM_PDF_REPLACED", hashBytes(replacement)],
    ]);
    expect(versions.map(({ kind }) => kind)).toEqual(["UPLOADED", "UPLOADED"]);
    expect(versions.map(({ storageKey }) => stored.get(storageKey))).toEqual([
      seeded.upload,
      replacement,
    ]);
  });
});

const signer = (name: string, userId: number | null = null) => ({
  name,
  userId,
  role: RecipientRole.SIGNER,
});

const findFile = async (fileId: string) => {
  const [file] = await db
    .select({
      signedAt: files.signedAt,
      vendor: vendors.name,
    })
    .from(files)
    .leftJoin(vendors, eq(vendors.id, files.vendorId))
    .where(eq(files.id, fileId));

  return file;
};

describe("a completed envelope's file", () => {
  const SIGNED_AT = new Date("2026-12-23T04:00:00Z");

  const complete = async (
    fileId: string,
    storageKey: string,
    recipients = [signer("Up and Down Example")],
    signedAt = SIGNED_AT,
  ) => {
    await db.transaction(async (tx) => {
      await addSignedFile(tx, {
        recipients,
        sealedFile: { fileId, storageKey, contentPageCount: 1 },
        signedAt,
      });
    });
  };

  it("gets the signed PDF once when the step runs twice, under the one signer from outside", async () => {
    const { owner, fileId } = await seedUpload();
    const recipients = [signer("Up and Down Example"), signer("Casey Example", owner.id)];

    await complete(fileId, "sealed", recipients);
    await complete(fileId, "sealed", recipients);

    expect((await findVersions(fileId)).map(({ kind }) => kind)).toEqual(["UPLOADED", "SIGNED"]);
    expect(await findFile(fileId)).toEqual({
      signedAt: SIGNED_AT,
      vendor: "Up and Down Example",
    });
  });

  it("shows a resealed PDF, and keeps when it was signed", async () => {
    const { owner, fileId } = await seedUpload();

    await complete(fileId, "sealed");
    // Both could be made in the same millisecond, and then neither is the newer one.
    await db
      .update(fileVersions)
      .set({
        createdAt: new Date("2026-01-01T00:00:00Z"),
      })
      .where(eq(fileVersions.storageKey, "sealed"));
    await complete(fileId, "resealed", undefined, new Date("2027-01-01T00:00:00Z"));

    const resealed = (await findVersions(fileId)).find(
      ({ storageKey }) => storageKey === "resealed",
    );

    expect(
      await callFateAs(owner.id, { kind: "query", name: "files", select: ["files.pdfId"] }),
    ).toMatchObject({
      data: {
        files: {
          items: [{ node: { pdfId: resealed?.id } }],
        },
      },
    });
    expect((await findFile(fileId)).signedAt).toEqual(SIGNED_AT);
  });

  it("keep the vendor a person gave, and don't guess between two signers", async () => {
    const known = await seedUpload();
    const unclear = await seedUpload();

    await callFateAs(known.owner.id, {
      kind: "mutation",
      name: "file.update",
      input: {
        id: known.fileId,
        vendor: "Chosen Example",
      },
      select: ["id"],
    });
    await complete(known.fileId, "known");
    await complete(unclear.fileId, "unclear", [signer("Lee Lorem"), signer("Sam Sample")]);

    expect((await findFile(known.fileId)).vendor).toBe("Chosen Example");
    expect((await findFile(unclear.fileId)).vendor).toBeNull();
  });
});
