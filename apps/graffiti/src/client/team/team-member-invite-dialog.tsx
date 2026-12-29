import { downloadFile } from "@graffiti/client/download-file.ts";
import { STAFF_ROLES } from "@graffiti/shared/constants/permissions.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { ZCreateTeamMemberInvitesRequestSchema } from "@graffiti/shared/types/team/create-team-member-invites.types.ts";
import type { TCreateTeamMemberInvitesRequest } from "@graffiti/shared/types/team/create-team-member-invites.types.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  Checkbox,
  Fieldset,
  Paper,
  Select,
  Stack,
  Tabs,
  Text,
  TextInput,
} from "@mantine/core";
import {
  DownloadSimpleIcon,
  EnvelopeIcon,
  PlusCircleIcon,
  TrashIcon,
  UploadSimpleIcon,
  UserPlusIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { clsx } from "clsx";
import Papa from "papaparse";
import type { ParseResult } from "papaparse";
import { useRef, useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { notifyTeamDataChanged } from "~/client/team/team-data-changed";
import { TeamIdView } from "~/client/team/views";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { parseInviteRows } from "./parse-invite-rows";
import { useCurrentTeam } from "./team-provider";

import classes from "../ui/dialogs.module.css";
import styles from "./team-member-invite-dialog.module.css";

export type TeamMemberInviteDialogProps = {
  trigger?: React.ReactNode;
};

const ZInviteTeamMembersFormSchema = z
  .object({
    invitations: ZCreateTeamMemberInvitesRequestSchema.shape.invitations,
  })
  // Display exactly which rows are duplicates.
  .superRefine((items, ctx) => {
    const uniqueEmails = new Map<string, number>();

    for (const [index, invitation] of items.invitations.entries()) {
      const email = invitation.email.toLowerCase();

      const firstFoundIndex = uniqueEmails.get(email);

      if (firstFoundIndex === undefined) {
        uniqueEmails.set(email, index);
        continue;
      }

      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Emails must be unique",
        path: ["invitations", index, "email"],
      });

      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Emails must be unique",
        path: ["invitations", firstFoundIndex, "email"],
      });
    }
  });

type TInviteTeamMembersFormSchema = z.infer<typeof ZInviteTeamMembersFormSchema>;

const TAB_TYPES = ["INDIVIDUAL", "BULK"] as const;

type TabTypes = (typeof TAB_TYPES)[number];

const downloadTemplate = () => {
  const data = [
    { email: "admin@example.com", role: "Agent", admin: "Yes" },
    { email: "agent@example.com", role: "Agent", admin: "No" },
    { email: "council@example.com", role: "Council", admin: "No" },
  ];

  const csvContent =
    "Email address,Role,Admin\n" +
    data.map((row) => `${row.email},${row.role},${row.admin}`).join("\n");

  const blob = new Blob([csvContent], {
    type: "text/csv",
  });

  downloadFile({
    filename: "graffiti-team-member-invites-template.csv",
    data: blob,
  });
};

