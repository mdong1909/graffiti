import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Button, Stack, TextInput } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { AdminResultView } from "~/client/admin/documents-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import classes from "../ui/dialogs.module.css";

export type AdminDocumentDeleteDialogProps = {
  envelopeId: string;
};

export const AdminDocumentDeleteDialog = ({ envelopeId }: AdminDocumentDeleteDialogProps) => {
  const router = useRouter();

  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const fate = useFateClient();

  const [isDeletingDocument, setIsDeletingDocument] = useState(false);

  const handleDeleteDocument = async () => {
    if (!reason) {
      return;
    }

    setIsDeletingDocument(true);
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.adminDocument.delete({
          input: {
            id: envelopeId,
            reason,
          },
          view: AdminResultView,
        }),
      );

      await router.visit("/admin/documents");
    } catch {
      setError(
        "We encountered an unknown error while attempting to delete your document. Please try again later.",
      );
    } finally {
      setIsDeletingDocument(false);
    }
  };

  const changeOpen = (value: boolean) => {
    setIsOpen(value);
    setError(null);
  };

  return (
    <div>
      <div>
        <SettingsRow
          tone="danger"
          label="Delete Document"
          actions={
            <>
              <DialogTrigger onOpen={() => changeOpen(true)}>
                <Button color="red">Delete Document</Button>
              </DialogTrigger>
              <Dialog
                opened={isOpen}
                onClose={() => changeOpen(false)}
                icon={TrashIcon}
                title="Delete Document"
                error={error}
                footer={
                  <>
                    <Button variant="default" onClick={() => changeOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      color="red"
                      onClick={handleDeleteDocument}
                      loading={isDeletingDocument}
                      disabled={!reason}
                    >
                      Delete document
                    </Button>
                  </>
                }
              >
                <FormSection>
                  <Stack gap="md">
                    <Notice tone="danger" className={classes.dangerSelection}>
                      This action is not reversible. Please be certain.
                    </Notice>
                    <TextInput
                      type="text"
                      label="To confirm, please enter the reason"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                    />
                  </Stack>
                </FormSection>
              </Dialog>
            </>
          }
          description={
            <>Delete the document. This action is irreversible so proceed with caution.</>
          }
        />
      </div>
    </div>
  );
};
