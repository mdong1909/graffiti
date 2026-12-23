import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Select, Stack, Text } from "@mantine/core";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { AdminTeamView } from "~/client/admin/teams-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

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
};

const ZUpdateTeamMemberFormSchema = z.object({
  role: z.enum(["OWNER", ...Object.values(TeamMemberRole)]),
});

type TUpdateTeamMemberFormSchema = z.infer<typeof ZUpdateTeamMemberFormSchema>;

export const AdminTeamMemberUpdateDialog = ({
  trigger,
  teamId,
  teamMember,
  isOwner,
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
    <>
      <DialogTrigger onOpen={() => !form.formState.isSubmitting && setOpen(true)}>
        {trigger ?? <Button variant="default">Update role</Button>}
      </DialogTrigger>
      <Dialog
        opened={open}
        onClose={() => !form.formState.isSubmitting && setOpen(false)}
        icon={PencilSimpleIcon}
        title="Update team member"
        description={
          <>
            You are currently updating{" "}
            <Text span fw={700}>
              {teamMemberName}
            </Text>
            .
          </>
        }
        onSubmit={form.handleSubmit(onFormSubmit)}
        error={form.formState.errors.root?.message}
        footer={
          <>
            <Button type="button" variant="default" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              Update
            </Button>
          </>
        }
      >
        <FormSection>
          <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
            <Stack gap="md">
              <Controller
                control={form.control}
                name="role"
                render={({ field, fieldState }) => (
                  <Select
                    label="Role"
                    withAsterisk
                    error={fieldState.error?.message}
                    allowDeselect={false}
                    data={[
                      { value: "OWNER", label: "Owner" },
                      ...Object.values(TeamMemberRole).map((role) => ({
                        value: role,
                        label: TEAM_MEMBER_ROLE_MAP[role],
                      })),
                    ]}
                    {...field}
                    onChange={field.onChange}
                    className={classes.muted}
                  />
                )}
              />
            </Stack>
          </Fieldset>
        </FormSection>
      </Dialog>
    </>
  );
};