export const TeamMemberInviteDialog = ({ trigger }: TeamMemberInviteDialogProps) => {
  const [open, setOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [invitationType, setInvitationType] = useState<TabTypes>("INDIVIDUAL");
  const [csvError, setCsvError] = useState<string | null>(null);

  const team = useCurrentTeam();

  const form = useForm<TInviteTeamMembersFormSchema>({
    resolver: zodResolver(ZInviteTeamMembersFormSchema),
    defaultValues: {
      invitations: [
        {
          email: "",
          role: EstateMemberRole.COUNCIL,
          isAdmin: false,
        },
      ],
    },
  });

  const {
    append: appendTeamMemberInvite,
    fields: estateMemberInvites,
    remove: removeTeamMemberInvite,
  } = useFieldArray({
    control: form.control,
    name: "invitations",
  });

  const fate = useFateClient();

  const createTeamMemberInvites = async (input: TCreateTeamMemberInvitesRequest) => {
    await unwrapMutation(
      fate.mutations.team.inviteMembers({
        input,
        view: TeamIdView,
      }),
    );

    void notifyTeamDataChanged();
  };

  const onAddTeamMemberInvite = () => {
    appendTeamMemberInvite({
      email: "",
      role: EstateMemberRole.COUNCIL,
      isAdmin: false,
    });
  };

  const onFormSubmit = async ({ invitations }: TInviteTeamMembersFormSchema) => {
    try {
      await createTeamMemberInvites({
        estateId: team.id,
        invitations,
      });

      setOpen(false);
    } catch {
      form.setError("root", {
        message:
          "We encountered an unknown error while attempting to invite members. Please try again later.",
      });
    }
  };

  const onOpenChange = (value: boolean) => {
    if (form.formState.isSubmitting) {
      return;
    }

    if (value) {
      form.reset();
      setInvitationType("INDIVIDUAL");
      setCsvError(null);
    }

    setOpen(value);
  };

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) {
      return;
    }

    const csvFile = e.target.files[0];

    setCsvError(null);

    Papa.parse(csvFile, {
      skipEmptyLines: true,
      comments: "Work email,Job title",
      complete: (results: ParseResult<Array<string>>) => {
        try {
          const importedInvitations = parseInviteRows(results.data);

          form.setValue("invitations", importedInvitations);
          form.clearErrors("invitations");

          setInvitationType("INDIVIDUAL");
        } catch (error) {
          logger.error(error);

          setCsvError("Please check the CSV file and make sure it is according to our format");
        }
      },
    });
  };

  const isBulkImport = invitationType === "BULK";

  return (
    <>
      <DialogTrigger onOpen={() => onOpenChange(true)}>
        {trigger ?? <Button variant="default">Invite member</Button>}
      </DialogTrigger>
      <Dialog
        opened={open}
        onClose={() => onOpenChange(false)}
        size="md"
        icon={UserPlusIcon}
        title="Invite members"
        description="An email containing an invitation will be sent to each member."
        onSubmit={form.handleSubmit(onFormSubmit)}
        error={isBulkImport ? csvError : form.formState.errors.root?.message}
        footer={
          isBulkImport ? (
            <Button
              type="button"
              variant="default"
              leftSection={<DownloadSimpleIcon size={16} />}
              onClick={downloadTemplate}
            >
              Template
            </Button>
          ) : (
            <>
              <Button type="button" variant="default" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <LoadingButton
                type="submit"
                leftSection={<EnvelopeIcon size={16} />}
                loading={form.formState.isSubmitting}
                loadingLabel="Inviting…"
              >
                Invite
              </LoadingButton>
            </>
          )
        }
      >
        <FormSection>
          <Tabs
            keepMounted={false}
            value={invitationType}
            onChange={(value) => value && setInvitationType(parseOneOf(TAB_TYPES, value))}
          >
            <Tabs.List>
              <Tabs.Tab value="INDIVIDUAL" leftSection={<EnvelopeIcon size={16} />}>
                Invite Members
              </Tabs.Tab>
              <Tabs.Tab value="BULK" leftSection={<UsersIcon size={16} />}>
                Bulk Import
              </Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="INDIVIDUAL" pt="md">
              <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
                <Stack gap="md">
                  <div className={classes.scrollList}>
                    {estateMemberInvites.map((teamMemberInvite, index) => (
                      <div className={clsx(classes.row, styles.row)} key={teamMemberInvite.id}>
                        <Controller
                          control={form.control}
                          name={`invitations.${index}.email`}
                          render={({ field, fieldState }) => (
                            <TextInput
                              className={clsx(classes.fullWidth, styles.email)}
                              label={index === 0 ? "Email address" : undefined}
                              withAsterisk
                              error={fieldState.error?.message}
                              {...field}
                            />
                          )}
                        />

                        <Controller
                          control={form.control}
                          name={`invitations.${index}.role`}
                          render={({ field, fieldState }) => (
                            <Select
                              className={clsx(classes.fullWidth, styles.role)}
                              label={index === 0 ? "Role" : undefined}
                              withAsterisk
                              error={fieldState.error?.message}
                              allowDeselect={false}
                              data={STAFF_ROLES.map((role) => ({
                                value: role,
                                label: TEAM_MEMBER_ROLE_MAP[role],
                              }))}
                              {...field}
                            />
                          )}
                        />

                        <Controller
                          control={form.control}
                          name={`invitations.${index}.isAdmin`}
                          render={({ field: { value, ...field } }) => (
                            <Checkbox
                              className={clsx(styles.admin, index === 0 && styles.belowLabel)}
                              label="Admin"
                              checked={value}
                              {...field}
                            />
                          )}
                        />

                        <button
                          type="button"
                          className={clsx(styles.remove, index === 0 && styles.belowLabel)}
                          disabled={estateMemberInvites.length === 1}
                          onClick={() => removeTeamMemberInvite(index)}
                        >
                          <TrashIcon size={20} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <Button
                    type="button"
                    size="xs"
                    variant="default"
                    className={styles.addMore}
                    leftSection={<PlusCircleIcon size={16} />}
                    onClick={() => onAddTeamMemberInvite()}
                  >
                    Add more
                  </Button>
                </Stack>
              </Fieldset>
            </Tabs.Panel>

            <Tabs.Panel value="BULK" pt="md">
              <Paper
                component="button"
                type="button"
                withBorder
                radius="lg"
                className={styles.upload}
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadSimpleIcon size={20} />

                <Text span size="sm" mt={4}>
                  Click here to upload
                </Text>
              </Paper>

              <input
                onChange={onFileInputChange}
                type="file"
                ref={fileInputRef}
                accept=".csv"
                hidden
              />
            </Tabs.Panel>
          </Tabs>
        </FormSection>
      </Dialog>
    </>
  );
};
