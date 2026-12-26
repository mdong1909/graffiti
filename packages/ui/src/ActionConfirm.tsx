import { useMountOnOpen } from "@graffiti/client/useMountOnOpen.ts";
import { useState } from "react";

import type { Action } from "./actions.ts";
import { ConfirmModal } from "./ConfirmModal.tsx";

/**
 * The confirmation for a destructive action picked from a menu, open while `action` is set. It
 * lives outside the menu, which has closed by the time it shows, and carries the item's icon.
 * Its dialog mounts the first time one is picked.
 */
export function ActionConfirm({ action, onClose }: { action: Action | null; onClose: () => void }) {
  const dialog = useMountOnOpen(action?.confirm !== undefined);
  // The last one picked, which the dialog still shows as it leaves.
  const [last, setLast] = useState(action);
  if (action && action !== last) {
    setLast(action);
  }
  const confirm = last?.confirm;
  if (!dialog.mounted || !confirm) {
    return null;
  }
  return (
    <ConfirmModal
      opened={dialog.opened}
      onClose={onClose}
      icon={last?.icon}
      title={confirm.title}
      action={confirm.action}
      loadingLabel={confirm.loadingLabel}
      onConfirm={confirm.onConfirm}
    >
      {confirm.body}
    </ConfirmModal>
  );
}
