import { TeamMemberRole } from '@graffiti/db/enums';
import { logger } from '@graffiti/lib/utils/logger';
import { Button } from '@graffiti/ui/primitives/button';
import type { DialogProps } from '@graffiti/ui/primitives/dialog';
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
import { Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { match } from 'ts-pattern';
import { z } from 'zod';

import { AdminTeamView } from '~/client/admin/teams-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import classes from './dialogs.module.css';

export type AdminTeamMemberUpdateDialogProps = {
  trigger?: React.ReactNode;
  teamId: number;
  teamMember: {
    userId: number;
    userName: string | null;
    userEmail: string;
    teamRole: TeamMemberRole;
  };
  isOwner: boolean;
} & Omit<DialogProps, 'children'>;

const ZUpdateTeamMemberFormSchema = z.object({
  role: z.enum(['OWNER', 'ADMIN', 'MANAGER', 'MEMBER']),
});

type TUpdateTeamMemberFormSchema = z.infer<typeof ZUpdateTeamMemberFormSchema>;

export const AdminTeamMemberUpdateDialog = ({
  trigger,
  teamId,
  teamMember,
  isOwner,
  ...props
}: AdminTeamMemberUpdateDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();
  const fate = useFateClient();

  const currentRoleValue = isOwner ? 'OWNER' : teamMember.teamRole;
  const teamMemberName = teamMember.userName ?? teamMember.userEmail;

  const form = useForm<TUpdateTeamMemberFormSchema>({
    resolver: zodResolver(ZUpdateTeamMemberFormSchema),
    defaultValues: {
      role: currentRoleValue,
    },
  });

  const onFormSubmit = async ({ role }: TUpdateTeamMemberFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.adminTeamMember.updateRole({
          input: {
            teamId,
            userId: teamMember.userId,
            role,
          },
          view: AdminTeamView,
        }),
      );

      const roleLabel = match(role)
        .with('OWNER', () => 'Owner')
        .with(TeamMemberRole.ADMIN, () => 'Admin')
        .with(TeamMemberRole.MANAGER, () => 'Manager')
        .with(TeamMemberRole.MEMBER, () => 'Member')
        .exhaustive();

      toast({
        title: 'Success',
        description:
          role === 'OWNER'
            ? `Ownership transferred to ${teamMemberName}.`
            : `Updated ${teamMemberName} to ${roleLabel}.`,
        duration: 5000,
      });

      setOpen(false);
    } catch (error) {
      logger.error(error);

      toast({
        title: 'An unknown error occurred',
        description:
          'We encountered an unknown error while attempting to update this team member. Please try again later.',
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
          <DialogTitle>Update team member</DialogTitle>

          <DialogDescription className={classes.spaced}>
            You are currently updating{' '}
            <Text span fw={700}>
              {teamMemberName}
            </Text>
            .
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFormSubmit)}>
            <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem className={classes.fullWidth}>
                    <FormLabel required>Role</FormLabel>
                    <FormControl>
                      <Select {...field} onValueChange={field.onChange}>
                        <SelectTrigger className={classes.muted}>
                          <SelectValue />
                        </SelectTrigger>

                        <SelectContent className={classes.fullWidth} position="popper">
                          <SelectItem value="OWNER">Owner</SelectItem>
                          <SelectItem value={TeamMemberRole.ADMIN}>Admin</SelectItem>
                          <SelectItem value={TeamMemberRole.MANAGER}>Manager</SelectItem>
                          <SelectItem value={TeamMemberRole.MEMBER}>Member</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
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
