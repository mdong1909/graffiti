import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { Group, VisuallyHidden } from "@mantine/core";
import { DownloadSimpleIcon, TrashIcon, XCircleIcon, XIcon } from "@phosphor-icons/react";
import { useEffect } from "react";

import classes from "../../../../client/ui/tables.module.css";

export type EnvelopesTableBulkActionBarProps = {
  selectedCount: number;
  onDownloadClick?: () => void;
  onDeleteClick?: () => void;
  onCancelClick?: () => void;
  onClearSelection: () => void;
};

export const EnvelopesTableBulkActionBar = ({
  selectedCount,
  onDownloadClick,
  onDeleteClick,
  onCancelClick,
  onClearSelection,
}: EnvelopesTableBulkActionBarProps) => {
  useEffect(() => {
    if (selectedCount === 0) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      // Dialogs and popovers call preventDefault when they close on Escape, so
      // this only clears the selection when nothing else consumed the key press.
      if (event.key === "Escape" && !event.defaultPrevented) {
        onClearSelection();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedCount, onClearSelection]);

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
          variant="ghost"
          size="sm"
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
          variant="ghost"
          size="sm"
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
          variant="ghost"
          size="sm"
          onClick={onDeleteClick}
          className={cn(classes.bulkButton, classes.bulkDelete)}
        >
          <TrashIcon size={16} className={classes.bulkIcon} />
          Delete
        </Button>
      )}

      <div className={classes.bulkDivider} />

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onClearSelection}
        aria-label="Clear selection"
        className={classes.bulkClear}
      >
        <XIcon size={16} className={classes.bulkIcon} />
      </Button>
    </div>
  );
};
