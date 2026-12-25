import { Badge } from "../Badge.tsx";

/** How someone or a team relates to whoever is looking: "Your skip manager", "On your team". */
export interface PeopleRelationship {
  kind: string;
  label: string;
}

/** The closest relationships (your own chain, reports and team) are blue. */
const ACCENTED = new Set(["manager", "skip-manager", "direct-report", "org", "teammate", "team"]);

/** "Your skip manager", "On your team", "Your department", … as a badge. */
export function RelationshipBadge({
  relationship,
  size = "sm",
}: {
  relationship: PeopleRelationship;
  size?: "xs" | "sm" | undefined;
}) {
  return (
    <Badge tone={ACCENTED.has(relationship.kind) ? "info" : "neutral"} size={size}>
      {relationship.label}
    </Badge>
  );
}
