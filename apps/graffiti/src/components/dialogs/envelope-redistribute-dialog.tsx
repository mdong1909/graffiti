import { DocumentStatus, EnvelopeType, SigningStatus } from '@graffiti/db/enums';
import { getRecipientType } from '@graffiti/lib/client-only/recipient-type';
import { AppError } from '@graffiti/lib/errors/app-error';
import type { TEnvelope } from '@graffiti/lib/types/envelope';
import type { TRecipientLite } from '@graffiti/lib/types/recipient';
import { recipientAbbreviation } from '@graffiti/lib/utils/recipient-formatter';
import { cn } from '@graffiti/ui/lib/utils';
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
import { Form, FormControl, FormField, FormItem, FormLabel } from '@graffiti/ui/primitives/form/form';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { match } from 'ts-pattern';
import * as z from 'zod';

import { useEnvelopeScreenRefresh } from '~/client/envelope/envelope-screen-refresh';
import { EnvelopeIdView } from '~/client/envelope/views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useCurrentTeam } from '~/providers/team';
import { getDistributeErrorMessage } from '~/utils/toast-error-messages';
import { StackAvatar } from '../general/stack-avatar';

export type EnvelopeRedistributeDialogProps = {
  envelope: Pick<TEnvelope, 'id' | 'status' | 'type'> & {
    recipients: Array<TRecipientLite>;
  };
  envelopeType?: EnvelopeType;
  trigger?: React.ReactNode;
};

const ZEnvelopeRedistributeFormSchema = z.object({
  recipients: z.array(z.number()).min(1, {
    message: 'You must select at least one item',
  }),
});

export type TEnvelopeRedistributeFormSchema = z.infer<typeof ZEnvelopeRedistributeFormSchema>;

export const EnvelopeRedistributeDialog = ({ envelope, envelopeType, trigger }: EnvelopeRedistributeDialogProps) => {
  const recipients = envelope.recipients;

  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);

  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const form = useForm<TEnvelopeRedistributeFormSchema>({
    defaultValues: {
      recipients: [],
    },
    resolver: zodResolver(ZEnvelopeRedistributeFormSchema),
  });

  const {
    handleSubmit,
    formState: { isSubmitting },
  } = form;

  const onFormSubmit = async ({ recipients }: TEnvelopeRedistributeFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.envelope.redistribute({
          input: {
            teamId: team.id,
            envelopeId: envelope.id,
            recipients,
          },
          view: EnvelopeIdView,
        }),
      );

      const successMessage = match(envelopeType)
        .with(EnvelopeType.DOCUMENT, () => ({
          title: 'Document resent',
          description: 'Your document has been resent successfully.',
        }))
        .with(EnvelopeType.TEMPLATE, () => ({
          title: 'Template resent',
          description: 'Your template has been resent successfully.',
        }))
        .otherwise(() => ({
          title: 'Envelope resent',
          description: 'Your envelope has been resent successfully.',
        }));

      toast({
        title: successMessage.title,
        description: successMessage.description,
        duration: 5000,
      });

      setIsOpen(false);

      void refresh();
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = getDistributeErrorMessage(error.code);

      toast({
        title: errorMessage.title,
        description: errorMessage.description,
        variant: 'destructive',
        duration: 7500,
      });
    }
  };

  useEffect(() => {
    if (!isOpen) {
      form.reset();
    }
  }, [isOpen]);

  if (envelope.status !== DocumentStatus.PENDING || envelope.type !== EnvelopeType.DOCUMENT) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent className="max-w-md" hideClose>
        <DialogHeader>
          <DialogTitle>Resend Document</DialogTitle>

          <DialogDescription>Send reminders to the following recipients</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={handleSubmit(onFormSubmit)}>
            <fieldset disabled={isSubmitting}>
              <FormField
                control={form.control}
                name="recipients"
                render={({ field: { value, onChange } }) => (
                  <>
                    {recipients
                      .filter((recipient) => recipient.signingStatus === SigningStatus.NOT_SIGNED)
                      .map((recipient) => (
                        <FormItem
                          key={recipient.id}
                          className="flex flex-row items-center justify-between gap-x-3 px-3"
                        >
                          <FormLabel
                            className={cn('my-2 flex items-center gap-2 font-normal', {
                              'opacity-50': !value.includes(recipient.id),
                            })}
                          >
                            <StackAvatar
                              key={recipient.id}
                              type={getRecipientType(recipient)}
                              fallbackText={recipientAbbreviation(recipient)}
                            />
                            {recipient.email}
                          </FormLabel>

                          <FormControl>
                            <Checkbox
                              className="h-5 w-5 rounded-full"
                              value={recipient.id}
                              checked={value.includes(recipient.id)}
                              onCheckedChange={(checked: boolean) =>
                                checked
                                  ? onChange([...value, recipient.id])
                                  : onChange(value.filter((v) => v !== recipient.id))
                              }
                            />
                          </FormControl>
                        </FormItem>
                      ))}
                  </>
                )}
              />

              <DialogFooter className="mt-4">
                <DialogClose asChild>
                  <Button type="button" variant="secondary" disabled={isSubmitting}>
                    Cancel
                  </Button>
                </DialogClose>

                <Button loading={isSubmitting} type="submit">
                  Send reminder
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
