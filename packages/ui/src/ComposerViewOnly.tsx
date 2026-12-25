import { LockSimpleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import type { IdentityPerson } from "./people/identity.tsx";
import { WhyOffRow } from "./WhyOff.tsx";

/**
 * What someone who can read a thread but not write to it has in the composer's place: why, led by the
 * face of whoever can (`who`), never a disabled field nobody can type into, and an `action` they can
 * take instead (ask in a side chat, propose a message).
 */
export function ComposerViewOnly({
  who,
  action,
  children,
}: {
  who?: IdentityPerson | null | undefined;
  action?: ReactNode | undefined;
  children: ReactNode;
}) {
  return <WhyOffRow reason={{ icon: LockSimpleIcon, who, words: children }} action={action} />;
}
