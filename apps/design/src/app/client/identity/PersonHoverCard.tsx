import { PersonCardOn } from "@graffiti/ui/people/PersonAvatar";
import type { FloatingPosition } from "@mantine/core";
import type { ReactNode } from "react";

/**
 * Wraps `children` (a row or tile for the person) so hovering it shows their card, which starts
 * loading as the pointer arrives (`graffitiIdentity`). Names and avatars open it themselves.
 */
export function PersonHoverCard({
  username,
  name,
  position,
  children,
}: {
  username: string;
  /** Shown while the card loads. */
  name: string;
  /** Where the card opens, beside its target when below would cover what it's about. */
  position?: Extract<FloatingPosition, "bottom-start" | "right-start">;
  children: ReactNode;
}) {
  return (
    <PersonCardOn id={username} name={name} position={position}>
      {children}
    </PersonCardOn>
  );
}
