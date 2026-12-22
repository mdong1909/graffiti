import { useSession } from '@graffiti/lib/client-only/providers/session';
import { ZNameSchema } from '@graffiti/lib/types/name';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Label } from '@graffiti/ui/primitives/label';
import { SignaturePadDialog } from '@graffiti/ui/primitives/signature-pad/signature-pad-dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { Fieldset, Stack } from '@mantine/core';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import classes from './form.module.css';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { ViewerProfileView } from '~/client/viewer/views';

const ZProfileFormSchema = z.object({
  name: ZNameSchema,
  signature: z.string().min(1, { message: 'Signature Pad cannot be empty.' }),
});

export type TProfileFormSchema = z.infer<typeof ZProfileFormSchema>;

export type ProfileFormProps = {
  className?: string;
};

export const ProfileForm = ({ className }: ProfileFormProps) => {
  const { toast } = useToast();
  const { user, refreshSession } = useSession();
  const fate = useFateClient();

  const form = useForm<TProfileFormSchema>({
    values: {
      name: user.name ?? '',
      signature: user.signature || '',
    },
    resolver: zodResolver(ZProfileFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async ({ name, signature }: TProfileFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.viewer.updateProfile({
          input: {
            name,
            signature,
          },
          view: ViewerProfileView,
        }),
      );

      await refreshSession();

      toast({
        title: 'Profile updated',
        description: 'Your profile has been updated successfully.',
        duration: 5000,
      });
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting update your profile. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Form {...form}>
      <form className={cn(classes.form, className)} onSubmit={form.handleSubmit(onFormSubmit)}>
        <Fieldset variant="unstyled" className={classes.stack} disabled={isSubmitting}>
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full Name</FormLabel>
                <FormControl>
                  <Input type="text" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Stack gap="xs">
            <Label htmlFor="email" className={classes.dimmed}>
              Email
            </Label>
            <Input id="email" type="email" value={user.email} disabled />
          </Stack>

          <FormField
            control={form.control}
            name="signature"
            render={({ field: { onChange, value } }) => (
              <FormItem>
                <FormLabel>Signature</FormLabel>
                <FormControl>
                  <SignaturePadDialog
                    disabled={isSubmitting}
                    fullName={user.name ?? ''}
                    value={value}
                    onChange={(v) => onChange(v ?? '')}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </Fieldset>

        <Button type="submit" loading={isSubmitting} className={classes.alignEnd}>
          Update profile
        </Button>
      </form>
    </Form>
  );
};
