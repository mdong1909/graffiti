import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { ListRow } from "@graffiti/ui/ListRow";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Avatar, Button, Container, Group, Stack, Text, Title } from "@mantine/core";
import { LockSimpleIcon, UserPlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useCurrentTeam } from "../../client/team/team-provider";
import { InviteVendorsDialog } from "./invite-vendors-dialog";
import { formatBidCount, TenderBadge } from "./tender-list";
import type { TenderRow } from "./views";
import { TenderView } from "./views";
import { formatZonedTime } from "./zoned-time";

import classes from "./tenders.module.css";

export const TenderDetails = ({ tender }: { tender: TenderRow }) => {
  const { title, description, closesAt, isClosed, createdBy, bidCount, vendors } = tender;
  const fate = useFateClient();
  const { timeZone } = useTimeClock();
  const canManage = hasPermission(useCurrentTeam().currentTeamRole, "tenders.manage");
  const [isInviting, setIsInviting] = useState(false);

  const resend = usePendingAction(async (inviteId: string) => {
    try {
      await unwrapMutation(
        fate.mutations.tender.resendInvite({
          input: {
            id: tender.id,
            inviteId,
          },
          view: TenderView,
        }),
      );
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t send a new link. Try again.";
    }
  });

  return (
    <Container size="sm" w="100%">
      <Stack gap="lg">
        <div>
          <Group gap="xs">
            <Title order={1}>{title}</Title>
            <TenderBadge isClosed={isClosed} />
          </Group>
          <Text size="sm">
            {isClosed ? "Closed" : "Closes"} {formatZonedTime(new Date(closesAt), timeZone)}
          </Text>
          <Text size="sm" c="dimmed">
            Opened by {createdBy}
          </Text>
        </div>

        {!isClosed && (
          <Notice tone="info" icon={LockSimpleIcon}>
            {formatBidCount(bidCount, vendors.length)}. Bids are sealed until the deadline, so
            nobody here can open one or see who sent it.
          </Notice>
        )}

        <Sections>
          {description !== "" && (
            <Section title="The work">
              <Text size="sm" className={classes.description}>
                {description}
              </Text>
            </Section>
          )}

          <Section
            title={isClosed ? "Bids" : "Vendors"}
            action={
              canManage &&
              !isClosed && (
                <Button
                  size="compact-sm"
                  variant="default"
                  leftSection={<UserPlusIcon size={14} />}
                  onClick={() => setIsInviting(true)}
                >
                  Invite vendors
                </Button>
              )
            }
          >
            {resend.error && (
              <Notice tone="danger" onDismiss={resend.clearError}>
                {resend.error}
              </Notice>
            )}
            <RowList bordered>
              {vendors.map(({ id, name, email, isInviteSent, bid }) => (
                <ListRow
                  key={id}
                  href={bid ? `/api/tenders/bids/${bid.id}` : undefined}
                  dim={isClosed && !bid}
                  mark={<Avatar name={name} color="initials" size={28} />}
                  title={name}
                  summary={isInviteSent ? email : `${email} · The invite wasn’t sent`}
                  extra={
                    isClosed &&
                    (bid
                      ? `${bid.fileName}, sent ${formatZonedTime(new Date(bid.submittedAt), timeZone)}`
                      : "No bid")
                  }
                  end={
                    canManage &&
                    !isClosed && (
                      <Button
                        size="compact-xs"
                        variant="subtle"
                        aria-label={`Send ${name} a new link`}
                        loading={resend.running?.[0] === id}
                        onClick={() => resend.run(id)}
                      >
                        Send new link
                      </Button>
                    )
                  }
                />
              ))}
            </RowList>
          </Section>
        </Sections>
      </Stack>

      {isInviting && (
        <InviteVendorsDialog tenderId={tender.id} onClose={() => setIsInviting(false)} />
      )}
    </Container>
  );
};
