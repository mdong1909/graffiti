import { EXTENDED_TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TEAM_MEMBER_ROLE_HIERARCHY } from "@graffiti/shared/constants/teams.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { isTeamRoleWithinUserHierarchy } from "@graffiti/shared/utils/teams.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DialogProps } from "@graffiti/ui/primitives/dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { zodResolver } from "@hookform/resolvers/zod";
import { Text } from "@mantine/core";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { notifyTeamDataChanged } from "~/client/team/team-data-changed";
import { TeamIdView } from "~/client/team/views";

import classes from "../ui/dialogs.module.css";

export type TeamMemberUpdateDialogProps = {
  currentUserTeamRole: TeamMemberRole;
  trigger?: React.ReactNode;
  teamId: number;
  memberId: string;
  memberName: string;
  memberTeamRole: TeamMemberRole;
} & Omit<DialogProps, "children">;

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

      setOpen(false);
    } catch {
      form.setError("root", {
        message:
          "We encountered an unknown error while attempting to update this team member. Please try again later.",
      });
    }
  };

  useEffect(() => {
    if (!open) {
      return;
    }

    form.reset();
  }, [open, form]);

  const canModify = isTeamRoleWithinUserHierarchy(currentUserTeamRole, memberTeamRole);

  return (
    <Dialog
      {...props}
      open={open}
      onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}
    >
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger ?? <Button variant="secondary">Update team member</Button>}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Update team member</DialogTitle>

          <DialogDescription>
            You are currently updating{" "}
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
                {!canModify && (
                  <div className={classes.grow}>
                    <ControlNote>
                      You cannot modify a team member who has a higher role than you.
                    </ControlNote>
                  </div>
                )}

                {form.formState.errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>

                <Button type="submit" loading={form.formState.isSubmitting} disabled={!canModify}>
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
