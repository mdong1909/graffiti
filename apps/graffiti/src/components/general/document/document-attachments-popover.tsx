import { AppError } from '@graffiti/lib/errors/app-error';
import { isHttpUrl, toSafeHref } from '@graffiti/lib/utils/is-http-url';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Popover, PopoverContent, PopoverTrigger } from '@graffiti/ui/primitives/popover';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { Paperclip, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useEnvelopeAttachments } from '~/client/envelope/use-envelope-attachments';
import { usePendingAction } from '~/client/envelope/use-pending-action';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useCurrentTeam } from '~/providers/team';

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
        <Button variant="outline" className={cn('gap-2', buttonClassName)} size={buttonSize}>
          <Paperclip className="h-4 w-4" />

          <span>
            Attachments
            {attachments.length > 0 && <span className="ml-1">({attachments.length})</span>}
          </span>
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-96" align="end">
        <div className="space-y-4">
          <div>
            <h4 className="font-medium">Attachments</h4>
            <p className="mt-1 text-muted-foreground text-sm">Add links to relevant documents or resources.</p>
          </div>

          {attachments.length > 0 && (
            <div className="space-y-2">
              {attachments.map((attachment) => (
                <div
                  key={attachment.id}
                  className="flex items-center justify-between rounded-md border border-border p-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-sm">{attachment.label}</p>
                    <a
                      href={toSafeHref(attachment.data)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate text-muted-foreground text-xs underline hover:text-foreground"
                    >
                      {attachment.data}
                    </a>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void onDeleteAttachment(attachment.id)}
                    className="ml-2 h-8 w-8 p-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {!isAdding && (
            <Button variant="outline" size="sm" className="w-full" onClick={() => setIsAdding(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Attachment
            </Button>
          )}

          {isAdding && (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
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

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setIsAdding(false);
                      form.reset();
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" className="flex-1" loading={isCreating}>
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
