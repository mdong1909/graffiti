import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { getAppUrl } from '@graffiti/lib/constants/app';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { ZUpdateOrganisationRequestSchema } from '@graffiti/lib/types/organisation/update-organisation';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from '@void/react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { useFateClient } from 'react-fate';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { OrganisationIdView } from '~/client/organisation/views';
import { FormStickySaveBar } from './form-sticky-save-bar';

const ZOrganisationUpdateFormSchema = ZUpdateOrganisationRequestSchema.shape.data.pick({
  name: true,
  url: true,
});

type TOrganisationUpdateFormSchema = z.infer<typeof ZOrganisationUpdateFormSchema>;

export const OrganisationUpdateForm = () => {
  const router = useRouter();
  const organisation = useCurrentOrganisation();

  const { refreshSession } = useSession();

  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(ZOrganisationUpdateFormSchema),
    defaultValues: {
      name: organisation.name,
      url: organisation.url,
    },
  });

  const fate = useFateClient();

  const updateOrganisation = async (input: { organisationId: string; data: { name: string; url: string } }) => {
    await unwrapMutation(
      fate.mutations.organisation.update({
        input,
        view: OrganisationIdView,
      }),
    );
  };

  const onFormSubmit = async ({ name, url }: TOrganisationUpdateFormSchema) => {
    try {
      await updateOrganisation({
        data: {
          name,
          url,
        },
        organisationId: organisation.id,
      });

      await refreshSession();

      if (url !== organisation.url) {
        await router.visit(`/o/${url}/settings/general`);
      }

      toast({
        title: 'Success',
        description: 'Your organisation has been successfully updated.',
        duration: 5000,
      });

      form.reset({
        name,
        url,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.ALREADY_EXISTS) {
        form.setError('url', {
          type: 'manual',
          message: 'This URL is already in use.',
        });

        return;
      }

      if (error.code === 'ADMIN_RULE_BLOCKED') {
        toast({
          title: 'Organisation update blocked',
          description: 'This change is blocked. Please contact support if you believe this is a mistake.',
          variant: 'destructive',
        });

        return;
      }

      toast({
        title: 'An unknown error occurred',
        description:
          'We encountered an unknown error while attempting to update your organisation. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onFormSubmit)}>
        <fieldset className="flex h-full flex-col" disabled={form.formState.isSubmitting}>
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Organisation Name</FormLabel>
                <FormControl>
                  <Input className="bg-background" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="url"
            render={({ field }) => (
              <FormItem className="mt-4">
                <FormLabel required>Organisation URL</FormLabel>
                <FormControl>
                  <Input className="bg-background" {...field} />
                </FormControl>
                {!form.formState.errors.url && (
                  <span className="font-normal text-foreground/50 text-xs">
                    {field.value ? `${getAppUrl()}/o/${field.value}` : <>A unique URL to identify your organisation</>}
                  </span>
                )}

                <FormMessage />
              </FormItem>
            )}
          />

          <FormStickySaveBar
            isDirty={form.formState.isDirty}
            isSubmitting={form.formState.isSubmitting}
            onReset={() => form.reset()}
          />
        </fieldset>
      </form>
    </Form>
  );
};
