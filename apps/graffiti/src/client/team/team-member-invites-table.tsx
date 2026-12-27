import { formatMemberAccess } from "@graffiti/shared/constants/teams-translations.ts";
import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { ListRow } from "@graffiti/ui/ListRow";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ActionIcon, Menu, Text } from "@mantine/core";
import { ClockCounterClockwiseIcon, DotsThreeIcon, TrashIcon } from "@phosphor-icons/react";
import { Suspense, useState } from "react";
import { useFateClient, useRequest, useView } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useRefetchOnTeamDataChange } from "~/client/team/team-data-changed";
import {
  TeamIdView,
  TeamMemberInvitesPageView,
  teamMemberInvitesRequest,
} from "~/client/team/views";
import { ListPagination } from "~/client/ui/data-table-pagination";
import { parseTeamTableSearchParams } from "~/shared/team-table-search-params";

import { useSearchParams } from "../url/use-search-params";
import { useUpdateSearchParams } from "../url/use-update-search-params";
import { useCurrentTeam } from "./team-provider";

/** The people invited who haven't joined, or nothing when everyone has. */
export const TeamMemberInvitesTable = () => (
  <Suspense fallback={null}>
    <TeamMemberInvitesTableContent />
  </Suspense>
);

const TeamMemberInvitesTableContent = () => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const team = useCurrentTeam();
  const { timeZone } = useTimeClock();

  const [feedback, setFeedback] = useState<{ tone: "positive" | "danger"; message: string } | null>(
    null,
  );

  const fate = useFateClient();

  const request = teamMemberInvitesRequest({
    estateId: team.id,
    ...parseTeamTableSearchParams(searchParams),
    status: EstateMemberInviteStatus.PENDING,
  });

  const { estateMemberInvites: invitesPageRef } = useRequest(request);
  const refetch = useRefetchOnTeamDataChange(request);
  const invitesPage = useView(TeamMemberInvitesPageView, invitesPageRef);

  const resendTeamMemberInvite = async (input: { estateId: number; invitationId: string }) => {
    setFeedback(null);

    try {
      await unwrapMutation(
        fate.mutations.team.resendInvite({
          input,
          view: TeamIdView,
        }),
      );

      await refetch();

      setFeedback({
        tone: "positive",
        message: `Invitation resent on ${formatDate(new Date(), { timeZone })}`,
      });
    } catch {
      setFeedback({
        tone: "danger",
        message: "Unable to resend invitation. Please try again.",
      });
    }
  };

  const deleteTeamMemberInvites = async (input: {
    estateId: number;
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

  if (results.data.length === 0) {
    return null;
  }

  return (
    <Section title="Invited">
      {feedback && (
        <Notice tone={feedback.tone} onDismiss={() => setFeedback(null)}>
          {feedback.message}
        </Notice>
      )}

      <RowList bordered data-testid="team-member-invites-list">
        {results.data.map((invite) => (
          <ListRow
            key={invite.id}
            mark={<AccountAvatar name={invite.email} size={28} />}
            title={invite.email}
            summary={
              <>
                {formatMemberAccess(invite)}
                <Text component="span" inherit hiddenFrom="sm">
                  {` · ${formatSent(invite, timeZone)}`}
                </Text>
              </>
            }
            end={
              <>
                <Text size="xs" visibleFrom="sm">
                  {formatSent(invite, timeZone)}
                </Text>
                <Menu position="bottom-end" width={208}>
                  <Menu.Target>
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      aria-label={`More for ${invite.email}`}
                    >
                      <DotsThreeIcon size={18} weight="bold" />
                    </ActionIcon>
                  </Menu.Target>

                  <Menu.Dropdown>
                    <Menu.Label>Actions</Menu.Label>

                    <Menu.Item
                      leftSection={<ClockCounterClockwiseIcon size={14} />}
                      onClick={async () =>
                        resendTeamMemberInvite({
                          estateId: team.id,
                          invitationId: invite.id,
                        })
                      }
                    >
                      Resend
                    </Menu.Item>

                    <Menu.Item
                      leftSection={<TrashIcon size={14} />}
                      onClick={async () =>
                        deleteTeamMemberInvites({
                          estateId: team.id,
                          invitationIds: [invite.id],
                        })
                      }
                    >
                      Remove
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </>
            }
          />
        ))}
      </RowList>

      {results.totalPages > 1 && (
        <ListPagination
          visibleCount={results.data.length}
          currentPage={results.currentPage}
          perPage={results.perPage}
          totalPages={results.totalPages}
          onPaginationChange={onPaginationChange}
        />
      )}
    </Section>
  );
};

const formatSent = (
  { createdAt, resentAt }: { createdAt: string; resentAt: string | null },
  timeZone: string,
) =>
  resentAt
    ? `Resent on ${formatDate(resentAt, { timeZone })}`
    : `Invited on ${formatDate(createdAt, { timeZone })}`;
