import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button } from "@mantine/core";
import { UsersIcon } from "@phosphor-icons/react";

import { describeSaveFailure } from "./describe-save-failure";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { EnvelopeEditorRecipientForm } from "./envelope-editor-recipient-form";

type ManageSignersDialogProps = {
  opened: boolean;
  onClose: () => void;
};

/** Changes save as they're made, so there is nothing to cancel. */
export const ManageSignersDialog = ({ opened, onClose }: ManageSignersDialogProps) => {
  const { editorRecipients, autosaveFailure } = useCurrentEnvelopeEditor();

  const problem = autosaveFailure && describeSaveFailure(autosaveFailure);

  const onDone = async () => {
    const isValid = await editorRecipients.form.trigger();

    if (isValid) {
      onClose();
    }
  };

  return (
    <Dialog
      opened={opened}
      onClose={onClose}
      size="lg"
      icon={UsersIcon}
      title="Manage signers"
      description="Who signs, and who only gets a copy once it’s signed."
      note="Removing a signer removes their fields."
      error={problem?.title}
      onSubmit={(event) => {
        event.preventDefault();
        void onDone();
      }}
      footer={<Button type="submit">Done</Button>}
    >
      <FormSection>
        <EnvelopeEditorRecipientForm />
      </FormSection>
    </Dialog>
  );
};
