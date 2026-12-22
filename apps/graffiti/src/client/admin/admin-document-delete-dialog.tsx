import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { Input } from "@graffiti/ui/primitives/input";
import { Notice } from "@graffiti/ui/primitives/notice";
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
import { useRouter } from "@void/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { AdminResultView } from "~/client/admin/documents-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import classes from "../ui/dialogs.module.css";

export type AdminDocumentDeleteDialogProps = {
  envelopeId: string;
};

export const AdminDocumentDeleteDialog = ({ envelopeId }: AdminDocumentDeleteDialogProps) => {
  const router = useRouter();

  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div>
      <div>
        <SettingsRow
          tone="danger"
          label="Delete Document"
          actions={
            <Dialog onOpenChange={() => setError(null)}>
              <DialogTrigger asChild>
                <Button variant="destructive">Delete Document</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader className={classes.headerLoose}>
                  <DialogTitle>Delete Document</DialogTitle>
                  <Notice tone="danger" className={classes.dangerSelection}>
                    This action is not reversible. Please be certain.
                  </Notice>
                </DialogHeader>
                <div>
                  <DialogDescription>To confirm, please enter the reason</DialogDescription>
                  <Input type="text" value={reason} onChange={(e) => setReason(e.target.value)} />
                </div>
                <DialogFooter>
                  {error && (
                    <div className={classes.grow}>
                      <ControlNote>{error}</ControlNote>
                    </div>
                  )}

                  <Button
                    onClick={handleDeleteDocument}
                    loading={isDeletingDocument}
                    disabled={!reason}
                  >
                    Delete document
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          }
          description={
            <>Delete the document. This action is irreversible so proceed with caution.</>
          }
        />
      </div>
    </div>
  );
};
