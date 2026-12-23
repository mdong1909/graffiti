/** Whether a value fate's error carries is one of its schema's issues, which says what to change. */
function isInputIssue(issue: unknown): issue is { message: string } {
  return (
    typeof issue === "object" &&
    issue !== null &&
    "message" in issue &&
    typeof issue.message === "string" &&
    issue.message !== ""
  );
}

/**
 * What to change in input a mutation's schema refused, each thing once, or null for any other
 * error. fate's own message for one is only "Validation failed.", and its issues say what's wrong.
 */
export function refusedInput(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("issues" in error)) {
    return null;
  }
  const { issues } = error;
  if (!Array.isArray(issues) || issues.length === 0 || !issues.every(isInputIssue)) {
    return null;
  }
  return [...new Set(issues.map(({ message }) => message))].join(" ");
}
