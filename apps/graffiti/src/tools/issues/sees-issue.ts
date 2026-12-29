import type { IssueMemberRow, IssueRow } from "./views";

/** Whether an issue can be given to someone, and they can be tagged on it: a contractor only on one they see. */
export const seesIssue = (
  { vendorId }: Pick<IssueMemberRow, "vendorId">,
  { sharedWith }: Pick<IssueRow, "sharedWith">,
) => !vendorId || sharedWith.some(({ id }) => id === vendorId);

/** The names of the vendors whose people see an issue. */
export const getSharedWith = ({ sharedWith }: Pick<IssueRow, "sharedWith">) =>
  sharedWith.map(({ name }) => name);
