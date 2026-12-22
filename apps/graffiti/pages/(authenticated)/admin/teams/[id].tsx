import { TeamType } from "@graffiti/db/enums";
import { getAppUrl } from "@graffiti/lib/constants/app";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/lib/constants/teams-translations";
import { AppError } from "@graffiti/lib/errors/app-error";
import { ZAdminTeamDataSchema } from "@graffiti/lib/types/admin/team";
import type { TAdminTeamData } from "@graffiti/lib/types/admin/team";
import { SUBSCRIPTION_CLAIM_FEATURE_FLAGS } from "@graffiti/lib/types/subscription";
import { formatDate } from "@graffiti/lib/utils/format-date";
import { logger } from "@graffiti/lib/utils/logger";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@graffiti/ui/primitives/accordion";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { Checkbox } from "@graffiti/ui/primitives/checkbox";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { EntityPage } from "@graffiti/ui/primitives/entity-page";
import { FormRow } from "@graffiti/ui/primitives/form-row";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Mark } from "@graffiti/ui/primitives/mark";
import { Section } from "@graffiti/ui/primitives/section";
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { zodResolver } from "@hookform/resolvers/zod";
import { ActionIcon, Box, Group, Stack, Text } from "@mantine/core";
import {
  CalendarBlankIcon,
  CheckIcon,
  CopyIcon,
  EnvelopeSimpleIcon,
  HashIcon,
  IdentificationCardIcon,
  InfoIcon,
  UserIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useMemo, useState } from "react";
