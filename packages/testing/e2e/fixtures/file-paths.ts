import { db } from "@db/client";
import { envelopeItems } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { eq } from "drizzle-orm";

const findFileId = async (envelopeId: string) =>
  assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
    }),
    "envelope item",
  ).fileId;

/** Where a contract opens: its file, in the panel. */
export const findFilePath = async (envelopeId: string) =>
  `/files?file=${await findFileId(envelopeId)}`;

export const findFileEditPath = async (envelopeId: string) =>
  `/files/${await findFileId(envelopeId)}/edit`;

/** The contract open in the editor, by the file in the address. */
export const findOpenContractId = async (url: string) => {
  const [, fileId] = assertFound(EDITOR_PATH.exec(url), "file id in the address");

  return assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.fileId, fileId),
    }),
    "envelope item",
  ).envelopeId;
};

export const EDITOR_PATH = /\/files\/([^/]+)\/edit/;
