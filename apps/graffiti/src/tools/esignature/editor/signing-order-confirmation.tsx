import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { WarningIcon } from "@phosphor-icons/react";

export type SigningOrderConfirmationProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export const SigningOrderConfirmation = ({
  open,
  onOpenChange,
  onConfirm,
}: SigningOrderConfirmationProps) => (
  <ConfirmModal
    opened={open}
    onClose={() => onOpenChange(false)}
    icon={WarningIcon}
    title="Warning"
    action="Proceed"
    onConfirm={async () => onConfirm()}
  >
    You have an assistant role on the signers list, removing the signing order will change the
    assistant role to signer.
  </ConfirmModal>
);
