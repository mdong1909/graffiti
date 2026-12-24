/** How long a deleted file can still be put back. */
export const TRASH_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** When a file deleted then goes for good. */
export const getTrashEnd = (deletedAt: Date) => new Date(deletedAt.getTime() + TRASH_DAYS * DAY_MS);

/** A file deleted at this moment or before goes for good now. */
export const getTrashCutoff = (now: Date) => new Date(now.getTime() - TRASH_DAYS * DAY_MS);
