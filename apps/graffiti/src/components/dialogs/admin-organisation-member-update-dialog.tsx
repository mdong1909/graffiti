import { OrganisationMemberRole } from '@graffiti/db/enums';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as DialogPrimitive from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { match } from 'ts-pattern';
import { z } from 'zod';

import { AdminOrganisationView } from '~/client/admin/organisations-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

export type AdminOrganisationMemberUpdateDialogProps = {
  trigger?: React.ReactNode;
  organisationId: string;
  organisationMember: {
    userId: number;
    userName: string | null;
    userEmail: string;
    organisationRole: OrganisationMemberRole;
  };
  isOwner: boolean;
} & Omit<DialogPrimitive.DialogProps, 'children'>;

const ZUpdateOrganisationMemberFormSchema = z.object({
  role: z.enum(['OWNER', 'ADMIN', 'MANAGER', 'MEMBER']),
});

type ZUpdateOrganisationMemberSchema = z.infer<typeof ZUpdateOrganisationMemberFormSchema>;

export const AdminOrganisationMemberUpdateDialog = ({
  trigger,
  organisationId,
  organisationMember,
  isOwner,
  ...props
}: AdminOrganisationMemberUpdateDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();
  const fate = useFateClient();

  // Determine the current role value for the form
  const currentRoleValue = isOwner ? 'OWNER' : organisationMember.organisationRole;
  const organisationMemberName = organisationMember.userName ?? organisationMember.userEmail;

  const form = useForm<ZUpdateOrganisationMemberSchema>({
    resolver: zodResolver(ZUpdateOrganisationMemberFormSchema),
    defaultValues: {
      role: currentRoleValue,
    },
  });

  const onFormSubmit = async ({ role }: ZUpdateOrganisationMemberSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.adminOrganisationMember.updateRole({
          input: {
            organisationId,
            userId: organisationMember.userId,
            role,
          },
          view: AdminOrganisationView,
        }),
      );

      const roleLabel = match(role)
        .with('OWNER', () => 'Owner')
        .with(OrganisationMemberRole.ADMIN, () => 'Admin')
        .with(OrganisationMemberRole.MANAGER, () => 'Manager')
        .with(OrganisationMemberRole.MEMBER, () => 'Member')
        .exhaustive();

      toast({
        title: 'Success',
        description:
          role === 'OWNER'
            ? `Ownership transferred to ${organisationMemberName}.`
            : `Updated ${organisationMemberName} to ${roleLabel}.`,
        duration: 5000,
      });

      setOpen(false);
    } catch (error) {
      logger.error(error);

      toast({
        title: 'An unknown error occurred',
        description:
          'We encountered an unknown error while attempting to update this organisation member. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    if (!open) {
      return;
    }

    form.reset({
      role: currentRoleValue,
    });
  }, [open, currentRoleValue, form]);

  return (
    <Dialog {...props} open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger ?? <Button variant="secondary">Update role</Button>}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Update organisation member</DialogTitle>

          <DialogDescription className="mt-4">
            You are currently updating <span className="font-bold">{organisationMemberName}</span>.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className="flex h-full flex-col" disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem className="w-full">
                    <FormLabel required>Role</FormLabel>
                    <FormControl>
                      <Select {...field} onValueChange={field.onChange}>
                        <SelectTrigger className="text-muted-foreground">
                          <SelectValue />
                        </SelectTrigger>

                        <SelectContent className="w-full" position="popper">
                          <SelectItem value="OWNER">Owner</SelectItem>
                          <SelectItem value={OrganisationMemberRole.ADMIN}>Admin</SelectItem>
                          <SelectItem value={OrganisationMemberRole.MANAGER}>Manager</SelectItem>
                          <SelectItem value={OrganisationMemberRole.MEMBER}>Member</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="mt-4">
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
