import {
  hasPermission,
  hasSomePermission,
  SEE_ISSUES,
} from "@graffiti/shared/constants/permissions.ts";

import { getShownStatus, isSignedByAll } from "../../tools/files/file-status";
import { findFiles } from "../../tools/files/find-files.server";
import { formatFilePath } from "../../tools/files/paths";
import type { AiReader } from "./ai-reader";
import { joinLines, toLink, toName } from "./write-answer";

type AiFile = Awaited<ReturnType<typeof findFiles>>[number];

/** The files the person may see, the last added first. Nothing in the trash. */
export const findAiFiles = async (
  { connection, membership, now }: AiReader,
  ids?: ReadonlyArray<string>,
) => {
  const found = await findFiles({
    member: membership,
    viewer: {
      id: connection.userId,
      canManage: hasPermission(membership, "files.manage"),
      canSeeIssues: hasSomePermission(membership, SEE_ISSUES),
    },
    ids,
    now,
  });

  return found.filter(({ deletedOn }) => deletedOn === null);
};

const getFileStatus = (file: AiFile) => {
  if (file.lockedUntil !== null) {
    return "sealed bid";
  }

  if (file.tenderId !== null) {
    return "bid";
  }

  const status = getShownStatus(file);

  if (status?.label === "Draft") {
    return "draft, not sent for signing";
  }

  if (status?.label === "Pending") {
    return isSignedByAll(file)
      ? "signed by everyone"
      : `waiting for signatures, ${file.signedCount} of ${file.signerCount} signed`;
  }

  if (status?.label === "Rejected") {
    return "not signed, someone refused";
  }

  if (status?.label === "Cancelled") {
    return "not signed, the request was cancelled";
  }

  return status ? "signed" : "not a signed document";
};

export const describeFile = (file: AiFile) =>
  joinLines([
    `${file.name} (${file.isPhoto ? "photo" : "PDF"})`,
    `file id: ${file.id}`,
    `status: ${getFileStatus(file)}`,
    file.vendor && `vendor: ${file.vendor}`,
    file.broker && `broker: ${file.broker}`,
    file.categories.length > 0 && `tags: ${file.categories.join(", ")}`,
    file.lockedUntil === null
      ? `added: ${file.addedOn} by ${toName(file.addedBy)}`
      : `opens: ${file.addedOn}, when its tender closes`,
    file.signedOn && `signed: ${file.signedOn}`,
    file.description && `description: ${file.description}`,
    file.issues.length > 0 && `issues: ${file.issues.map(({ number }) => number).join(", ")}`,
    toLink(formatFilePath(file.id)),
  ]);
