import { ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@graffiti/ui/primitives/accordion';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Link } from '@void/react';
import { CopyIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useListView, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import type { FatePageMode } from 'void-fate/react';

import {
  AdminTeamInviteListView,
  AdminTeamInviteView,
  AdminTeamMemberListView,
  AdminTeamMemberView,
  AdminTeamView,
  adminTeamRequest,
  parseAdminTeamJson,
} from '~/client/admin/organisations-views';
import { AppFatePage } from '~/client/fate/app-fate-page';

import { AdminTeamMemberDeleteDialog } from '~/components/dialogs/admin-team-member-delete-dialog';
import { DetailsCard, DetailsValue } from '~/components/general/admin-details';
import { AdminGlobalSettingsSection } from '~/components/general/admin-global-settings-section';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { SettingsHeader } from '~/components/general/settings-header';

import { formatDate } from '@graffiti/lib/utils/format-date';

import type { Props } from './[id].server';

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
  const { toast } = useToast();

  const { adminTeam: teamRef } = usePageRequest(adminTeamRequest(teamId), { mode });
  const teamView = useView(AdminTeamView, teamRef);

  const [memberItems = []] = useListView(AdminTeamMemberListView, teamView?.teamMembers);
  const teamMembers = useViews(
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
        ...teamView,
        ...parseAdminTeamJson(teamView),
      },
    [teamView],
  );

  const onCopyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);

    toast({
      title: 'Copied to clipboard',
    });
  };

  const teamMembersColumns = useMemo(() => {
    if (!team) {
      return [];
    }

    return [
      {
        header: 'Member',
        cell: ({ row }) => (
          <div className="space-y-1">
            <Link className="font-medium hover:underline" href={`/admin/users/${row.original.userId}`}>
              {row.original.userName ?? row.original.userEmail}
            </Link>
            {row.original.userName && (
              <div className="font-mono text-muted-foreground text-xs">{row.original.userEmail}</div>
            )}
          </div>
        ),
      },
      {
        header: 'User ID',
        accessorKey: 'userId',
      },
      {
        header: 'Team role',
        accessorKey: 'teamRole',
        cell: ({ row }) => <Badge variant="secondary">{TEAM_MEMBER_ROLE_MAP[row.original.teamRole]}</Badge>,
      },
      {
        header: 'Organisation role',
        accessorKey: 'organisationRole',
        cell: ({ row }) => {
          const isOwner = row.original.userId === team.organisationOwnerUserId;

          if (isOwner) {
            return <Badge>Owner</Badge>;
          }

          return <Badge variant="secondary">{ORGANISATION_MEMBER_ROLE_MAP[row.original.organisationRole]}</Badge>;
        },
      },
      {
        header: 'Joined',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: 'Actions',
        cell: ({ row }) => {
          const isOwner = row.original.userId === team.organisationOwnerUserId;

          if (isOwner) {
            return null;
          }

          const memberName = row.original.userName ?? row.original.userEmail;

          return (
            <div className="flex justify-end">
              <AdminTeamMemberDeleteDialog
                teamId={team.id}
                teamName={team.name}
                memberId={row.original.memberId}
                memberName={memberName}
                memberEmail={row.original.userEmail}
              />
            </div>
          );
        },
      },
    ] satisfies Array<DataTableColumnDef<(typeof teamMembers)[number]>>;
  }, [team]);

  const pendingInvitesColumns = useMemo(() => {
    return [
      {
        header: 'Email',
        accessorKey: 'email',
      },
      {
        header: 'Role',
        accessorKey: 'organisationRole',
        cell: ({ row }) => ORGANISATION_MEMBER_ROLE_MAP[row.original.organisationRole],
      },
      {
        header: 'Invited',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
    ] satisfies Array<DataTableColumnDef<(typeof pendingInvites)[number]>>;
  }, []);

  if (!team) {
    return <TeamNotFound />;
  }

  return (
    <div>
      <SettingsHeader title="Manage team" subtitle={`Manage the ${team.name} team`}>
        <Button variant="outline" asChild>
          <Link href={`/admin/organisations/${team.organisationId}`}>Manage organisation</Link>
        </Button>
      </SettingsHeader>

      <div className="mt-8 rounded-lg border p-4">
        <div>
          <p className="font-medium text-sm">Team details</p>
          <p className="mt-1 text-muted-foreground text-sm">Key identifiers and relationships for this team.</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <DetailsCard
            label="Team ID"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 w-8 shrink-0 p-0"
                onClick={() => void onCopyToClipboard(String(team.id))}
                title="Copy team ID"
              >
                <CopyIcon className="h-4 w-4" />
              </Button>
            }
          >
            <DetailsValue isSelectable>{team.id}</DetailsValue>
          </DetailsCard>

          <DetailsCard label="Team URL">
            <DetailsValue isSelectable>{team.url}</DetailsValue>
          </DetailsCard>

          <DetailsCard label="Created">
            <DetailsValue>{formatDate(team.createdAt)}</DetailsValue>
          </DetailsCard>

          <DetailsCard label="Members">
            <DetailsValue>{team.memberCount}</DetailsValue>
          </DetailsCard>

          <DetailsCard
            label="Organisation ID"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 w-8 shrink-0 p-0"
                onClick={() => void onCopyToClipboard(team.organisationId)}
                title="Copy organisation ID"
              >
                <CopyIcon className="h-4 w-4" />
              </Button>
            }
          >
            <DetailsValue isSelectable>{team.organisationId}</DetailsValue>
          </DetailsCard>

          {team.teamEmail && (
            <>
              <DetailsCard label="Team email">
                <DetailsValue isSelectable>{team.teamEmail}</DetailsValue>
              </DetailsCard>

              <DetailsCard label="Team email name">
                <DetailsValue>{team.teamEmailName}</DetailsValue>
              </DetailsCard>
            </>
          )}
        </div>
      </div>

      {team.teamGlobalSettings && (
        <div className="mt-8 rounded-lg border p-4">
          <Accordion type="single" collapsible>
            <AccordionItem value="global-settings" className="border-b-0">
              <AccordionTrigger className="py-0">
                <div className="text-left">
                  <p className="font-medium text-sm">Global Settings</p>
                  <p className="mt-1 font-normal text-muted-foreground text-sm">
                    Default settings applied to this team. Inherited values come from the organisation.
                  </p>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="mt-4">
                  <AdminGlobalSettingsSection
                    settings={team.teamGlobalSettings}
                    inheritedSettings={team.organisationGlobalSettings}
                    isTeam
                  />
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      )}

      <div className="mt-8">
        <p className="font-medium text-sm">Team Members</p>
        <p className="mt-1 text-muted-foreground text-sm">Members that currently belong to this team.</p>

        <div className="mt-4">
          <DataTable columns={teamMembersColumns} data={[...teamMembers]} />
        </div>
      </div>

      <div className="mt-8">
        <p className="font-medium text-sm">Pending Organisation Invites</p>
        <p className="mt-1 text-muted-foreground text-sm">
          Organisation-level pending invites for this team's parent organisation.
        </p>

        <div className="mt-4">
          <DataTable columns={pendingInvitesColumns} data={[...pendingInvites]} />
        </div>
      </div>
    </div>
  );
};

const TeamNotFound = () => (
  <GenericErrorLayout
    errorCode={404}
    errorCodeMap={{
      404: {
        heading: 'Team not found',
        subHeading: '404 Team not found',
        message: 'The team you are looking for may have been removed, renamed or may have never existed.',
      },
    }}
    primaryButton={
      <Button asChild>
        <Link href={`/admin/organisations`}>Go back</Link>
      </Button>
    }
    secondaryButton={null}
  />
);
