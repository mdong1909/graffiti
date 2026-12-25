export const TENDERS_PATH = "/tenders";

/** The statuses the page shows the tenders of, with commas between. */
export const STATUS_PARAM = "status";

/** The query parameter naming the tender that's open. */
export const OPEN_TENDER_PARAM = "tender";

export const formatTenderPath = (id: string) => `${TENDERS_PATH}?${OPEN_TENDER_PARAM}=${id}`;

/** One bid's PDF, once its tender has closed. */
export const formatBidPdfPath = (bidId: string) => `/api/tenders/bids/${bidId}`;

/** Where a vendor bids. The token is all that opens it. */
export const formatBidPath = (token: string) => `/bid/${token}`;

/** On a vendor's link: asks them at once whether they want to decline. */
export const DECLINE_PARAM = "decline";

/** Only asks. Mail scanners open the links in an email, and that must not decline for anyone. */
export const formatDeclinePath = (token: string) => `${formatBidPath(token)}?${DECLINE_PARAM}=1`;
