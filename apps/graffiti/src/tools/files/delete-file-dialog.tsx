import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { TRASH_DAYS } from "./trash";
import type { FileRow } from "./views";
import { FileView } from "./views";

type DeleteFileDialogProps = {
  file: FileRow;
  onClose: () => void;
};

export const DeleteFileDialog = ({ file, onClose }: DeleteFileDialogProps) => {
  const fate = useFateClient();

  return (
    <ConfirmModal
      opened
      onClose={onClose}
      title="Delete this file?"
      action="Delete"
      onConfirm={async () => {
        await unwrapMutation(
          fate.mutations.file.trash({
            input: {
              id: file.id,
            },
            view: FileView,
          }),
        );
      }}
    >
      {file.name} goes to the trash for {TRASH_DAYS} days, then it’s gone for good.
      {file.envelopeStatus === "DRAFT" && " It also comes out of its draft request for signatures."}
    </ConfirmModal>
  );
};
