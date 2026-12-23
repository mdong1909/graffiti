import { defineShortcut, defineShortcutGroup } from "@graffiti/shared/shortcuts/define.ts";
import { useShortcut } from "@graffiti/ui/shortcuts";
import { Button, Group, VisuallyHidden } from "@mantine/core";
import { DownloadSimpleIcon, TrashIcon, XCircleIcon, XIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import classes from "../../../../client/ui/tables.module.css";

export type EnvelopesTableBulkActionBarProps = {
  selectedCount: number;
  onDownloadClick?: () => void;
  onDeleteClick?: () => void;
  onCancelClick?: () => void;
  onClearSelection: () => void;
};

const CLEAR_SELECTION = defineShortcut({
  id: "documents.clear-selection",
  keys: "Esc",
  does: "Clear the selection",
  group: defineShortcutGroup({
    id: "selected-documents",
    label: "With documents selected",
    icon: XIcon,
    color: "blue",
    where: "place",
  }),
});

export const EnvelopesTableBulkActionBar = ({
  selectedCount,
  onDownloadClick,
  onDeleteClick,
  onCancelClick,
  onClearSelection,
}: EnvelopesTableBulkActionBarProps) => {
  // Left alone while a dialog or popover is open: Escape closes that instead.
  useShortcut(CLEAR_SELECTION, onClearSelection, { when: selectedCount > 0, inText: true });

  if (selectedCount === 0) {
    return null;
  }

  return (
    <div className={classes.bulkBar}>
      <Group gap="xs" px="xs" wrap="nowrap">
        <VisuallyHidden component="span" aria-live="polite">
          {selectedCount} selected
        </VisuallyHidden>
        <span aria-hidden="true" className={classes.bulkCount}>
          {selectedCount}
        </span>
        <span aria-hidden="true" className={classes.bulkLabel}>
          selected
        </span>
      </Group>

      <div className={classes.bulkDivider} />

      {onDownloadClick && (
        <Button
          type="button"
          variant="subtle"
          color="gray"
          size="xs"
          onClick={onDownloadClick}
          className={classes.bulkButton}
        >
          <DownloadSimpleIcon size={16} className={classes.bulkIcon} />
          Download
        </Button>
      )}

      {onCancelClick && (
        <Button
          type="button"
          variant="subtle"
          color="gray"
          size="xs"
          onClick={onCancelClick}
          className={classes.bulkButton}
        >
          <XCircleIcon size={16} className={classes.bulkIcon} />
          Cancel
        </Button>
      )}

      {onDeleteClick && (
        <Button
          type="button"
          variant="subtle"
          color="gray"
          size="xs"
          onClick={onDeleteClick}
          className={clsx(classes.bulkButton, classes.bulkDelete)}
        >
          <TrashIcon size={16} className={classes.bulkIcon} />
          Delete
        </Button>
      )}

      <div className={classes.bulkDivider} />

      <Button
        type="button"
        variant="subtle"
        color="gray"
        size="xs"
        onClick={onClearSelection}
        aria-label="Clear selection"
        className={classes.bulkClear}
      >
        <XIcon size={16} className={classes.bulkIcon} />
      </Button>
    </div>
  );
};
