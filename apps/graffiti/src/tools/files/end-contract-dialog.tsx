import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { FlagCheckeredIcon } from "@phosphor-icons/react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import type { FileRow } from "./views";
import { FileView } from "./views";

type EndContractDialogProps = {
  file: FileRow;
  onClose: () => void;
};

export const EndContractDialog = ({ file, onClose }: EndContractDialogProps) => {
  const fate = useFateClient();

  return (
    <ConfirmModal
      opened
      onClose={onClose}
      icon={FlagCheckeredIcon}
      title="Mark this contract ended?"
      action="Mark ended"
      onConfirm={async () => {
        await unwrapMutation(
          fate.mutations.file.end({
            input: {
              id: file.id,
            },
            view: FileView,
          }),
        );
      }}
    >
      {file.name} moves to Ended from today. Its file stays here.
    </ConfirmModal>
  );
};
