import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { RowList } from "@graffiti/ui/RowList";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Container, Group, Stack, Title } from "@mantine/core";
import { GavelIcon, PlusIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useState } from "react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { toHref } from "../../client/url/href";
import { CreateTenderDialog } from "./create-tender-dialog";
import { formatTenderPath } from "./paths";
import type { TenderRow } from "./views";
import { formatZonedTime } from "./zoned-time";

export const TenderList = ({ tenders }: { tenders: ReadonlyArray<TenderRow> }) => {
  const router = useRouter();
  const { timeZone } = useTimeClock();
  const canManage = hasPermission(useCurrentTeam().currentTeamRole, "tenders.manage");
  const [isCreating, setIsCreating] = useState(false);

  return (
    <Container size="sm" w="100%">
      <Stack gap="lg">
        <Group justify="space-between">
          <Title order={1}>Tenders</Title>
          {canManage && (
            <Button
              size="compact-sm"
              leftSection={<PlusIcon size={14} />}
              onClick={() => setIsCreating(true)}
            >
              New tender
            </Button>
          )}
        </Group>

        {tenders.length === 0 ? (
          <EmptyNote icon={GavelIcon} bordered>
            No tenders yet
          </EmptyNote>
        ) : (
          <RowList bordered>
            {tenders.map(({ id, title, closesAt, isClosed, bidCount, vendors }) => (
              <ListRow
                key={id}
                href={formatTenderPath(id)}
                mark={<Mark icon={GavelIcon} color="teal" size="sm" />}
                title={title}
                summary={`${isClosed ? "Closed" : "Closes"} ${formatZonedTime(new Date(closesAt), timeZone)}`}
                extra={formatBidCount(bidCount, vendors.length)}
                status={<TenderBadge isClosed={isClosed} />}
              />
            ))}
          </RowList>
        )}
      </Stack>

      {isCreating && (
        <CreateTenderDialog
          onClose={() => setIsCreating(false)}
          onCreated={(id) => void router.visit(toHref(formatTenderPath(id)))}
        />
      )}
    </Container>
  );
};

export const TenderBadge = ({ isClosed }: { isClosed: boolean }) => (
  <Badge tone={isClosed ? "neutral" : "info"} size="xs">
    {isClosed ? "Closed" : "Taking bids"}
  </Badge>
);

export const formatBidCount = (bids: number, vendors: number) =>
  `${bids} of ${vendors} ${vendors === 1 ? "vendor has" : "vendors have"} bid`;
