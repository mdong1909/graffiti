import { decryptSecondaryData } from "@graffiti/server/crypto/decrypt.ts";
import { encryptSecondaryData } from "@graffiti/server/crypto/encrypt.ts";
import { ONE_MINUTE } from "@graffiti/shared/constants/time.ts";
import { z } from "zod";

import { readFileVersion } from "../../tools/files/read-file.server";
import { findLiveConnection, getAiMembership } from "./connections";

export const FILE_LINK_MINUTES = 10;

const ZFileLinkSchema = z.object({
  use: z.literal("ai-file"),
  versionId: z.string(),
  userId: z.number().int(),
  clientId: z.string(),
});

type FileLink = Omit<z.infer<typeof ZFileLinkSchema>, "use">;

/** A word that opens one version of a file for a few minutes, for whoever has it, on behalf of one connection. */
export const createFileLink = ({ versionId, userId, clientId }: FileLink, now: Date) =>
  encryptSecondaryData({
    data: JSON.stringify({ use: "ai-file", versionId, userId, clientId }),
    expiresAt: now.getTime() + FILE_LINK_MINUTES * ONE_MINUTE,
  });

export const formatFileLinkPath = (token: string) => `/api/ai-files/${token}`;

/** What a link opens, or null for one that has ended or was changed. */
export const readFileLink = (token: string): FileLink | null => {
  try {
    return ZFileLinkSchema.parse(JSON.parse(decryptSecondaryData(token) ?? "null"));
  } catch {
    return null;
  }
};

/** The file a link opens. Null once the link, the connection or the person's access to the file has ended. */
export const openFileLink = async (token: string, now: Date) => {
  const link = readFileLink(token);

  if (!link) {
    return null;
  }

  const [connection, membership] = await Promise.all([
    findLiveConnection(link, now),
    getAiMembership(link.userId),
  ]);

  return connection && membership ? await readFileVersion(link.userId, link.versionId) : null;
};
