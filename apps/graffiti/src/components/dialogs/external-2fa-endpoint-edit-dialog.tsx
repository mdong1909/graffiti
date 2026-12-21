import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { ZExternal2FAEndpointDataSchema } from '@graffiti/lib/types/external-2fa-endpoint';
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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { External2faEndpointView } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';

const ZEditExternal2FAEndpointFormSchema = ZExternal2FAEndpointDataSchema;

type TEditExternal2FAEndpointFormSchema = z.infer<typeof ZEditExternal2FAEndpointFormSchema>;

export type External2FAEndpointEditDialogProps = {
  webhookUrl: string;
  trigger: React.ReactNode;
};

export const External2FAEndpointEditDialog = ({ webhookUrl, trigger }: External2FAEndpointEditDialogProps) => {
  const { toast } = useToast();
  const team = useCurrentTeam();
  const fate = useFateClient();

  const [open, setOpen] = useState(false);

  const form = useForm<TEditExternal2FAEndpointFormSchema>({
    resolver: zodResolver(ZEditExternal2FAEndpointFormSchema),
    values: {
      webhookUrl,
    },
  });

  const onSubmit = async (data: TEditExternal2FAEndpointFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.external2faEndpoint.update({
          input: {
            teamId: team.id,
            data,
          },
          view: External2faEndpointView,
        }),
      );

      toast({
        title: 'Endpoint updated',
      });

      setOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.WEBHOOK_HTTPS_REQUIRED) {
        form.setError('webhookUrl', { message: 'The URL must use HTTPS.' });

        return;
      }

      toast({
        title: 'An error occurred',
        description: 'We could not update the endpoint. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent className="max-w-lg" position="center">
        <DialogHeader>
          <DialogTitle>Edit endpoint</DialogTitle>

          <DialogDescription>The signing secret stays the same.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="webhookUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Endpoint URL</FormLabel>

                    <FormControl>
                      <Input className="bg-background" placeholder="https://" {...field} />
                    </FormControl>

                    <FormDescription>Must use HTTPS and respond within 5 seconds.</FormDescription>

                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button type="submit" loading={form.formState.isSubmitting}>
                  Update
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
