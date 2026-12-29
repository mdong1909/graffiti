import type { IssueMemberRow, IssueRow } from "./views";

/** Whether an issue can be given to someone, and they can be tagged on it: a contractor only on one they see. */
export const seesIssue = (
  { vendorId }: Pick<IssueMemberRow, "vendorId">,
  { vendors }: Pick<IssueRow, "vendors">,
) => !vendorId || vendors.some(({ id, isShared }) => isShared && id === vendorId);

/** The names of the vendors whose people see an issue. */
export const getSharedWith = ({ vendors }: Pick<IssueRow, "vendors">) =>
  vendors.flatMap(({ name, isShared }) => (isShared ? name : []));
