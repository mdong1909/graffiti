import { defineShortcut, defineShortcutGroup } from "@graffiti/shared/shortcuts/define.ts";
import { ListChecksIcon } from "@phosphor-icons/react";

const IN_ISSUES = defineShortcutGroup({
  id: "issues",
  label: "In Issues",
  icon: ListChecksIcon,
  color: "indigo",
  where: "place",
});

export const NEW_ISSUE = defineShortcut({
  id: "issues.new",
  keys: "C",
  does: "New issue",
  group: IN_ISSUES,
});

export const NEXT_ISSUE = defineShortcut({
  id: "issues.next",
  keys: "J",
  does: "Next issue",
  group: IN_ISSUES,
});

export const PREVIOUS_ISSUE = defineShortcut({
  id: "issues.previous",
  keys: "K",
  does: "Previous issue",
  group: IN_ISSUES,
});

export const CLOSE_ISSUE = defineShortcut({
  id: "issues.close",
  keys: "Esc",
  does: "Close the open issue",
  label: "Back to Issues",
  group: IN_ISSUES,
});

export const CHANGE_ISSUE_OWNER = defineShortcut({
  id: "issues.owner",
  keys: "A",
  does: "Change the owner",
  group: IN_ISSUES,
});

export const TAKE_ISSUE = defineShortcut({
  id: "issues.take",
  keys: "I",
  does: "Take it yourself",
  group: IN_ISSUES,
});

export const CHANGE_ISSUE_STATUS = defineShortcut({
  id: "issues.status",
  keys: "S",
  does: "Change the status",
  group: IN_ISSUES,
});

export const CHANGE_ISSUE_DUE = defineShortcut({
  id: "issues.due",
  keys: "D",
  does: "Change the due date",
  group: IN_ISSUES,
});

export const CHANGE_ISSUE_CATEGORIES = defineShortcut({
  id: "issues.categories",
  keys: "L",
  does: "Change the tags",
  group: IN_ISSUES,
});

export const EDIT_ISSUE = defineShortcut({
  id: "issues.edit",
  keys: "E",
  does: "Edit the title",
  label: "Edit",
  group: IN_ISSUES,
});

export const WRITE_ISSUE_UPDATE = defineShortcut({
  id: "issues.update",
  keys: "R",
  does: "Write an update",
  group: IN_ISSUES,
});

export const FOLLOW_ISSUE = defineShortcut({
  id: "issues.follow",
  keys: "shift+S",
  does: "Follow or unfollow",
  group: IN_ISSUES,
});

/** The Issues page's shortcuts, for the app's own list of shortcuts. */
export const ISSUE_SHORTCUTS = [
  NEW_ISSUE,
  NEXT_ISSUE,
  PREVIOUS_ISSUE,
  CLOSE_ISSUE,
  CHANGE_ISSUE_STATUS,
  WRITE_ISSUE_UPDATE,
  FOLLOW_ISSUE,
];

/** The rest, for whoever may change more of an issue than its status. */
export const CHANGE_ISSUE_SHORTCUTS = [
  CHANGE_ISSUE_OWNER,
  TAKE_ISSUE,
  CHANGE_ISSUE_DUE,
  CHANGE_ISSUE_CATEGORIES,
  EDIT_ISSUE,
];
