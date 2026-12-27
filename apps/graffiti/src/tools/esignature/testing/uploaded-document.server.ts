import { readFileSync } from "node:fs";

import { setPdfFontSource } from "@graffiti/server/pdf/fonts.ts";
import { testFontSource } from "@graffiti/server/pdf/test-font-source.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { loadDevCertificate } from "@graffiti/signing/transports/dev-certificate";
import { setDevCertificateLoader } from "@graffiti/signing/transports/local";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../../../db/client";
import { envelopeItems } from "../../../../db/schema/index";
import { repoPath } from "../../../../db/seed/repo-path";
import { assertFound } from "../../../../db/seed/utils";
import { POST as createEnvelope } from "../../../../routes/api/files/envelope/create";
import { callRouteAs } from "../../../server/call-route-as";
import { keepFilesInMemory } from "../../../server/upload/keep-files-in-memory";

const ZCreated = z.object({
  id: z.string(),
});

/**
 * Lets the seal job run in this process: PDFs stay in memory, are drawn with the app's fonts and signed with the
 * example certificate. For tests, with `createTestDb()` and `runJobsInProcess()`.
 */
export const sealInProcess = () => {
  keepFilesInMemory();
  setPdfFontSource(testFontSource);
  setDevCertificateLoader(loadDevCertificate);
};

/** A PDF as the browser uploads it, from `assets/` when given its name. */
export const pdfFile = (asset: string) =>
  new File([new Uint8Array(readFileSync(repoPath("assets", asset)))], asset, {
    type: "application/pdf",
  });

export const postEnvelope = async (
  userId: number | null,
  { estateId, payload, file }: { estateId: number; payload: TCreateEnvelopePayload; file: File },
) => {
  const body = new FormData();

  body.append("estateId", String(estateId));
  body.append("payload", JSON.stringify(payload));
  body.append("file", file);

  return await callRouteAs(
    userId,
    { pattern: "/api/files/envelope/create", route: createEnvelope },
    "/api/files/envelope/create",
    {
      method: "POST",
      headers: {
        origin: "http://localhost",
      },
      body,
    },
  );
};

/** Uploads `asset` through the app's own route as a document of the team, and answers with its id. */
export const uploadDocument = async (
  { userId, estateId }: { userId: number; estateId: number },
  asset: string,
  payload: Partial<TCreateEnvelopePayload> = {},
) => {
  const response = await postEnvelope(userId, {
    estateId,
    payload: {
      title: asset,
      ...payload,
    },
    file: pdfFile(asset),
  });

  return ZCreated.parse(await response.json()).id;
};

/** The PDF an envelope's file is now: the upload, or the sealed copy once everyone has signed. */
export const readEnvelopePdf = async (envelopeId: string) => {
  const item = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
      with: {
        documentData: true,
      },
    }),
    "envelope item",
  );

  return await getFileServerSide({ data: item.documentData.data });
};
