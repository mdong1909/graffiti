import { TeamMemberRole } from '@graffiti/db/enums';
import { TEAM_MEMBER_ROLE_HIERARCHY } from '@graffiti/lib/constants/teams';
import { EXTENDED_TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { isTeamRoleWithinUserHierarchy } from '@graffiti/lib/utils/teams';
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
import { z } from 'zod';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { notifyTeamDataChanged } from '~/client/team/team-data-changed';
import { TeamIdView } from '~/client/team/views';
import classes from './dialogs.module.css';

export type TeamMemberUpdateDialogProps = {
  currentUserTeamRole: TeamMemberRole;
  trigger?: React.ReactNode;
  teamId: number;
  memberId: string;
  memberName: string;
  memberTeamRole: TeamMemberRole;
} & Omit<DialogProps, 'children'>;

const ZUpdateTeamMemberFormSchema = z.object({
  role: z.nativeEnum(TeamMemberRole),
});

type ZUpdateTeamMemberSchema = z.infer<typeof ZUpdateTeamMemberFormSchema>;

export const TeamMemberUpdateDialog = ({
  currentUserTeamRole,
  trigger,
  teamId,
  memberId,
  memberName,
  memberTeamRole,
  ...props
}: TeamMemberUpdateDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();

  const form = useForm<ZUpdateTeamMemberSchema>({
    resolver: zodResolver(ZUpdateTeamMemberFormSchema),
    defaultValues: {
      role: memberTeamRole,
    },
  });

  const fate = useFateClient();

  const onFormSubmit = async ({ role }: ZUpdateTeamMemberSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.team.updateMember({
          input: {
            teamId,
            memberId,
            data: {
              role,
            },
          },
          view: TeamIdView,
        }),
      );

      notifyTeamDataChanged();

      toast({
        title: 'Success',
        description: `You have updated ${memberName}.`,
        duration: 5000,
      });

      setOpen(false);
    } catch {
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

    form.reset();

    if (!isTeamRoleWithinUserHierarchy(currentUserTeamRole, memberTeamRole)) {
      setOpen(false);

      toast({
        title: 'You cannot modify a team member who has a higher role than you.',
        variant: 'destructive',
      });
    }
  }, [open, currentUserTeamRole, memberTeamRole, form, toast]);

  return (
    <Dialog {...props} open={open} onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger ?? <Button variant="secondary">Update team member</Button>}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Update team member</DialogTitle>

          <DialogDescription>
            You are currently updating{' '}
            <Text span fw={700}>
              {memberName}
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
                          {TEAM_MEMBER_ROLE_HIERARCHY[currentUserTeamRole].map((role) => (
                            <SelectItem key={role} value={role}>
                              {EXTENDED_TEAM_MEMBER_ROLE_MAP[role] ?? role}
                            </SelectItem>
                          ))}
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
