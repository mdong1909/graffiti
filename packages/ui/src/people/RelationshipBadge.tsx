import { Badge } from "../Badge.tsx";

import classes from "./RelationshipBadge.module.css";

/** How someone or a team relates to whoever is looking: "Your skip manager", "On your team". */
export interface PeopleRelationship {
  kind: string;
  label: string;
}

/** The closest relationships (your own chain, reports and team) get the accent color. */
const ACCENTED = new Set(["manager", "skip-manager", "direct-report", "org", "teammate", "team"]);

/** "Your skip manager", "On your team", "Your department", … as a badge, never cut short. */
export function RelationshipBadge({
  relationship,
  size = "sm",
}: {
  relationship: PeopleRelationship;
  size?: "xs" | "sm" | undefined;
}) {
  return (
    <Badge
      tone={ACCENTED.has(relationship.kind) ? "accent" : "neutral"}
      size={size}
      className={classes.root}
    >
      {relationship.label}
    </Badge>
  );
}