import { useFateClient, useListView, useView, useViews } from "react-fate";
import { useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import { z } from "zod";

import {
  AdminTeamInviteListView,
  AdminTeamInviteView,
  AdminTeamMemberListView,
  AdminTeamMemberView,
  AdminTeamUpdateView,
  AdminTeamView,
  adminTeamRequest,
  parseAdminTeamJson,
} from "~/client/admin/teams-views";
import type { TAdminTeamClaim } from "~/client/admin/teams-views";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import { AdminTeamDeleteDialog } from "~/components/dialogs/admin-team-delete-dialog";
import { AdminTeamMemberDeleteDialog } from "~/components/dialogs/admin-team-member-delete-dialog";
import { AdminTeamMemberUpdateDialog } from "~/components/dialogs/admin-team-member-update-dialog";
import { AdminGlobalSettingsSection } from "~/components/general/admin-global-settings-section";
import { ClaimLimitFields } from "~/components/general/claim-limit-fields";
import { GenericErrorLayout } from "~/components/general/generic-error-layout";
import { TeamUsagePanel } from "~/components/general/team-usage-panel";
import classes from "~/components/pages/admin/admin-pages.module.css";

import type { Props } from "./[id].server";

export default function AdminTeamPage({ teamId, ...page }: Props) {
  if (!Number.isFinite(teamId) || teamId <= 0) {
    return <TeamNotFound />;
  }

  return (
    <AppFatePage {...page} record={teamId}>
      {(mode) => <AdminTeamContent teamId={teamId} mode={mode} />}
    </AppFatePage>
  );
}

const AdminTeamContent = ({ teamId, mode }: { teamId: number; mode: FatePageMode }) => {
  const copied = useFlash();

  const { adminTeam: teamRef } = usePageRequest(adminTeamRequest(teamId), { mode });
  const teamView = useView(AdminTeamView, teamRef);

  const [memberItems = []] = useListView(AdminTeamMemberListView, teamView?.members);
  const members = useViews(
    AdminTeamMemberView,
    memberItems.map(({ node }) => node),
  );

  const [inviteItems = []] = useListView(AdminTeamInviteListView, teamView?.pendingInvites);
  const pendingInvites = useViews(
    AdminTeamInviteView,
    inviteItems.map(({ node }) => node),
  );

  const team = useMemo(
    () =>
      teamView && {
        id: teamView.id,
        name: teamView.name,
        url: teamView.url,
        type: teamView.type,
        ownerUserId: teamView.ownerUserId,
        createdAt: teamView.createdAt,
        teamEmail: teamView.teamEmail,
        teamEmailName: teamView.teamEmailName,
        ...parseAdminTeamJson(teamView),
      },
    [teamView],
  );

  const onCopyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);

    copied.flash();
  };

  const membersColumns = useMemo(() => {
    if (!team) {
      return [];
    }

    return [
      {
        header: "Member",
        cell: ({ row }) => (
          <Stack gap={4}>
            <Link className={classes.tableLink} href={`/admin/users/${row.original.userId}`}>
              {row.original.userName ?? row.original.userEmail}
            </Link>
            {row.original.userName && (
              <Text c="dimmed" size="xs" ff="monospace">
                {row.original.userEmail}
              </Text>
            )}
          </Stack>
        ),
      },
      {
        header: "User ID",
        accessorKey: "userId",
        cell: ({ row }) => (
          <Text span c="dimmed" size="xs" ff="monospace">
            {row.original.userId}
          </Text>
        ),
      },
      {
        header: "Role",
        cell: ({ row }) => {
          if (row.original.userId === team.ownerUserId) {
            return <Badge>Owner</Badge>;
          }

          return <Badge variant="secondary">{TEAM_MEMBER_ROLE_MAP[row.original.teamRole]}</Badge>;
        },
      },
      {
        header: "Joined",
        accessorKey: "createdAt",
        cell: ({ row }) => (
          <Text span c="dimmed" size="xs" ff="monospace" className={classes.noWrap}>
            {formatDate(row.original.createdAt)}
          </Text>
        ),
      },
      {
        header: "Actions",
        cell: ({ row }) => {
          const isOwner = row.original.userId === team.ownerUserId;

          const memberName = row.original.userName ?? row.original.userEmail;

          return (
            <Group justify="flex-end" gap="xs">
              <AdminTeamMemberUpdateDialog
                trigger={<Button variant="outline">Update role</Button>}
                teamId={team.id}
                teamMember={row.original}
                isOwner={isOwner}
              />

              {!isOwner && (
                <AdminTeamMemberDeleteDialog
                  teamId={team.id}
                  teamName={team.name}
                  memberId={row.original.id}
                  memberName={memberName}
                  memberEmail={row.original.userEmail}
                />
              )}
            </Group>
          );
        },
      },
    ] satisfies Array<DataTableColumnDef<(typeof members)[number]>>;
  }, [team]);

  const pendingInvitesColumns = useMemo(() => {
    return [
      {
        header: "Email",
        accessorKey: "email",
      },
      {
        header: "Role",
        accessorKey: "role",
        cell: ({ row }) => TEAM_MEMBER_ROLE_MAP[row.original.role],
      },
      {
        header: "Invited",
        accessorKey: "createdAt",
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
    ] satisfies Array<DataTableColumnDef<(typeof pendingInvites)[number]>>;
  }, []);

  if (!team) {
    return <TeamNotFound />;
  }

  return (
    <EntityPage
      mark={
        <Mark
          size="lg"
          color="blue"
          icon={team.type === TeamType.PERSONAL ? UserIcon : UsersThreeIcon}
        />
      }
      title={team.name}
      handle={`/t/${team.url}`}
      facts={[
        [
          {
            label: "Team ID",
            icon: HashIcon,
            value: (
              <>
                <span className={classes.selectable}>{team.id}</span>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="sm"
                  aria-label={copied.isOn ? "Team ID copied" : "Copy team ID"}
                  title={copied.isOn ? "Team ID copied" : "Copy team ID"}
                  onClick={() => void onCopyToClipboard(String(team.id))}
                >
                  {copied.isOn ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                </ActionIcon>
              </>
            ),
          },
          {
            label: "Type",
            icon: UsersThreeIcon,
            value: team.type === TeamType.PERSONAL ? "Personal" : "Team",
          },
          {
            label: "Created",
            icon: CalendarBlankIcon,
            value: formatDate(team.createdAt),
          },
        ],
        [
          team.teamEmail && {
            label: "Team email",
            icon: EnvelopeSimpleIcon,
            value: <span className={classes.selectable}>{team.teamEmail}</span>,
          },
          team.teamEmail && {
            label: "Team email name",
            icon: IdentificationCardIcon,
            value: team.teamEmailName,
          },
        ],
      ]}
      actions={
        <Button variant="outline" size="sm" asChild>
          <Link href={`/admin/team-insights/${team.id}`}>View insights</Link>
        </Button>
      }
    >
      <Section title="Name and URL">
        <GenericTeamAdminForm team={team} />
      </Section>

      <Section title="Usage" description="Current usage against team limits.">
        <TeamUsagePanel
          teamId={team.id}
          monthlyStats={team.monthlyStats}
          teamClaim={team.teamClaim}
          capacityUsage={{
            members: members.length,
          }}
        />
      </Section>

      <Section title="Global settings" description="Default settings applied to this team.">
        <Box className={classes.panel}>
          <Accordion type="single" collapsible>
            <AccordionItem value="global-settings" className={classes.accordionItem}>
              <AccordionTrigger className={classes.accordionControl}>
                <Text component="span" fw={500} size="sm">
                  Show settings
                </Text>
              </AccordionTrigger>
              <AccordionContent>
                <Box mt="md">
                  <AdminGlobalSettingsSection settings={team.teamGlobalSettings} />
                </Box>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Box>
      </Section>

      <TeamAdminForm team={team} />

      <Section title="Members" description="People with access to this team.">
        <DataTable columns={membersColumns} data={[...members]} />
      </Section>

      <Section
        title="Pending invites"
        description="Invites to this team that have not been answered yet."
      >
        <DataTable columns={pendingInvitesColumns} data={[...pendingInvites]} />
      </Section>

      <Section title="Team" card>
        <SettingsRow
          tone="danger"
          label="Delete team"
          description={
            <>
              Permanently delete this team. Documents will be orphaned (not deleted) so they remain
              accessible via the deleted-account service account.
            </>
          }
          actions={<AdminTeamDeleteDialog teamId={team.id} teamName={team.name} />}
        />
      </Section>
    </EntityPage>
  );
};

const TeamNotFound = () => (
  <GenericErrorLayout
    errorCode={404}
    errorCodeMap={{
      404: {
        heading: "Team not found",
        subHeading: "404 Team not found",
        message:
          "The team you are looking for may have been removed, renamed or may have never existed.",
      },
    }}
    primaryButton={
      <Button asChild>
        <Link href="/admin/teams">Go back</Link>
      </Button>
    }
    secondaryButton={null}
  />
);

const ZUpdateGenericTeamDataFormSchema = ZAdminTeamDataSchema.pick({
  name: true,
  url: true,
});

type TUpdateGenericTeamDataFormSchema = z.infer<typeof ZUpdateGenericTeamDataFormSchema>;

type TeamAdminFormOptions = {
  team: {
    id: number;
    name: string;
    url: string;
    teamClaim: TAdminTeamClaim;
  };
};

const GenericTeamAdminForm = ({ team }: TeamAdminFormOptions) => {
  const saved = useFlash();
  const fate = useFateClient();

  const updateTeam = async (input: {
    teamId: number;
    data: TAdminTeamData;
    notifyTeam?: boolean;
  }) =>
    await unwrapMutation(
      fate.mutations.adminTeam.update({
        input,
        view: AdminTeamUpdateView,
      }),
    );

  const form = useForm<TUpdateGenericTeamDataFormSchema>({
    resolver: zodResolver(ZUpdateGenericTeamDataFormSchema),
    defaultValues: {
      name: team.name,
      url: team.url,
    },
  });

  const onSubmit = async (data: TUpdateGenericTeamDataFormSchema) => {
    try {
      await updateTeam({
        teamId: team.id,
        data,
      });

      saved.flash();
    } catch (error_) {
      const error = AppError.parseError(error_);
      logger.error(error);

      form.setError("root", {
        message: `We couldn't update the team. Please try again.`,
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className={classes.form}>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Team Name</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="url"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Team URL</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              {!form.formState.errors.url && (
                <Text span size="xs" fw={400} className={classes.urlHint}>
                  {field.value ? (
                    `${getAppUrl()}/t/${field.value}`
                  ) : (
                    <>A unique URL to identify the team</>
                  )}
                </Text>
              )}

              <FormMessage />
            </FormItem>
          )}
        />

        <Group justify="flex-end" gap="sm" wrap="nowrap">
          <ControlNote>{form.formState.errors.root?.message}</ControlNote>

          <Button type="submit" loading={form.formState.isSubmitting}>
            {saved.isOn && <CheckIcon size={16} className={classes.buttonIcon} />}
            {saved.isOn ? "Saved" : "Update"}
          </Button>
        </Group>
      </form>
    </Form>
  );
};

const ZUpdateTeamBillingFormSchema = ZAdminTeamDataSchema.pick({
  claims: true,
  originalSubscriptionClaimId: true,
}).extend({
  notifyTeam: z.boolean(),
});

type TUpdateTeamBillingFormSchema = z.infer<typeof ZUpdateTeamBillingFormSchema>;

const TeamAdminForm = ({ team }: TeamAdminFormOptions) => {
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const fate = useFateClient();

  const updateTeam = async (input: {
    teamId: number;
    data: TAdminTeamData;
    notifyTeam?: boolean;
  }) =>
    await unwrapMutation(
      fate.mutations.adminTeam.update({
        input,
        view: AdminTeamUpdateView,
      }),
    );

  const form = useForm<TUpdateTeamBillingFormSchema>({
    resolver: zodResolver(ZUpdateTeamBillingFormSchema),
    defaultValues: {
      claims: {
        memberCount: team.teamClaim.memberCount,
        envelopeItemCount: team.teamClaim.envelopeItemCount,
        recipientCount: team.teamClaim.recipientCount,
        envelopeContentCount: team.teamClaim.envelopeContentCount,
        envelopeContentImageCount: team.teamClaim.envelopeContentImageCount,
        flags: team.teamClaim.flags,
        documentRateLimits: team.teamClaim.documentRateLimits,
        documentQuota: team.teamClaim.documentQuota,
        emailRateLimits: team.teamClaim.emailRateLimits,
        emailQuota: team.teamClaim.emailQuota,
        apiRateLimits: team.teamClaim.apiRateLimits,
        apiQuota: team.teamClaim.apiQuota,
      },
      originalSubscriptionClaimId: team.teamClaim.originalSubscriptionClaimId || "",
      notifyTeam: true,
    },
  });

  const onSubmit = async ({ notifyTeam, ...values }: TUpdateTeamBillingFormSchema) => {
    setSavedMessage(null);

    try {
      const { isNotificationSent } = await updateTeam({
        teamId: team.id,
        data: values,
        notifyTeam,
      });

      form.setValue("notifyTeam", false);

      const description = match({ notifyTeam, isNotificationSent })
        .with(
          { isNotificationSent: true },
          () => "Team has been updated and its owner has been notified",
        )
        .with(
          { notifyTeam: true },
          () => "Team has been updated. No limits changed, so no notification was sent",
        )
        .otherwise(() => "Team has been updated successfully");

      setSavedMessage(description);
    } catch (error_) {
      const error = AppError.parseError(error_);
      logger.error(error);

      form.setError("root", {
        message: `We couldn't update the team. Please try again.`,
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className={classes.sectionsForm}>
        <Section title="Claims" description={`Manage the ${team.name} team limits and features`}>
          <div className={classes.form}>
            <FormField
              control={form.control}
              name="originalSubscriptionClaimId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={classes.labelWithIcon}>
                    Inherited subscription claim
                    <Tooltip>
                      <TooltipTrigger type="button">
                        <InfoIcon size={24} className={classes.labelIcon} />
                      </TooltipTrigger>

                      <TooltipContent className={classes.claimTooltip}>
                        <h2>
                          <strong>Inherited subscription claim</strong>
                        </h2>

                        <p>
                          This is the claim that this team was initially created with. Any feature
                          flag changes to this claim will be backported into this team.
                        </p>

                        <p>
                          For example, if the claim has a new flag "FLAG_1" set to true, then this
                          team will get that flag added.
                        </p>
                        <p>
                          This will ONLY backport feature flags which are set to true, anything
                          disabled in the initial claim will not be backported
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </FormLabel>
                  <div className={classes.claimValue}>
                    {field.value ? (
                      <Text span inherit ff="monospace">
                        {field.value}
                      </Text>
                    ) : (
                      <Text span inherit c="dimmed">
                        No inherited claim
                      </Text>
                    )}
                  </div>
                </FormItem>
              )}
            />

            <div className={classes.formGrid}>
              <FormField
                control={form.control}
                name="claims.memberCount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Member Count</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        {...field}
                        onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                      />
                    </FormControl>
                    <FormDescription>Number of members allowed. 0 = Unlimited</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="claims.envelopeItemCount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Envelope Item Count</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        {...field}
                        onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                      />
                    </FormControl>
                    <FormDescription>
                      Maximum number of uploaded files per envelope allowed
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="claims.recipientCount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Recipient Count</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        {...field}
                        onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                      />
                    </FormControl>
                    <FormDescription>
                      Maximum number of recipients per document allowed. 0 = Unlimited
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="claims.envelopeContentCount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Envelope Content Count</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        {...field}
                        onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                      />
                    </FormControl>
                    <FormDescription>
                      Maximum number of contents per envelope allowed. 0 = Unlimited
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="claims.envelopeContentImageCount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Envelope Content Image Count</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        {...field}
                        onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                      />
                    </FormControl>
                    <FormDescription>
                      Maximum number of image contents per envelope allowed. 0 = Unlimited
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <ClaimLimitFields control={form.control} prefix="claims." />
          </div>
        </Section>

        <Section title="Feature flags" description="Capabilities enabled for this team." card>
          {Object.values(SUBSCRIPTION_CLAIM_FEATURE_FLAGS).map(({ key, label }) => (
            <FormField
              key={key}
              control={form.control}
              name={`claims.flags.${key}`}
              render={({ field }) => (
                <FormRow label={label}>
                  {({ labelId }) => (
                    <Checkbox
                      id={`flag-${key}`}
                      aria-labelledby={labelId}
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                </FormRow>
              )}
            />
          ))}
        </Section>

        <Section title="Notifications" card>
          <FormField
            control={form.control}
            name="notifyTeam"
            render={({ field }) => (
              <FormRow
                label="Notify the team about limit changes"
                description="Emails the team owner to let them know their limits have been updated. No email is sent if no limits changed."
              >
                {({ labelId, descriptionId }) => (
                  <Checkbox
                    id="notify-team"
                    aria-labelledby={labelId}
                    aria-describedby={descriptionId}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              </FormRow>
            )}
          />
        </Section>

        <Group justify="flex-end" gap="sm" wrap="nowrap">
          {form.formState.errors.root ? (
            <ControlNote>{form.formState.errors.root.message}</ControlNote>
          ) : (
            <ControlNote tone="positive">{savedMessage}</ControlNote>
          )}

          <Button type="submit" loading={form.formState.isSubmitting}>
            Update
          </Button>
        </Group>
      </form>
    </Form>
  );
};
