export const ISSUES_PATH = "/issues";

/** The query parameter with the number of the issue that's open. */
export const OPEN_ISSUE_PARAM = "issue";

export const formatIssuePath = (number: number) => `${ISSUES_PATH}?${OPEN_ISSUE_PARAM}=${number}`;
