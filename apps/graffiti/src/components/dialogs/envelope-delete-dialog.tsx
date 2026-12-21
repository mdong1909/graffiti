import { DocumentStatus, EnvelopeType } from '@graffiti/db/enums';
import { useLimits } from '@graffiti/ee/server-only/limits/provider/client';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { match, P } from 'ts-pattern';

import { usePendingAction } from '~/client/envelope/use-pending-action';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useCurrentTeam } from '~/providers/team';

type EnvelopeDeleteDialogProps = {
  id: string;
  type: EnvelopeType;
  trigger?: React.ReactNode;
  onDelete?: () => Promise<void> | void;
  status: DocumentStatus;
  title: string;
  canManageDocument: boolean;
};

export const EnvelopeDeleteDialog = ({
  id,
  type,
  trigger,
  onDelete,
  status,
  title,
  canManageDocument,
}: EnvelopeDeleteDialogProps) => {
  const { toast } = useToast();
  const { refreshLimits } = useLimits();
  const fate = useFateClient();
  const team = useCurrentTeam();
  const deleteMessage = 'delete';

  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isDeleteEnabled, setIsDeleteEnabled] = useState(status === DocumentStatus.DRAFT);

  const isDocument = type === EnvelopeType.DOCUMENT;

  const [deleteEnvelope, isPending] = usePendingAction(async () => {
    try {
      await unwrapMutation(
        fate.mutations.envelope.delete({
          input: {
            teamId: team.id,
            id: `${team.id}:${id}`,
          },
          delete: true,
        }),
      );
    } catch {
      toast({
        title: 'Something went wrong',
        description: isDocument
          ? 'This document could not be deleted at this time. Please try again.'
          : 'This template could not be deleted at this time. Please try again.',
        variant: 'destructive',
        duration: 7500,
      });

      return;
    }

    void refreshLimits();

    toast({
      title: canManageDocument
        ? isDocument
          ? 'Document deleted'
          : 'Template deleted'
        : isDocument
          ? 'Document hidden'
          : 'Template hidden',
      description: canManageDocument
        ? `"${title}" has been successfully deleted`
        : `"${title}" has been successfully hidden`,
      duration: 5000,
    });

    await onDelete?.();

    setOpen(false);
  });

  useEffect(() => {
    if (open) {
      setInputValue('');
      setIsDeleteEnabled(status === DocumentStatus.DRAFT);
    }
  }, [open, status]);

  const onInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(event.target.value);
    setIsDeleteEnabled(event.target.value === deleteMessage);
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isPending && setOpen(value)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription>
            {canManageDocument ? (
              <>
                You are about to delete <strong>"{title}"</strong>
              </>
            ) : (
              <>
                You are about to hide <strong>"{title}"</strong>
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {canManageDocument ? (
          <Alert variant="warning" className="-mt-1">
            {match(status)
              .with(DocumentStatus.DRAFT, () => (
                <AlertDescription>
                  {type === EnvelopeType.DOCUMENT ? (
                    <>
                      Please note that this action is <strong>irreversible</strong>. Once confirmed, this document will
                      be permanently deleted.
                    </>
                  ) : (
                    <>
                      Please note that this action is <strong>irreversible</strong>. Once confirmed, this template will
                      be permanently deleted.
                    </>
                  )}
                </AlertDescription>
              ))
              .with(DocumentStatus.PENDING, () => (
                <AlertDescription>
                  <p>
                    Please note that this action is <strong>irreversible</strong>.
                  </p>

                  <p className="mt-1">Once confirmed, the following will occur:</p>

                  <ul className="mt-0.5 list-inside list-disc">
                    <li>Document will be permanently deleted</li>
                    <li>Document signing process will be cancelled</li>
                    <li>All inserted signatures will be voided</li>
                    <li>All recipients will be notified</li>
                  </ul>
                </AlertDescription>
              ))
              .with(P.union(DocumentStatus.COMPLETED, DocumentStatus.REJECTED, DocumentStatus.CANCELLED), () => (
                <AlertDescription>
                  <p>By deleting this document, the following will occur:</p>

                  <ul className="mt-0.5 list-inside list-disc">
                    <li>The document will be hidden from your account</li>
                    <li>Recipients will still retain their copy of the document</li>
                  </ul>
                </AlertDescription>
              ))
              .exhaustive()}
          </Alert>
        ) : (
          <Alert variant="warning" className="-mt-1">
            <AlertDescription>Please contact support if you would like to revert this action.</AlertDescription>
          </Alert>
        )}

        {status !== DocumentStatus.DRAFT && canManageDocument && (
          <Input
            type="text"
            value={inputValue}
            onChange={onInputChange}
            placeholder={`Please type ${`'${deleteMessage}'`} to confirm`}
          />
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={isPending}>
              Cancel
            </Button>
          </DialogClose>

          <Button
            type="button"
            loading={isPending}
            onClick={() => void deleteEnvelope()}
            disabled={!isDeleteEnabled && canManageDocument}
            variant="destructive"
          >
            {canManageDocument ? <>Delete</> : <>Hide</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
