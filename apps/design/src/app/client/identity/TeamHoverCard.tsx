import { TeamCardOn } from "@graffiti/ui/people/TeamMark";
import type { ReactNode } from "react";

/**
 * Wraps `children` (a row or tile for the team) so hovering it shows the team's card, which
 * starts loading as the pointer arrives (`graffitiIdentity`). Names and marks open it themselves.
 */
export function TeamHoverCard({
  slug,
  name,
  children,
}: {
  slug: string;
  /** Shown while the card loads. */
  name: string;
  children: ReactNode;
}) {
  return (
    <TeamCardOn id={slug} name={name}>
      {children}
    </TeamCardOn>
  );
}
