import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Badge } from "@graffiti/ui/Badge";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { ListRow } from "@graffiti/ui/ListRow";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Stack } from "@mantine/core";
import { EnvelopeSimpleIcon, StorefrontIcon } from "@phosphor-icons/react";
import { useState } from "react";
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

  const [recipient, setRecipient] = useState<TenderRow["vendors"][number] | null>(null);

  const [resentId, setResentId] = useState<string | null>(null);
  const resent = vendors.find(({ id, isInviteSent }) => id === resentId && isInviteSent);
  const resend = async (inviteId: string) => {
    setResentId(null);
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
      setResentId(inviteId);
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t resend the invite. Try again.";
    }
  };

  return (
    <Stack gap="sm">
      {!isClosed && resent && (
        <Notice tone="positive" onDismiss={() => setResentId(null)}>
          New link sent to {resent.email}.
        </Notice>
      )}
      <RowList bordered>
        {vendors.map((vendor) => {
          const { id, vendorId, name, email, bid, hasBid } = vendor;
          const href = vendorId !== null && canSeeVendors ? formatVendorPath(vendorId) : undefined;
          const badge = getVendorBadge(vendor, isClosed);
          const emailFailed = !isClosed && !vendor.isInviteSent;

          return (
            <ListRow
              key={id}
              href={bid ? undefined : href}
              onClick={bid ? () => onOpenBid(bid.id) : undefined}
              dim={isClosed && !bid}
              mark={<AccountAvatar name={name} size={28} />}
              title={name}
              summary={[
                bid && formatBidCompany(bid),
                email,
                emailFailed && badge.label !== "Email not sent" && "Email not sent",
              ]
                .filter(Boolean)
                .join(" · ")}
              extra={
                bid &&
                `${bid.fileName}, sent ${formatZonedTime(new Date(bid.submittedAt), timeZone)}`
              }
              status={
                <Badge tone={badge.tone} size="xs">
                  {badge.label}
                </Badge>
              }
              label={name}
              actions={
                canManage && !isClosed && hasBid
                  ? () => [
                      {
                        group: "other",
                        label: "Restore vendor access",
                        icon: EnvelopeSimpleIcon,
                        asks: true,
                        onSelect: () => setRecipient(vendor),
                      },
                    ]
                  : href !== undefined && bid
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
              end={
                !hasBid &&
                canManage &&
                !isClosed && (
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    aria-label={`Resend ${name} their invite`}
                    onClick={() => setRecipient(vendor)}
                  >
                    Resend
                  </Button>
                )
              }
            />
          );
        })}
      </RowList>
      {recipient && !isClosed && canManage && (
        <ConfirmModal
          opened
          onClose={() => setRecipient(null)}
          icon={EnvelopeSimpleIcon}
          title={recipient.hasBid ? "Restore vendor access?" : "Send a new link?"}
          action={recipient.hasBid ? "Send recovery link" : "Resend invite"}
          loadingLabel="Sending…"
          onConfirm={() => resend(recipient.id)}
        >
          {recipient.hasBid
            ? `Only do this if ${recipient.name} lost access. A new link to ${recipient.email} lets them download or replace their sealed bid until closing. Their bid stays in place.`
            : `The new link goes to ${recipient.email}.`}{" "}
          Their previous link will stop working.
        </ConfirmModal>
      )}
    </Stack>
  );
};
