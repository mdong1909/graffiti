import { EnvelopeType } from '@graffiti/db/enums';
import { formatDocumentsPath, formatTemplatesPath } from '@graffiti/lib/utils/teams';
import { Button } from '@graffiti/ui/primitives/button';
import { Checkbox } from '@graffiti/ui/primitives/checkbox';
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
import { Label } from '@graffiti/ui/primitives/label';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useRouter } from '@void/react';
import { useState } from 'react';
import { useFateClient } from 'react-fate';
import { Controller, useForm } from 'react-hook-form';

import { usePendingAction } from '~/client/envelope/use-pending-action';
import { EnvelopeIdView } from '~/client/envelope/views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { toHref } from '~/client/href';

import { useCurrentTeam } from '~/providers/team';
import classes from './dialogs.module.css';

type EnvelopeDuplicateDialogProps = {
  envelopeId: string;
  envelopeType: EnvelopeType;
  trigger?: React.ReactNode;
};

export const EnvelopeDuplicateDialog = ({ envelopeId, envelopeType, trigger }: EnvelopeDuplicateDialogProps) => {
  const router = useRouter();

  const [open, setOpen] = useState(false);

  const { toast } = useToast();
  const fate = useFateClient();
  const team = useCurrentTeam();

  const isDocument = envelopeType === EnvelopeType.DOCUMENT;

  const form = useForm({
    defaultValues: {
      includeRecipients: true,
      includeFields: true,
      includeContents: true,
    },
  });

  const includeRecipients = form.watch('includeRecipients');

  const [onDuplicate, isDuplicating] = usePendingAction(async () => {
    const { includeRecipients, includeFields, includeContents } = form.getValues();

    try {
      const duplicate = await unwrapMutation(
        fate.mutations.envelope.duplicate({
          input: {
            teamId: team.id,
            envelopeId,
            includeRecipients,
            includeFields: includeRecipients && includeFields,
            includeContents,
          },
          view: EnvelopeIdView,
        }),
      );

      toast({
        title: isDocument ? 'Document Duplicated' : 'Template Duplicated',
        description: isDocument
          ? 'Your document has been successfully duplicated.'
          : 'Your template has been successfully duplicated.',
        duration: 5000,
      });

      const path = isDocument ? formatDocumentsPath(team.url) : formatTemplatesPath(team.url);

      await router.visit(toHref(`${path}/${duplicate.envelopeId}/edit`));
      setOpen(false);
    } catch {
      toast({
        title: 'Something went wrong',
        description: isDocument
          ? 'This document could not be duplicated at this time. Please try again.'
          : 'This template could not be duplicated at this time. Please try again.',
        variant: 'destructive',
        duration: 7500,
      });
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (isDuplicating) {
          return;
        }

        setOpen(value);

        if (!value) {
          form.reset();
        }
      }}
    >
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isDocument ? <>Duplicate Document</> : <>Duplicate Template</>}</DialogTitle>
          <DialogDescription>
            {isDocument ? <>This document will be duplicated.</> : <>This template will be duplicated.</>}
          </DialogDescription>
        </DialogHeader>

        <div className={classes.stack}>
          <Controller
            control={form.control}
            name="includeRecipients"
            render={({ field }) => (
              <div className={classes.inline}>
                <Checkbox
                  id="envelopeDuplicateIncludeRecipients"
                  checked={field.value}
                  onCheckedChange={(checked) => {
                    field.onChange(checked === true);

                    if (!checked) {
                      form.setValue('includeFields', false);
                    }
                  }}
                />
                <Label htmlFor="envelopeDuplicateIncludeRecipients">Include Recipients</Label>
              </div>
            )}
          />

          <Controller
            control={form.control}
            name="includeFields"
            render={({ field }) => (
              <div className={classes.inline}>
                <Checkbox
                  id="envelopeDuplicateIncludeFields"
                  checked={field.value}
                  disabled={!includeRecipients}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                <Label
                  htmlFor="envelopeDuplicateIncludeFields"
                  className={includeRecipients ? undefined : classes.faded}
                >
                  Include Fields
                </Label>
              </div>
            )}
          />

          <Controller
            control={form.control}
            name="includeContents"
            render={({ field }) => (
              <div className={classes.inline}>
                <Checkbox
                  id="envelopeDuplicateIncludeContents"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                <Label htmlFor="envelopeDuplicateIncludeContents">Include Contents</Label>
              </div>
            )}
          />
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={isDuplicating}>
              Cancel
            </Button>
          </DialogClose>

          <Button type="button" loading={isDuplicating} onClick={onDuplicate}>
            Duplicate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
