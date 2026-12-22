import { zEmail } from '@graffiti/lib/utils/zod';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { Fieldset } from '@mantine/core';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import classes from './form.module.css';

import { authClient } from '../../client/auth-client';

const ZSendConfirmationEmailFormSchema = z.object({
  email: zEmail().min(1),
});

export type TSendConfirmationEmailFormSchema = z.infer<typeof ZSendConfirmationEmailFormSchema>;

export type SendConfirmationEmailFormProps = {
  className?: string;
};

export const SendConfirmationEmailForm = ({ className }: SendConfirmationEmailFormProps) => {
  const { toast } = useToast();

  const form = useForm<TSendConfirmationEmailFormSchema>({
    values: {
      email: '',
    },
    resolver: zodResolver(ZSendConfirmationEmailFormSchema),
  });

  const isSubmitting = form.formState.isSubmitting;

  const onFormSubmit = async ({ email }: TSendConfirmationEmailFormSchema) => {
    const { error } = await authClient.sendVerificationEmail({
      email,
      callbackURL: '/verify-email',
    });

    if (error) {
      toast({
        variant: 'destructive',
        title: 'An error occurred while sending your confirmation email',
        description: 'Please try again and make sure you enter the correct email address.',
      });

      return;
    }

    toast({
      title: 'Confirmation email sent',
      description: 'A confirmation email has been sent, and it should arrive in your inbox shortly.',
      duration: 5000,
    });

    form.reset();
  };

  return (
    <Form {...form}>
      <form className={cn(classes.form, classes.spaceAboveLg, className)} onSubmit={form.handleSubmit(onFormSubmit)}>
        <Fieldset variant="unstyled" className={classes.stack} disabled={isSubmitting}>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email address</FormLabel>
                <FormControl>
                  <Input type="email" {...field} />
                </FormControl>
              </FormItem>
            )}
          />

          <FormMessage />

          <Button size="lg" type="submit" disabled={isSubmitting} loading={isSubmitting}>
            Send confirmation email
          </Button>
        </Fieldset>
      </form>
    </Form>
  );
};
