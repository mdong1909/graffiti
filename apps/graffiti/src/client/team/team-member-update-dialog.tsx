import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Select, Stack, Text } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useEffect } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { notifyTeamDataChanged } from "~/client/team/team-data-changed";
import { TeamIdView } from "~/client/team/views";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import classes from "../ui/dialogs.module.css";

export type TeamMemberUpdateDialogProps = {
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  teamId: number;
  memberId: string;
  memberName: string;
  memberTeamRole: TeamMemberRole;
};

const ZUpdateTeamMemberFormSchema = z.object({
  role: z.nativeEnum(TeamMemberRole),
});

type ZUpdateTeamMemberSchema = z.infer<typeof ZUpdateTeamMemberFormSchema>;

export const TeamMemberUpdateDialog = ({
  trigger,
  teamId,
  memberId,
  memberName,
  memberTeamRole,
  open,
  onOpenChange,
}: TeamMemberUpdateDialogProps) => {
  const [isOpen, setIsOpen, isControlled] = useUncontrolled({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });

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

      setIsOpen(false);
    } catch {
      form.setError("root", {
        message:
          "We encountered an unknown error while attempting to update this team member. Please try again later.",
      });
    }
  };

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    form.reset();
  }, [isOpen, form]);

  return (
    <>
      <DialogTrigger onOpen={() => !form.formState.isSubmitting && setIsOpen(true)}>
        {trigger ?? (isControlled ? null : <Button variant="default">Update team member</Button>)}
      </DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => !form.formState.isSubmitting && setIsOpen(false)}
        icon={PencilSimpleIcon}
        title="Update team member"
        description={
          <>
            You are currently updating{" "}
            <Text span fw={700}>
              {memberName}
            </Text>
            .
          </>
        }
        onSubmit={form.handleSubmit(onFormSubmit)}
        error={form.formState.errors.root?.message}
        footer={
          <>
            <Button type="button" variant="default" onClick={() => setIsOpen(false)}>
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
                    data={Object.values(TeamMemberRole).map((role) => ({
                      value: role,
                      label: TEAM_MEMBER_ROLE_MAP[role],
                    }))}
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
