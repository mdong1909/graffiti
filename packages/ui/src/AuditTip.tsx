import { FingerprintIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { HelpTip } from "./HelpTip.tsx";

/**
 * Marks an action as audited: a fingerprint beside it saying, on hover, focus or tap, who's told
 * and that it's recorded. Pair it with the action's own mark (Graffiti puts ShieldCheck on admin
 * actions): the shield says who may do it, the fingerprint says it's kept on record. It never
 * navigates, so a tap on a phone shows the words rather than leaving the page.
 */
export function AuditTip({
  label = "Audited",
  size = 16,
  children,
}: {
  label?: string | undefined;
  size?: number | undefined;
  /** What happens, in a few words: "Rosa gets notified, and it’s recorded in the audit log." */
  children: ReactNode;
}) {
  return (
    <HelpTip label={label} size={size} icon={FingerprintIcon}>
      {children}
    </HelpTip>
  );
}
