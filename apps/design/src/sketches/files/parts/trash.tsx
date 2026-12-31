import { ConfirmModal } from "@graffiti/ui/ConfirmModal";

import type { EstateFile } from "./estate-files";

const TRASH_DAYS = 30;

/** A file that was signed or ever sent for signatures stays. */
export const canDeleteFile = ({ signing }: EstateFile) =>
  signing === null || signing.status === "draft";

type DeleteFileDialogProps = {
  /** At least one. */
  files: ReadonlyArray<EstateFile>;
  onDelete: () => void;
  onClose: () => void;
};

export const DeleteFileDialog = ({ files, onDelete, onClose }: DeleteFileDialogProps) => (
  <ConfirmModal
    opened
    onClose={onClose}
    title={files.length === 1 ? "Delete this file?" : `Delete ${files.length} files?`}
    action="Delete"
    loadingLabel="Deleting…"
    onConfirm={async () => {
      onDelete();
    }}
  >
    {files.length === 1 ? `${files[0]?.name} is` : "They’re"} removed from Files, and you can’t undo
    it. {files.length === 1 ? "It’s" : "They’re"} erased for good after {TRASH_DAYS} days.
    {files.some(({ signing }) => signing?.status === "draft") &&
      " A draft request for signatures goes too."}
  </ConfirmModal>
);
