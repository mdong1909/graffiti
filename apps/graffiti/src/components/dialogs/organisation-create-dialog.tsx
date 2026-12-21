import { useSession } from '@graffiti/lib/client-only/providers/session';
import { AppError } from '@graffiti/lib/errors/app-error';
import { ZCreateOrganisationRequestSchema } from '@graffiti/lib/types/organisation/create-organisation';
import { logger } from '@graffiti/lib/utils/logger';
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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as DialogPrimitive from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { useRefresh } from '~/client/fate/refresh-context';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { OrganisationIdView } from '~/client/organisation/views';
import { useSearchParams } from '../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../src/client/use-update-search-params';

export type OrganisationCreateDialogProps = {
  trigger?: React.ReactNode;
} & Omit<DialogPrimitive.DialogProps, 'children'>;

const ZCreateOrganisationFormSchema = ZCreateOrganisationRequestSchema.pick({
  name: true,
});

export type TCreateOrganisationFormSchema = z.infer<typeof ZCreateOrganisationFormSchema>;

export const OrganisationCreateDialog = ({ trigger, ...props }: OrganisationCreateDialogProps) => {
  const { toast } = useToast();
  const { refreshSession } = useSession();

  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const actionSearchParam = searchParams?.get('action');

  const [open, setOpen] = useState(false);

  const form = useForm({
    resolver: zodResolver(ZCreateOrganisationFormSchema),
    defaultValues: {
      name: '',
    },
  });

  const fate = useFateClient();
  const refresh = useRefresh();

  const createOrganisation = async (input: { name: string }) => {
    await unwrapMutation(
      fate.mutations.organisation.create({
        input,
        view: OrganisationIdView,
      }),
    );

    await refresh();
  };

  const onFormSubmit = async ({ name }: TCreateOrganisationFormSchema) => {
    try {
      await createOrganisation({
        name,
      });

      await refreshSession();
      setOpen(false);

      toast({
        title: 'Success',
        description: 'Your organisation has been created.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      logger.error(error);

      if (error.code === 'ADMIN_RULE_BLOCKED') {
        toast({
          title: 'Organisation creation blocked',
          description: 'This change is blocked. Please contact support if you believe this is a mistake.',
          variant: 'destructive',
        });

        return;
      }

      toast({
        title: 'An unknown error occurred',
        description:
          'We encountered an unknown error while attempting to create a organisation. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    if (actionSearchParam === 'add-organisation') {
      setOpen(true);
      updateSearchParams({ action: null });
    }
  }, [actionSearchParam, open]);

  useEffect(() => {
    form.reset();
  }, [open, form]);

  return (
    <Dialog {...props} open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
        {trigger ?? (
          <Button className="flex-shrink-0" variant="secondary">
            Create organisation
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Create organisation</DialogTitle>

          <DialogDescription>Create an organisation to collaborate with teams</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className="flex h-full flex-col space-y-4" disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Organisation Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button
                  type="submit"
                  data-testid="dialog-create-organisation-button"
                  loading={form.formState.isSubmitting}
                >
                  Create
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
