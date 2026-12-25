import type { TenderRow } from "./views";

const TENDER_STATUSES = {
  open: { label: "Accepting", tone: "info" },
  closed: { label: "Closed", tone: "positive" },
  empty: { label: "No bids", tone: "neutral" },
} as const;

type TenderStatus = keyof typeof TENDER_STATUSES;

type StatusOfTender = Pick<TenderRow, "isClosed" | "bidCount">;

/** Accepting bids until its deadline. After it, closed with bids to open, or without any. */
export const getTenderStatus = ({ isClosed, bidCount }: StatusOfTender): TenderStatus => {
  if (!isClosed) {
    return "open";
  }

  return bidCount > 0 ? "closed" : "empty";
};

export const getTenderBadge = (tender: StatusOfTender) => TENDER_STATUSES[getTenderStatus(tender)];

/** Every status to filter by, with how many tenders have it. */
export const getStatusOptions = (tenders: ReadonlyArray<StatusOfTender>) =>
  Object.entries(TENDER_STATUSES).map(([value, { label }]) => ({
    value,
    label,
    count: tenders.filter((tender) => getTenderStatus(tender) === value).length,
  }));

type StatusOfVendor = Pick<TenderRow["vendors"][number], "isInviteSent" | "hasDeclined" | "hasBid">;

/** Where one vendor stands. A bid says so before the deadline too, though nobody can open it yet. */
export const getVendorBadge = (
  { isInviteSent, hasDeclined, hasBid }: StatusOfVendor,
  isClosed: boolean,
) => {
  if (hasBid) {
    return { label: "Bid sent", tone: "positive" } as const;
  }

  if (hasDeclined) {
    return { label: "Declined", tone: "danger" } as const;
  }

  if (isClosed) {
    return { label: "No bid", tone: "neutral" } as const;
  }

  return isInviteSent
    ? ({ label: "Invited", tone: "neutral" } as const)
    : ({ label: "Email not sent", tone: "warning" } as const);
};

export const formatBidCount = (bids: number, vendors: number) =>
  `${bids} of ${vendors} ${vendors === 1 ? "vendor has" : "vendors have"} bid`;
