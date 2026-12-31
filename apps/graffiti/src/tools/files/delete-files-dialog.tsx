import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { TRASH_DAYS } from "./trash";
import type { FileRow } from "./views";
import { FileView } from "./views";

type DeleteFilesDialogProps = {
  /** At least one. */
  files: ReadonlyArray<FileRow>;
  onDeleted?: () => void;
  /** At least one is gone, so the page is out of date. */
  onChanged: () => Promise<void>;
  onClose: () => void;
};

export const DeleteFilesDialog = ({
  files,
  onDeleted,
  onChanged,
  onClose,
}: DeleteFilesDialogProps) => {
  const fate = useFateClient();
  const isOne = files.length === 1;

  return (
    <ConfirmModal
      opened
      onClose={onClose}
      title={isOne ? "Delete this file?" : `Delete ${files.length} files?`}
      action="Delete"
      loadingLabel="Deleting…"
      onConfirm={async () => {
        // One at a time, so if one is refused the ones before it are gone and the rest stay picked.
        try {
          for (const { id } of files) {
            await unwrapMutation(
              fate.mutations.file.trash({
                input: {
                  id,
                },
                view: FileView,
              }),
            );
          }
        } finally {
          void onChanged();
        }

        onDeleted?.();
      }}
    >
      {isOne ? `${files[0].name} is` : "They’re"} removed from Files, and you can’t undo it.{" "}
      {isOne ? "It’s" : "They’re"} erased for good after {TRASH_DAYS} days.
      {files.some(({ envelopeStatus }) => envelopeStatus === "DRAFT") &&
        (isOne
          ? " It also comes out of its draft request for signatures."
          : " Drafts also come out of their requests for signatures.")}
    </ConfirmModal>
  );
};
