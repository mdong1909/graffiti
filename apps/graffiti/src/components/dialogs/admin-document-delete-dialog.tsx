import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useRouter } from '@void/react';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { AdminResultView } from '~/client/admin/documents-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import classes from './dialogs.module.css';

export type AdminDocumentDeleteDialogProps = {
  envelopeId: string;
};

export const AdminDocumentDeleteDialog = ({ envelopeId }: AdminDocumentDeleteDialogProps) => {
  const { toast } = useToast();

  const router = useRouter();

  const [reason, setReason] = useState('');

  const fate = useFateClient();

  const [isDeletingDocument, setIsDeletingDocument] = useState(false);

  const handleDeleteDocument = async () => {
    if (!reason) {
      return;
    }

    setIsDeletingDocument(true);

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

      toast({
        title: 'Document deleted',
        description: 'The Document has been deleted successfully.',
        duration: 5000,
      });

      await router.visit('/admin/documents');
    } catch {
      toast({
        title: 'An unknown error occurred',
        variant: 'destructive',
        description:
          'We encountered an unknown error while attempting to delete your document. Please try again later.',
      });
    } finally {
      setIsDeletingDocument(false);
    }
  };

  return (
    <div>
      <div>
        <Alert className={classes.alertRow} variant="neutral">
          <div>
            <AlertTitle>Delete Document</AlertTitle>
            <AlertDescription className={classes.alertSummary}>
              Delete the document. This action is irreversible so proceed with caution.
            </AlertDescription>
          </div>

          <div className={classes.noShrink}>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="destructive">Delete Document</Button>
              </DialogTrigger>

              <DialogContent>
                <DialogHeader className={classes.headerLoose}>
                  <DialogTitle>Delete Document</DialogTitle>

                  <Alert variant="destructive">
                    <AlertDescription className={classes.dangerSelection}>
                      This action is not reversible. Please be certain.
                    </AlertDescription>
                  </Alert>
                </DialogHeader>

                <div>
                  <DialogDescription>To confirm, please enter the reason</DialogDescription>

                  <Input
                    className={classes.spacedSm}
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>

                <DialogFooter>
                  <Button
                    onClick={handleDeleteDocument}
                    loading={isDeletingDocument}
                    variant="destructive"
                    disabled={!reason}
                  >
                    Delete document
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </Alert>
      </div>
    </div>
  );
};
