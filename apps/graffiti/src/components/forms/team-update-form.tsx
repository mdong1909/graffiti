import { getAppUrl } from '@graffiti/lib/constants/app';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { ZUpdateTeamRequestSchema } from '@graffiti/lib/types/team/update-team.types';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from '@void/react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { TeamIdView } from '~/client/team/views';

import { FormStickySaveBar } from './form-sticky-save-bar';

export type UpdateTeamDialogProps = {
  teamId: number;
  teamName: string;
  teamUrl: string;
};

const ZTeamUpdateFormSchema = ZUpdateTeamRequestSchema.shape.data.pick({
  name: true,
  url: true,
});

type TTeamUpdateFormSchema = z.infer<typeof ZTeamUpdateFormSchema>;

export const TeamUpdateForm = ({ teamId, teamName, teamUrl }: UpdateTeamDialogProps) => {
  const router = useRouter();
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(ZTeamUpdateFormSchema),
    defaultValues: {
      name: teamName,
      url: teamUrl,
    },
  });

  const fate = useFateClient();

  const onFormSubmit = async ({ name, url }: TTeamUpdateFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.team.update({
          input: {
            data: {
              name,
              url,
            },
            teamId,
          },
          view: TeamIdView,
        }),
      );

      toast({
        title: 'Success',
        description: 'Your team has been successfully updated.',
        duration: 5000,
      });

      form.reset({
        name,
        url,
      });

      if (url !== teamUrl) {
        await router.visit(`/t/${url}/settings/general`);
      }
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
          title: 'Team update blocked',
          description: 'This change is blocked. Please contact support if you believe this is a mistake.',
          variant: 'destructive',
        });

        return;
      }

      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to update your team. Please try again later.',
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
                <FormLabel required>Team Name</FormLabel>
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
                <FormLabel required>Team URL</FormLabel>
                <FormControl>
                  <Input className="bg-background" {...field} />
                </FormControl>
                {!form.formState.errors.url && (
                  <span className="font-normal text-foreground/50 text-xs">
                    {field.value ? `${getAppUrl()}/t/${field.value}` : <>A unique URL to identify your team</>}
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
