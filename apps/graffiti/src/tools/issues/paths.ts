export const ISSUES_PATH = "/issues";

/** The query parameter with the number of the issue that's open. */
export const OPEN_ISSUE_PARAM = "issue";

/** The query parameter with the id of the project whose issues are listed. */
export const OPEN_PROJECT_PARAM = "project";

export const formatIssuePath = (number: number) => `${ISSUES_PATH}?${OPEN_ISSUE_PARAM}=${number}`;

export const formatProjectPath = (id: string) => `${ISSUES_PATH}?${OPEN_PROJECT_PARAM}=${id}`;
