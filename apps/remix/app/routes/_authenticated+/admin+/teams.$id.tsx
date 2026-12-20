import { ORGANISATION_MEMBER_ROLE_MAP } from '@documenso/lib/constants/organisations-translations';
import { TEAM_MEMBER_ROLE_MAP } from '@documenso/lib/constants/teams-translations';
import { trpc } from '@documenso/trpc/react';
import type { TGetAdminTeamResponse } from '@documenso/trpc/server/admin-router/get-admin-team.types';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@documenso/ui/primitives/accordion';
import { Badge } from '@documenso/ui/primitives/badge';
import { Button } from '@documenso/ui/primitives/button';
import { DataTable } from '@documenso/ui/primitives/data-table';
import type { DataTableColumnDef } from '@documenso/ui/primitives/data-table';
import { SpinnerBox } from '@documenso/ui/primitives/spinner';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { CopyIcon } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { AdminTeamMemberDeleteDialog } from '~/components/dialogs/admin-team-member-delete-dialog';
import { DetailsCard, DetailsValue } from '~/components/general/admin-details';
import { AdminGlobalSettingsSection } from '~/components/general/admin-global-settings-section';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { SettingsHeader } from '~/components/general/settings-header';

import { formatDate } from '@documenso/lib/utils/format-date';
import type { Route } from './+types/teams.$id';

export default function AdminTeamPage({ params }: Route.ComponentProps) {
  const { toast } = useToast();

  const teamId = Number(params.id);

  const { data: team, isLoading } = trpc.admin.team.get.useQuery(
    {
      teamId,
    },
    {
      enabled: Number.isFinite(teamId) && teamId > 0,
    },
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
            <Link className="font-medium hover:underline" to={`/admin/users/${row.original.user.id}`}>
              {row.original.user.name ?? row.original.user.email}
            </Link>
            {row.original.user.name && (
              <div className="font-mono text-muted-foreground text-xs">{row.original.user.email}</div>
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
          const isOwner = row.original.userId === team.organisation.ownerUserId;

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
          const isOwner = row.original.userId === team.organisation.ownerUserId;

          if (isOwner) {
            return null;
          }

          const memberName = row.original.user.name ?? row.original.user.email;

          return (
            <div className="flex justify-end">
              <AdminTeamMemberDeleteDialog
                teamId={team.id}
                teamName={team.name}
                memberId={row.original.id}
                memberName={memberName}
                memberEmail={row.original.user.email}
              />
            </div>
          );
        },
      },
    ] satisfies Array<DataTableColumnDef<TGetAdminTeamResponse['teamMembers'][number]>>;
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
    ] satisfies Array<DataTableColumnDef<TGetAdminTeamResponse['pendingInvites'][number]>>;
  }, []);

  if (!Number.isFinite(teamId) || teamId <= 0) {
    return (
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
            <Link to={`/admin/organisations`}>Go back</Link>
          </Button>
        }
        secondaryButton={null}
      />
    );
  }

  if (isLoading) {
    return <SpinnerBox className="py-32" />;
  }

  if (!team) {
    return (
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
            <Link to={`/admin/organisations`}>Go back</Link>
          </Button>
        }
        secondaryButton={null}
      />
    );
  }

  return (
    <div>
      <SettingsHeader title="Manage team" subtitle={`Manage the ${team.name} team`}>
        <Button variant="outline" asChild>
          <Link to={`/admin/organisations/${team.organisation.id}`}>Manage organisation</Link>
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
                onClick={() => void onCopyToClipboard(team.organisation.id)}
                title="Copy organisation ID"
              >
                <CopyIcon className="h-4 w-4" />
              </Button>
            }
          >
            <DetailsValue isSelectable>{team.organisation.id}</DetailsValue>
          </DetailsCard>

          {team.teamEmail && (
            <>
              <DetailsCard label="Team email">
                <DetailsValue isSelectable>{team.teamEmail.email}</DetailsValue>
              </DetailsCard>

              <DetailsCard label="Team email name">
                <DetailsValue>{team.teamEmail.name}</DetailsValue>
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
                    inheritedSettings={team.organisation.organisationGlobalSettings}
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
          <DataTable columns={teamMembersColumns} data={team.teamMembers} />
        </div>
      </div>

      <div className="mt-8">
        <p className="font-medium text-sm">Pending Organisation Invites</p>
        <p className="mt-1 text-muted-foreground text-sm">
          Organisation-level pending invites for this team's parent organisation.
        </p>

        <div className="mt-4">
          <DataTable columns={pendingInvitesColumns} data={team.pendingInvites} />
        </div>
      </div>
    </div>
  );
}
