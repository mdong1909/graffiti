import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { isTeamRoleWithinUserHierarchy } from "@graffiti/shared/utils/teams.ts";
import { Avatar, AvatarFallback } from "@graffiti/ui/primitives/avatar";
import { ListPagination } from "@graffiti/ui/primitives/data-table-pagination";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@graffiti/ui/primitives/dropdown-menu";
import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import { Notice } from "@graffiti/ui/primitives/notice";
import {
  ListRow,
  ListRowMenuButton,
  PlaceholderRows,
  RowList,
} from "@graffiti/ui/primitives/row-list";
import { Stack } from "@mantine/core";
import { ClockCounterClockwiseIcon, MagnifyingGlassIcon, TrashIcon } from "@phosphor-icons/react";
import { Suspense, useState } from "react";
import { useFateClient, useRequest, useView } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useRefetchOnTeamDataChange } from "~/client/team/team-data-changed";
import {
  TeamIdView,
  TeamMemberInvitesPageView,
  teamMemberInvitesRequest,
} from "~/client/team/views";
import { useCurrentTeam } from "~/providers/team";
import { parseTeamTableSearchParams } from "~/shared/team-table-search-params";

import { useSearchParams } from "../../../src/client/use-search-params";
import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";

import classes from "./tables.module.css";

export const TeamMemberInvitesTable = () => (
  <Suspense fallback={<TeamMemberInvitesTableSkeleton />}>
    <TeamMemberInvitesTableContent />
  </Suspense>
);

const TeamMemberInvitesTableContent = () => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const team = useCurrentTeam();

  const [feedback, setFeedback] = useState<{ tone: "positive" | "danger"; message: string } | null>(
    null,
  );

  const fate = useFateClient();

  const request = teamMemberInvitesRequest({
    teamId: team.id,
    ...parseTeamTableSearchParams(searchParams),
    status: TeamMemberInviteStatus.PENDING,
  });

  const { teamMemberInvites: invitesPageRef } = useRequest(request);
  const refetch = useRefetchOnTeamDataChange(request);
  const invitesPage = useView(TeamMemberInvitesPageView, invitesPageRef);

  const resendTeamMemberInvite = async (input: { teamId: number; invitationId: string }) => {
    setFeedback(null);

    try {
      await unwrapMutation(
        fate.mutations.team.resendInvite({
          input,
          view: TeamIdView,
        }),
      );

      setFeedback({
        tone: "positive",
        message: "Invitation has been resent",
      });
    } catch {
      setFeedback({
        tone: "danger",
        message: "Unable to resend invitation. Please try again.",
      });
    }
  };

  const deleteTeamMemberInvites = async (input: {
    teamId: number;
    invitationIds: Array<string>;
  }) => {
    setFeedback(null);

    try {
      await unwrapMutation(
        fate.mutations.team.deleteInvites({
          input,
          view: TeamIdView,
        }),
      );

      await refetch();
    } catch {
      setFeedback({
        tone: "danger",
        message: "Unable to delete invitation. Please try again.",
      });
    }
  };

  const onPaginationChange = (page: number, perPage: number) => {
    updateSearchParams({
      page,
      perPage,
    });
  };

  const results = {
    data: (invitesPage?.invites.items ?? []).map(({ node }) => node),
    perPage: invitesPage?.perPage ?? 10,
    currentPage: invitesPage?.currentPage ?? 1,
    totalPages: invitesPage?.totalPages ?? 1,
  };

  return (
    <Stack gap="xl">
      {feedback && (
        <Notice tone={feedback.tone} onDismiss={() => setFeedback(null)}>
          {feedback.message}
        </Notice>
      )}

      {results.data.length === 0 ? (
        <EmptyNote icon={MagnifyingGlassIcon} bordered>
          No results found
        </EmptyNote>
      ) : (
        <RowList bordered data-testid="team-member-invites-list">
          {results.data.map((invite) => (
            <ListRow
              key={invite.id}
              mark={
                <Avatar size={28}>
                  <AvatarFallback>{invite.email.slice(0, 1).toUpperCase()}</AvatarFallback>
                </Avatar>
              }
              title={invite.email}
              summary={TEAM_MEMBER_ROLE_MAP[invite.role]}
              time={`Invited ${formatDate(invite.createdAt)}`}
              end={
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <ListRowMenuButton label={invite.email} />
                  </DropdownMenuTrigger>

                  <DropdownMenuContent className={classes.menu} align="end" forceMount>
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>

                    <DropdownMenuItem
                      onClick={async () =>
                        resendTeamMemberInvite({
                          teamId: team.id,
                          invitationId: invite.id,
                        })
                      }
                    >
                      <ClockCounterClockwiseIcon size={14} className={classes.itemIcon} />
                      Resend
                    </DropdownMenuItem>

                    {isTeamRoleWithinUserHierarchy(team.currentTeamRole, invite.role) && (
                      <DropdownMenuItem
                        onClick={async () =>
                          deleteTeamMemberInvites({
                            teamId: team.id,
                            invitationIds: [invite.id],
                          })
                        }
                      >
                        <TrashIcon size={14} className={classes.itemIcon} />
                        Remove
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              }
            />
          ))}
        </RowList>
      )}

      {results.totalPages > 1 && (
        <ListPagination
          visibleCount={results.data.length}
          currentPage={results.currentPage}
          perPage={results.perPage}
          totalPages={results.totalPages}
          onPaginationChange={onPaginationChange}
        />
      )}
    </Stack>
  );
};

const TeamMemberInvitesTableSkeleton = () => (
  <RowList bordered>
    <PlaceholderRows rows={3} time />
  </RowList>
);
