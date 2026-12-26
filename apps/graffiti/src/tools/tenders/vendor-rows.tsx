import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Badge } from "@graffiti/ui/Badge";
import { ListRow } from "@graffiti/ui/ListRow";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Stack, Tooltip } from "@mantine/core";
import { StorefrontIcon } from "@phosphor-icons/react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useCurrentTeam } from "../../client/team/team-provider";
import { formatVendorPath } from "../vendors/paths";
import { formatBidCompany } from "./company";
import { getVendorBadge } from "./tender-status";
import type { TenderRow } from "./views";
import { TenderView } from "./views";
import { formatZonedTime } from "./zoned-time";

type VendorRowsProps = {
  tender: TenderRow;
  /** Bids only open once the tender has closed. */
  onOpenBid: (bidId: string) => void;
};

/** Each vendor invited to a tender, and where they stand. */
export const VendorRows = ({ tender, onOpenBid }: VendorRowsProps) => {
  const { id: tenderId, isClosed, vendors } = tender;
  const fate = useFateClient();
  const { timeZone } = useTimeClock();
  const { access } = useCurrentTeam();
  const canManage = hasPermission(access, "tenders.manage");
  const canSeeVendors = hasPermission(access, "vendors.view");

  const resend = usePendingAction(async (inviteId: string) => {
    try {
      await unwrapMutation(
        fate.mutations.tender.resendInvite({
          input: {
            id: tenderId,
            inviteId,
          },
          view: TenderView,
        }),
      );
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t resend the invite. Try again.";
    }
  });

  return (
    <Stack gap="sm">
      {resend.error && (
        <Notice tone="danger" onDismiss={resend.clearError}>
          {resend.error}
        </Notice>
      )}
      <RowList bordered>
        {vendors.map((vendor) => {
          const { id, vendorId, name, email, bid } = vendor;
          const href = vendorId !== null && canSeeVendors ? formatVendorPath(vendorId) : undefined;
          const badge = getVendorBadge(vendor, isClosed);

          return (
            <ListRow
              key={id}
              href={bid ? undefined : href}
              onClick={bid ? () => onOpenBid(bid.id) : undefined}
              actions={
                href !== undefined && bid
                  ? () => [
                      {
                        label: `See ${name} in Vendors`,
                        icon: StorefrontIcon,
                        group: "open",
                        href,
                      },
                    ]
                  : undefined
              }
              dim={isClosed && !bid}
              mark={<AccountAvatar name={name} size={28} />}
              title={name}
              summary={[bid && formatBidCompany(bid), email].filter(Boolean).join(" · ")}
              extra={
                bid &&
                `${bid.fileName}, sent ${formatZonedTime(new Date(bid.submittedAt), timeZone)}`
              }
              status={
                <Badge tone={badge.tone} size="xs">
                  {badge.label}
                </Badge>
              }
              end={
                canManage &&
                !isClosed && (
                  <Tooltip label="Emails a new link. The old one stops working.">
                    <LoadingButton
                      size="compact-xs"
                      variant="subtle"
                      aria-label={`Resend ${name} their invite`}
                      loading={resend.running?.[0] === id}
                      loadingLabel="Sending…"
                      onClick={() => resend.run(id)}
                    >
                      Resend
                    </LoadingButton>
                  </Tooltip>
                )
              }
            />
          );
        })}
      </RowList>
    </Stack>
  );
};
