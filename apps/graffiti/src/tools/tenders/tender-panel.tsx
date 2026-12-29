import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { Badge } from "@graffiti/ui/Badge";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { SidePanel, SidePanelContent, SidePanelTop } from "@graffiti/ui/SidePanel";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Button, Group, SegmentedControl, Stack, Text } from "@mantine/core";
import {
  ArrowLeftIcon,
  DownloadSimpleIcon,
  LockSimpleIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { useReadWhileOpen } from "../../client/notifications/notifications-provider";
import { RecordTags } from "../../client/tags/record-tags";
import { useCurrentTeam } from "../../client/team/team-provider";
import { PdfReader } from "../files/pdf-reader";
import { formatBidCompany } from "./company";
import { downloadBids } from "./download-bids";
import { Fingerprint } from "./fingerprint";
import { InviteVendorsDialog } from "./invite-vendors-dialog";
import { formatBidPdfPath } from "./paths";
import { TenderActivity } from "./tender-activity";
import { formatBidCount, getTenderBadge } from "./tender-status";
import { VendorRows } from "./vendor-rows";
import type { TenderRow, VendorChoice } from "./views";
import { formatZonedTime } from "./zoned-time";

import classes from "./tenders.module.css";

type PanelTab = "bids" | "details";

type TenderPanelProps = {
  tender: TenderRow;
  /** The vendors there are to invite. */
  vendorChoices: ReadonlyArray<VendorChoice>;
  /** Leave one out at the end of the list. */
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/** A tender in the panel at the side: its vendors and their bids, each bid's PDF once it has closed, and its details. */
export const TenderPanel = ({
  tender,
  vendorChoices,
  onPrevious,
  onNext,
  onClose,
}: TenderPanelProps) => {
  const { timeZone } = useTimeClock();
  const canManage = hasPermission(useCurrentTeam().access, "tenders.manage");
  const [tab, setTab] = useState<PanelTab>("bids");
  const [openBidId, setOpenBidId] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);

  const { id, title, closesAt, isClosed, bidCount, vendors } = tender;

  useReadWhileOpen(`tender:${id}`);

  const closes = formatZonedTime(new Date(closesAt), timeZone);
  const canInvite = canManage && !isClosed;
  const download = usePendingAction(async () => {
    try {
      await downloadBids(tender);
    } catch {
      return "Couldn’t download the bids. Try again.";
    }
  });
  const downloadAll = vendors.filter(({ bid }) => bid !== null).length > 1 && (
    <LoadingButton
      size="compact-sm"
      variant="default"
      ml="auto"
      leftSection={<DownloadSimpleIcon size={14} />}
      loading={download.pending}
      loadingLabel="Downloading…"
      onClick={() => download.run()}
    >
      Download all bids
    </LoadingButton>
  );
  const downloadProblem = download.error && (
    <Box mx="md" mb="sm">
      <Notice tone="danger" onDismiss={download.clearError}>
        {download.error}
      </Notice>
    </Box>
  );
  // Another tender's bid isn't found here, so stepping to the next one shows its vendors.
  const reading = vendors.find(({ bid }) => bid !== null && bid.id === openBidId);

  return (
    <>
      <SidePanel
        title={title}
        description={`${isClosed ? "Closed" : "Closes"} ${closes}`}
        stepsThrough="tender"
        isBehindDialog={isInviting}
        onPrevious={isInviting ? undefined : onPrevious}
        onNext={isInviting ? undefined : onNext}
        onClose={onClose}
      >
        {reading?.bid ? (
          <>
            <SidePanelTop>
              <Group mx="md" mb="sm" gap="xs" wrap="nowrap">
                <Button
                  size="compact-sm"
                  variant="default"
                  leftSection={<ArrowLeftIcon size={14} />}
                  onClick={() => setOpenBidId(null)}
                >
                  All bids
                </Button>
                <Text size="sm" fw={500} truncate>
                  {reading.name}
                </Text>
                {downloadAll}
              </Group>
              {downloadProblem}
              {reading.bid.uen && (
                <Text mx="md" size="sm">
                  {formatBidCompany(reading.bid)}
                </Text>
              )}
              {reading.bid.sha256 && (
                <Box mx="md" mb="sm">
                  <Fingerprint sha256={reading.bid.sha256} />
                </Box>
              )}
            </SidePanelTop>
            <PdfReader key={reading.bid.id} url={formatBidPdfPath(reading.bid.id)} />
          </>
        ) : (
          <>
            <Group mx="md" mb="sm" gap="xs" justify="space-between">
              <SegmentedControl<PanelTab>
                size="xs"
                aria-label="What to show"
                data={[
                  { value: "bids", label: "Bids" },
                  { value: "details", label: "Details" },
                ]}
                value={tab}
                onChange={setTab}
              />
              {canInvite && (
                <Button
                  size="compact-sm"
                  variant="default"
                  leftSection={<UserPlusIcon size={14} />}
                  onClick={() => setIsInviting(true)}
                >
                  Invite vendors
                </Button>
              )}
              {downloadAll}
            </Group>
            {downloadProblem}
            <SidePanelContent>
              {tab === "bids" ? (
                <Stack gap="md">
                  {!isClosed && (
                    <Notice tone="info" icon={LockSimpleIcon}>
                      {formatBidCount(bidCount, vendors.length)}. Nobody here can open a bid until
                      the deadline.
                    </Notice>
                  )}
                  <VendorRows key={id} tender={tender} onOpenBid={setOpenBidId} />
                </Stack>
              ) : (
                <TenderFacts tender={tender} closes={closes} />
              )}
            </SidePanelContent>
          </>
        )}
      </SidePanel>

      {isInviting && (
        <InviteVendorsDialog
          tenderId={id}
          vendorChoices={vendorChoices}
          onClose={() => setIsInviting(false)}
        />
      )}
    </>
  );
};

const TenderFacts = ({ tender, closes }: { tender: TenderRow; closes: string }) => {
  const { description, isClosed, createdBy, vendors, activity } = tender;
  const badge = getTenderBadge(tender);

  return (
    <Stack gap="lg">
      {description !== "" && (
        <Text size="sm" className={classes.description}>
          {description}
        </Text>
      )}
      <RecordTags key={tender.id} kind="Tenders" recordId={tender.id} />
      <FactGrid
        groups={[
          [
            { label: "Status", value: <Badge tone={badge.tone}>{badge.label}</Badge> },
            { label: isClosed ? "Closed" : "Closes", value: closes },
            { label: "Opened by", value: createdBy },
          ],
          [{ label: "Invited", value: String(vendors.length) }],
        ]}
      />
      <TenderActivity activity={activity} />
    </Stack>
  );
};
