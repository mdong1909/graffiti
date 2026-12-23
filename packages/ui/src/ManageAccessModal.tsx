import { OVERLAY_SIZES } from "@graffiti/shared/form.ts";
import { Modal } from "@mantine/core";
import type { ComponentProps } from "react";

import { ManageAccess } from "./ManageAccess.tsx";
import type { AccessWrites } from "./ManageAccess.tsx";

import classes from "./ManageAccess.module.css";

/**
 * `ManageAccess` as a dialog, opened from a record's ⋯ menu → Manage access. A `md` dialog, and
 * the whole screen on phones. `ManageAccess` draws the header and footer every overlay has. Its footer runs along the bottom edge: Done while nothing is
 * staged, then what Save does, Cancel, and Share or Save.
 */
export function ManageAccessModal({
  opened,
  onClose,
  ...access
}: Omit<ComponentProps<typeof ManageAccess>, "onClose" | keyof AccessWrites> &
  AccessWrites & {
    opened: boolean;
    onClose: () => void;
  }) {
  return (
    <Modal.Root
      variant="form"
      opened={opened}
      onClose={onClose}
      size={OVERLAY_SIZES.md}
      centered
      classNames={{ content: classes.content }}
    >
      <Modal.Overlay />
      <Modal.Content aria-label="Manage access">
        <ManageAccess {...access} onClose={onClose} />
      </Modal.Content>
    </Modal.Root>
  );
}
