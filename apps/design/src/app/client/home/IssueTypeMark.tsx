import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Mark } from "@graffiti/ui/Mark";
import type { MarkSize } from "@graffiti/ui/Mark";
import {
  ArrowFatUpIcon,
  ArrowsClockwiseIcon,
  BookmarkSimpleIcon,
  BugIcon,
  CheckSquareIcon,
  KanbanIcon,
  KeyIcon,
  LightningIcon,
  SirenIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

interface IssueTypeLook {
  icon: Icon;
  color: ToolColor;
}

/** Jira's issue types, as Phosphor icons in Jira's own colors for each. */
const ISSUE_TYPES = new Map<string, IssueTypeLook>(
  Object.entries({
    bug: { icon: BugIcon, color: "red" },
    story: { icon: BookmarkSimpleIcon, color: "green" },
    task: { icon: CheckSquareIcon, color: "blue" },
    "sub-task": { icon: CheckSquareIcon, color: "cyan" },
    subtask: { icon: CheckSquareIcon, color: "cyan" },
    epic: { icon: LightningIcon, color: "grape" },
    "change request": { icon: ArrowsClockwiseIcon, color: "orange" },
    "access request": { icon: KeyIcon, color: "yellow" },
    improvement: { icon: ArrowFatUpIcon, color: "teal" },
    "new feature": { icon: ArrowFatUpIcon, color: "teal" },
    feature: { icon: ArrowFatUpIcon, color: "teal" },
    incident: { icon: SirenIcon, color: "red" },
  } satisfies Record<string, IssueTypeLook>),
);

/** Any other type: Jira's own mark. */
const OTHER: IssueTypeLook = { icon: KanbanIcon, color: "indigo" };

/** A Jira issue's type as its mark in a row, or its page's at `lg`, so a bug and a story differ. */
export function IssueTypeMark({
  type,
  size,
}: {
  type: string | null | undefined;
  size?: MarkSize | undefined;
}) {
  const { icon, color } = (type && ISSUE_TYPES.get(type.toLowerCase())) || OTHER;
  return <Mark color={color} icon={icon} size={size} label={type ?? "Jira issue"} />;
}
