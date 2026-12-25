import type { FileRow } from "./views";

/** What a file can need from someone, the most pressing first. */
const FILE_NEEDS = ["sign", "refused", "replace", "ending", "draft", "category"] as const;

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
    unsureCategories,
  }: Pick<
    FileRow,
    "isYourTurn" | "hasSignerLeft" | "envelopeStatus" | "status" | "daysLeft" | "unsureCategories"
  >,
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

  if (canManage && isEnding) {
    return "ending";
  }

  return canManage && unsureCategories.length > 0 ? "category" : null;
};

const ENDING_SOON_DAYS = 30;

export type NeedGroup = {
  need: FileNeed;
  /** At least one. */
  files: ReadonlyArray<FileRow>;
};

/** The files that need something from this person, by what they need. */
export const groupByNeed = (files: ReadonlyArray<FileRow>, viewer: Viewer): Array<NeedGroup> =>
  FILE_NEEDS.flatMap((need) => {
    const held = files.filter((file) => getFileNeed(file, viewer) === need);

    return held.length > 0 ? [{ need, files: held }] : [];
  });

export const formatDaysLeft = (days: number) => {
  if (days === 0) {
    return "Ends today";
  }

  return days === 1 ? "1 day left" : `${days} days left`;
};
