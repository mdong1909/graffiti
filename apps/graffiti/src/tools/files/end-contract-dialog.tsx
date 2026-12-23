import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { FlagCheckeredIcon } from "@phosphor-icons/react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import type { FiledContract } from "./views";
import { FiledDocumentView } from "./views";

type EndContractDialogProps = {
  contract: FiledContract;
  onClose: () => void;
};

export const EndContractDialog = ({ contract, onClose }: EndContractDialogProps) => {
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
          fate.mutations.filedDocument.end({
            input: {
              id: contract.id,
            },
            view: FiledDocumentView,
          }),
        );
      }}
    >
      {contract.name} moves to Ended from today. Its file stays here.
    </ConfirmModal>
  );
};
