import { AppError } from '@graffiti/lib/errors/app-error';
import { isHttpUrl, toSafeHref } from '@graffiti/lib/utils/is-http-url';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Popover, PopoverContent, PopoverTrigger } from '@graffiti/ui/primitives/popover';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { PaperclipIcon, PlusIcon, XIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useEnvelopeAttachments } from '~/client/envelope/use-envelope-attachments';
import { usePendingAction } from '~/client/envelope/use-pending-action';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useCurrentTeam } from '~/providers/team';

import classes from './document-attachments-popover.module.css';

export type DocumentAttachmentsPopoverProps = {
  envelopeId: string;
  buttonClassName?: string;
  buttonSize?: 'sm' | 'default';
};

const ZAttachmentFormSchema = z.object({
  label: z.string().min(1, 'Label is required'),
  url: z.string().url('Must be a valid URL').refine(isHttpUrl, 'URL must use the http or https protocol'),
});

type TAttachmentFormSchema = z.infer<typeof ZAttachmentFormSchema>;

export const DocumentAttachmentsPopover = ({
  envelopeId,
  buttonClassName,
  buttonSize,
}: DocumentAttachmentsPopoverProps) => {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  const fate = useFateClient();
  const team = useCurrentTeam();

  const [attachments, reloadAttachments] = useEnvelopeAttachments(team.url, envelopeId);

  const form = useForm<TAttachmentFormSchema>({
    resolver: zodResolver(ZAttachmentFormSchema),
    defaultValues: {
      label: '',
      url: '',
    },
  });

  const [onSubmit, isCreating] = usePendingAction(async (data: TAttachmentFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.envelopeAttachment.create({
          input: {
            teamId: team.id,
            envelopeId,
            data: {
              label: data.label,
              data: data.url,
            },
          },
          view: ATTACHMENT_SELECTION,
        }),
      );

      void reloadAttachments();

      form.reset();

      setIsAdding(false);

      toast({
        title: 'Success',
        description: 'Attachment added successfully.',
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  const onDeleteAttachment = async (id: string) => {
    try {
      await unwrapMutation(
        fate.mutations.envelopeAttachment.delete({
          input: {
            teamId: team.id,
            id,
          },
          delete: true,
        }),
      );

      void reloadAttachments();

      toast({
        title: 'Success',
        description: 'Attachment removed successfully.',
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn(classes.trigger, buttonClassName)} size={buttonSize}>
          <PaperclipIcon size={16} />

          <span>
            Attachments
            {attachments.length > 0 && <span className={classes.count}>({attachments.length})</span>}
          </span>
        </Button>
      </PopoverTrigger>

      <PopoverContent className={classes.content} align="end">
        <div className={classes.body}>
          <div>
            <h4 className={classes.title}>Attachments</h4>
            <p className={classes.description}>Add links to relevant documents or resources.</p>
          </div>

          {attachments.length > 0 && (
            <div className={classes.list}>
              {attachments.map((attachment) => (
                <div key={attachment.id} data-testid="envelope-attachment-item" className={classes.item}>
                  <div className={classes.itemText}>
                    <p className={classes.itemLabel}>{attachment.label}</p>
                    <a
                      href={toSafeHref(attachment.data)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={classes.itemLink}
                    >
                      {attachment.data}
                    </a>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void onDeleteAttachment(attachment.id)}
                    className={classes.remove}
                  >
                    <XIcon size={16} />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {!isAdding && (
            <Button variant="outline" size="sm" className={classes.add} onClick={() => setIsAdding(true)}>
              <PlusIcon size={16} className={classes.addIcon} />
              Add Attachment
            </Button>
          )}

          {isAdding && (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className={classes.form}>
                <FormField
                  control={form.control}
                  name="label"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input placeholder="Label" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="url"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input type="url" placeholder="URL" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className={classes.actions}>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={classes.action}
                    onClick={() => {
                      setIsAdding(false);
                      form.reset();
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" className={classes.action} loading={isCreating}>
                    Add
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

const ATTACHMENT_SELECTION = {
  id: true,
} as const;
