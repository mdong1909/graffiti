import type { FileRow } from "./views";

/** What a file can need from someone, the most pressing first. */
const FILE_NEEDS = ["sign", "refused", "replace", "ending", "draft"] as const;

export type FileNeed = (typeof FILE_NEEDS)[number];

type Viewer = {
  canSend: boolean;
  canManage: boolean;
};

/** What the file needs from this person. Null when that's nothing, or it is waiting for someone else. */
export const getFileNeed = (
  {
    isYourTurn,
    hasSignerLeft,
    envelopeStatus,
    status,
    daysLeft,
  }: Pick<FileRow, "isYourTurn" | "hasSignerLeft" | "envelopeStatus" | "status" | "daysLeft">,
  { canSend, canManage }: Viewer,
): FileNeed | null => {
  if (isYourTurn) {
    return "sign";
  }

  if (canSend && envelopeStatus === "REJECTED") {
    return "refused";
  }

  if (canSend && hasSignerLeft) {
    return "replace";
  }

  if (canSend && envelopeStatus === "DRAFT") {
    return "draft";
  }

  const isEnding = status === "ongoing" && daysLeft !== null && daysLeft <= ENDING_SOON_DAYS;

  return canManage && isEnding ? "ending" : null;
};

const ENDING_SOON_DAYS = 30;

/** The files as home shows them: the ones that need something, by what they need, then the others. */
export const splitByNeed = (files: ReadonlyArray<FileRow>, viewer: Viewer) => ({
  needs: FILE_NEEDS.flatMap((need) => {
    const held = files.filter((file) => getFileNeed(file, viewer) === need);

    return held.length > 0 ? [{ need, files: held }] : [];
  }),
  others: files.filter((file) => getFileNeed(file, viewer) === null),
});

export const formatDaysLeft = (days: number) => {
  if (days === 0) {
    return "Ends today";
  }

  return days === 1 ? "1 day left" : `${days} days left`;
};
