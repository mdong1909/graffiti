import { AuditButton } from "@graffiti/ui/AuditButton";
import type { ComponentProps } from "react";

import { AdminMark } from "./AdminMark.tsx";

/**
 * A button only admins see, for an action on someone else's thing on a page everyone can open:
 * the admin shield, its label and the audit fingerprint, with "Admin: " and `audit` as its
 * tooltip. `audit` says what happens and who's told: "Rosa gets notified, and it’s recorded in
 * the audit log." Pages only admins open (/admin, the review queue) use plain buttons.
 */
export function AdminButton({
  audit,
  size = "xs",
  ...props
}: { audit: string } & Omit<ComponentProps<typeof AuditButton>, "mark" | "note">) {
  return (
    <AuditButton
      mark={<AdminMark size={size === "xs" ? 14 : 16} />}
      note={`Admin: ${audit}`}
      size={size}
      {...props}
    />
  );
}
