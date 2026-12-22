import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { TeamType } from "@graffiti/shared/records/enums.ts";
import { ZAdminTeamDataSchema } from "@graffiti/shared/types/admin/team.ts";
import type { TAdminTeamData } from "@graffiti/shared/types/admin/team.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@graffiti/ui/primitives/accordion";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { DataTable } from "@graffiti/ui/primitives/data-table";
import type { DataTableColumnDef } from "@graffiti/ui/primitives/data-table";
import { EntityPage } from "@graffiti/ui/primitives/entity-page";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Mark } from "@graffiti/ui/primitives/mark";
import { Section } from "@graffiti/ui/primitives/section";
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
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
  UserIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useMemo } from "react";
import { useFateClient, useListView, useView, useViews } from "react-fate";
import { useForm } from "react-hook-form";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { z } from "zod";

import {
  AdminTeamInviteListView,
  AdminTeamInviteView,
  AdminTeamMemberListView,
  AdminTeamMemberView,
  AdminTeamView,
  adminTeamRequest,
  parseAdminTeamJson,
} from "~/client/admin/teams-views";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { AdminTeamDeleteDialog } from "~/components/dialogs/admin-team-delete-dialog";
import { AdminTeamMemberDeleteDialog } from "~/components/dialogs/admin-team-member-delete-dialog";
import { AdminTeamMemberUpdateDialog } from "~/components/dialogs/admin-team-member-update-dialog";
import { AdminGlobalSettingsSection } from "~/components/general/admin-global-settings-section";
import { GenericErrorLayout } from "~/components/general/generic-error-layout";
import { TeamUsagePanel } from "~/components/general/team-usage-panel";

import type { Props } from "./[id].server";

import classes from "~/components/pages/admin/admin-pages.module.css";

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

      <Section title="Usage" description="What this team has used.">
        <TeamUsagePanel
          teamId={team.id}
          monthlyStats={team.monthlyStats}
          memberCount={members.length}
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
  };
};

const GenericTeamAdminForm = ({ team }: TeamAdminFormOptions) => {
  const saved = useFlash();
  const fate = useFateClient();

  const updateTeam = async (input: { teamId: number; data: TAdminTeamData }) =>
    await unwrapMutation(
      fate.mutations.adminTeam.update({
        input,
        view: AdminTeamView,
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
