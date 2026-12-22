import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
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

import { AdminTeamView } from "~/client/admin/teams-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import classes from "../ui/dialogs.module.css";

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
} & Omit<DialogProps, "children">;

const ZUpdateTeamMemberFormSchema = z.object({
  role: z.enum(["OWNER", ...Object.values(TeamMemberRole)]),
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

  const fate = useFateClient();

  const currentRoleValue = isOwner ? "OWNER" : teamMember.teamRole;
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

      setOpen(false);
    } catch (error) {
      logger.error(error);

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

    form.reset({
      role: currentRoleValue,
    });
  }, [open, currentRoleValue, form]);

  return (
    <Dialog
      {...props}
      open={open}
      onOpenChange={(value) => !form.formState.isSubmitting && setOpen(value)}
    >
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger ?? <Button variant="secondary">Update role</Button>}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Update team member</DialogTitle>

          <DialogDescription className={classes.spaced}>
            You are currently updating{" "}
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
                          {Object.values(TeamMemberRole).map((role) => (
                            <SelectItem key={role} value={role}>
                              {TEAM_MEMBER_ROLE_MAP[role]}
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
                {form.formState.errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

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
