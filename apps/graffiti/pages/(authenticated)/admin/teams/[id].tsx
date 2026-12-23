import { useFlash } from "@graffiti/client/hooks/use-flash.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { ZAdminTeamDataSchema } from "@graffiti/shared/types/admin/team.ts";
import type { TAdminTeamData } from "@graffiti/shared/types/admin/team.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { EntityPage } from "@graffiti/shell/layouts/EntityPage.tsx";
import { Badge } from "@graffiti/ui/Badge";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { PageFact } from "@graffiti/ui/PageFact";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Accordion,
  ActionIcon,
  Avatar,
  Box,
  Button,
  Group,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import {
  CalendarBlankIcon,
  CheckIcon,
  CopyIcon,
  EnvelopeSimpleIcon,
  HashIcon,
  IdentificationCardIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useMemo } from "react";
import { useFateClient, useListView, useView, useViews } from "react-fate";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { z } from "zod";

import { AdminGlobalSettingsSection } from "~/client/admin/admin-global-settings-section";
import { AdminTeamMemberDeleteDialog } from "~/client/admin/admin-team-member-delete-dialog";
import { AdminTeamMemberUpdateDialog } from "~/client/admin/admin-team-member-update-dialog";
import { TeamUsagePanel } from "~/client/admin/team-usage-panel";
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
import { GenericErrorLayout } from "~/client/layouts/generic-error-layout";
import { DataTable } from "~/client/ui/data-table";
import type { DataTableColumnDef } from "~/client/ui/data-table";

import type { Props } from "./[id].server";

import classes from "~/client/admin/admin-pages.module.css";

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
    <div className={classes.entityPage}>
      <EntityPage
        mark={<Mark size="lg" color="blue" icon={UsersThreeIcon} />}
        title={team.name}
        handle={team.url}
        facts={[
          [
            {
              label: "Team ID",
              value: (
                <PageFact icon={HashIcon}>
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
                </PageFact>
              ),
            },
            {
              label: "Created",
              value: <PageFact icon={CalendarBlankIcon}>{formatDate(team.createdAt)}</PageFact>,
            },
          ],
          [
            team.teamEmail && {
              label: "Team email",
              value: (
                <PageFact icon={EnvelopeSimpleIcon}>
                  {<span className={classes.selectable}>{team.teamEmail}</span>}
                </PageFact>
              ),
            },
            team.teamEmail && {
              label: "Team email name",
              value: <PageFact icon={IdentificationCardIcon}>{team.teamEmailName}</PageFact>,
            },
          ],
        ]}
        actions={
          <Group gap="xs" wrap="nowrap">
            <Button
              variant="default"
              size="xs"
              component={Link}
              href={`/admin/team-insights/${team.id}`}
            >
              View insights
            </Button>
          </Group>
        }
      >
        <Section title="Name">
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
            <Accordion>
              <Accordion.Item value="global-settings" className={classes.accordionItem}>
                <Accordion.Control className={classes.accordionControl}>
                  <Text component="span" fw={500} size="sm">
                    Show settings
                  </Text>
                </Accordion.Control>
                <Accordion.Panel>
                  <Box mt="md">
                    <AdminGlobalSettingsSection settings={team.teamGlobalSettings} />
                  </Box>
                </Accordion.Panel>
              </Accordion.Item>
            </Accordion>
          </Box>
        </Section>

        <Section title="Members" description="People with access to this team.">
          <RowList bordered data-testid="admin-team-members-list">
            {members.map((member) => {
              const isOwner = member.userId === team.ownerUserId;
              const memberName = member.userName ?? member.userEmail;

              return (
                <ListRow
                  key={member.id}
                  href={`/admin/users/${member.userId}`}
                  mark={<Avatar size={28}>{memberName.slice(0, 1).toUpperCase()}</Avatar>}
                  title={memberName}
                  summary={member.userName ? member.userEmail : undefined}
                  extra={`User ID ${member.userId}`}
                  time={formatDate(member.createdAt)}
                  status={
                    <Badge tone={isOwner ? "positive" : "info"} size="xs">
                      {isOwner ? "Owner" : TEAM_MEMBER_ROLE_MAP[member.teamRole]}
                    </Badge>
                  }
                  end={
                    <Stack gap={6}>
                      <AdminTeamMemberUpdateDialog
                        trigger={
                          <Button variant="default" size="xs">
                            Update role
                          </Button>
                        }
                        teamId={team.id}
                        teamMember={member}
                        isOwner={isOwner}
                      />

                      {!isOwner && (
                        <AdminTeamMemberDeleteDialog
                          teamId={team.id}
                          teamName={team.name}
                          memberId={member.id}
                          memberName={memberName}
                          memberEmail={member.userEmail}
                        />
                      )}
                    </Stack>
                  }
                />
              );
            })}
          </RowList>
        </Section>

        <Section
          title="Pending invites"
          description="Invites to this team that have not been answered yet."
        >
          <DataTable columns={pendingInvitesColumns} data={[...pendingInvites]} />
        </Section>
      </EntityPage>
    </div>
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
      <Button component={Link} href="/admin/teams">
        Go back
      </Button>
    }
    secondaryButton={null}
  />
);

const ZUpdateGenericTeamDataFormSchema = ZAdminTeamDataSchema.pick({
  name: true,
});

type TUpdateGenericTeamDataFormSchema = z.infer<typeof ZUpdateGenericTeamDataFormSchema>;

type TeamAdminFormOptions = {
  team: {
    id: number;
    name: string;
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
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className={classes.form}>
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextInput
              label="Team Name"
              withAsterisk
              error={fieldState.error?.message}
              {...field}
            />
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
    </FormProvider>
  );
};
