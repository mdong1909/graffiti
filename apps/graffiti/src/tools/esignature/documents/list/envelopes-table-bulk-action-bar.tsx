import { defineShortcut, defineShortcutGroup } from "@graffiti/shared/shortcuts/define.ts";
import { useShortcut } from "@graffiti/ui/shortcuts";
import { SelectionBar } from "@graffiti/ui/tables/SelectionBar";
import { Button } from "@mantine/core";
import {
  DownloadSimpleIcon,
  EyeSlashIcon,
  TrashIcon,
  XCircleIcon,
  XIcon,
} from "@phosphor-icons/react";

export type EnvelopesTableBulkActionBarProps = {
  selectedCount: number;
  onDownloadClick?: () => void;
  onDeleteClick?: () => void;
  onCancelClick?: () => void;
  onHideClick?: () => void;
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
  onHideClick,
  onClearSelection,
}: EnvelopesTableBulkActionBarProps) => {
  // Left alone while a dialog or popover is open: Escape closes that instead.
  useShortcut(CLEAR_SELECTION, onClearSelection, { when: selectedCount > 0, inText: true });

  return (
    <SelectionBar count={selectedCount} onClear={onClearSelection}>
      {onDownloadClick && (
        <Button
          size="compact-sm"
          variant="default"
          leftSection={<DownloadSimpleIcon size={14} />}
          onClick={onDownloadClick}
        >
          Download
        </Button>
      )}

      {onCancelClick && (
        <Button
          size="compact-sm"
          variant="default"
          leftSection={<XCircleIcon size={14} />}
          onClick={onCancelClick}
        >
          Cancel
        </Button>
      )}

      {onHideClick && (
        <Button
          size="compact-sm"
          variant="default"
          leftSection={<EyeSlashIcon size={14} />}
          onClick={onHideClick}
        >
          Hide
        </Button>
      )}

      {onDeleteClick && (
        <Button
          size="compact-sm"
          variant="default"
          c="red"
          leftSection={<TrashIcon size={14} />}
          onClick={onDeleteClick}
        >
          Delete
        </Button>
      )}
    </SelectionBar>
  );
};
