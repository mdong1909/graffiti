import { downloadFile } from "@graffiti/client/download-file.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TEAM_MEMBER_ROLE_HIERARCHY } from "@graffiti/shared/constants/teams.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { ZCreateTeamMemberInvitesRequestSchema } from "@graffiti/shared/types/team/create-team-member-invites.types.ts";
import type { TCreateTeamMemberInvitesRequest } from "@graffiti/shared/types/team/create-team-member-invites.types.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { Card, CardContent } from "@graffiti/ui/primitives/card";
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
import { Input } from "@graffiti/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@graffiti/ui/primitives/tabs";
import { zodResolver } from "@hookform/resolvers/zod";
import { Text } from "@mantine/core";
import {
  DownloadSimpleIcon,
  EnvelopeIcon,
  PlusCircleIcon,
  TrashIcon,
  UploadSimpleIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import Papa from "papaparse";
import type { ParseResult } from "papaparse";
import { useRef, useState } from "react";
import { useFateClient } from "react-fate";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { notifyTeamDataChanged } from "~/client/team/team-data-changed";
import { TeamIdView } from "~/client/team/views";

import { useCurrentTeam } from "./team-provider";

import classes from "../ui/dialogs.module.css";
import styles from "./team-member-invite-dialog.module.css";

export type TeamMemberInviteDialogProps = {
  trigger?: React.ReactNode;
} & Omit<DialogProps, "children">;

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

const ZImportTeamMemberSchema = z.array(
  z.object({
    email: zEmail(),
    role: z.nativeEnum(TeamMemberRole),
  }),
);

const downloadTemplate = () => {
  const data = [
    { email: "admin@example.com", role: "Admin" },
    { email: "manager@example.com", role: "Manager" },
    { email: "member@example.com", role: "Member" },
  ];

  const csvContent =
    "Email address,Role\n" + data.map((row) => `${row.email},${row.role}`).join("\n");

  const blob = new Blob([csvContent], {
    type: "text/csv",
  });

  downloadFile({
    filename: "graffiti-team-member-invites-template.csv",
    data: blob,
  });
};

export const TeamMemberInviteDialog = ({ trigger, ...props }: TeamMemberInviteDialogProps) => {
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
          role: TeamMemberRole.MEMBER,
        },
      ],
    },
  });

  const {
    append: appendTeamMemberInvite,
    fields: teamMemberInvites,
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

    notifyTeamDataChanged();
  };

  const onAddTeamMemberInvite = () => {
    appendTeamMemberInvite({
      email: "",
      role: TeamMemberRole.MEMBER,
    });
  };

  const onFormSubmit = async ({ invitations }: TInviteTeamMembersFormSchema) => {
    try {
      await createTeamMemberInvites({
        teamId: team.id,
        invitations,
      });

      setOpen(false);
    } catch {
      form.setError("root", {
        message:
          "We encountered an unknown error while attempting to invite team members. Please try again later.",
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
        const members = results.data.map((row) => {
          const [email, role] = row;

          return {
            email: email.trim(),
            role: role.trim().toUpperCase(),
          };
        });

        // Remove the first row if it contains the headers.
        if (members.length > 1 && members[0].role.toUpperCase() === "ROLE") {
          members.shift();
        }

        try {
          const importedInvitations = ZImportTeamMemberSchema.parse(members);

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

  return (
    <Dialog {...props} open={open} onOpenChange={onOpenChange}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger ?? <Button variant="secondary">Invite member</Button>}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Invite team members</DialogTitle>

          <DialogDescription className={classes.spaced}>
            An email containing an invitation will be sent to each member.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          defaultValue="INDIVIDUAL"
          value={invitationType}
          onValueChange={(value) => setInvitationType(parseOneOf(TAB_TYPES, value))}
        >
          <TabsList className={classes.fullWidth}>
            <TabsTrigger value="INDIVIDUAL" className={styles.tab}>
              <EnvelopeIcon size={20} className={styles.icon} />
              Invite Members
            </TabsTrigger>

            <TabsTrigger value="BULK" className={styles.tab}>
              <UsersIcon size={20} className={styles.icon} /> Bulk Import
            </TabsTrigger>
          </TabsList>

          <TabsContent value="INDIVIDUAL">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onFormSubmit)}>
                <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
                  <div className={classes.scrollList}>
                    {teamMemberInvites.map((teamMemberInvite, index) => (
                      <div className={classes.row} key={teamMemberInvite.id}>
                        <FormField
                          control={form.control}
                          name={`invitations.${index}.email`}
                          render={({ field }) => (
                            <FormItem className={classes.fullWidth}>
                              {index === 0 && <FormLabel required>Email address</FormLabel>}
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`invitations.${index}.role`}
                          render={({ field }) => (
                            <FormItem className={classes.fullWidth}>
                              {index === 0 && <FormLabel required>Role</FormLabel>}
                              <FormControl>
                                <Select {...field} onValueChange={field.onChange}>
                                  <SelectTrigger className={styles.roleTrigger}>
                                    <SelectValue />
                                  </SelectTrigger>

                                  <SelectContent position="popper">
                                    {TEAM_MEMBER_ROLE_HIERARCHY[team.currentTeamRole].map(
                                      (role) => (
                                        <SelectItem key={role} value={role}>
                                          {TEAM_MEMBER_ROLE_MAP[role] ?? role}
                                        </SelectItem>
                                      ),
                                    )}
                                  </SelectContent>
                                </Select>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <button
                          type="button"
                          className={cn(styles.remove, index === 0 && styles.removeFirst)}
                          disabled={teamMemberInvites.length === 1}
                          onClick={() => removeTeamMemberInvite(index)}
                        >
                          <TrashIcon size={20} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={styles.addMore}
                    onClick={() => onAddTeamMemberInvite()}
                  >
                    <PlusCircleIcon size={16} className={styles.icon} />
                    Add more
                  </Button>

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
                      {!form.formState.isSubmitting && (
                        <EnvelopeIcon size={16} className={styles.icon} />
                      )}
                      Invite
                    </Button>
                  </DialogFooter>
                </fieldset>
              </form>
            </Form>
          </TabsContent>

          <TabsContent value="BULK">
            <div className={cn(classes.spaced, classes.stack)}>
              <Card gradient className={styles.uploadCard}>
                <CardContent
                  className={styles.upload}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadSimpleIcon size={20} />

                  <Text size="sm" mt={4}>
                    Click here to upload
                  </Text>

                  <input
                    onChange={onFileInputChange}
                    type="file"
                    ref={fileInputRef}
                    accept=".csv"
                    hidden
                  />
                </CardContent>
              </Card>

              <DialogFooter>
                {csvError && (
                  <div className={classes.grow}>
                    <ControlNote>{csvError}</ControlNote>
                  </div>
                )}

                <Button type="button" variant="secondary" onClick={downloadTemplate}>
                  <DownloadSimpleIcon size={16} className={styles.icon} />
                  Template
                </Button>
              </DialogFooter>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
