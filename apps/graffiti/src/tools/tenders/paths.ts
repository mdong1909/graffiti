export const TENDERS_PATH = "/tenders";

export const formatTenderPath = (id: string) => `${TENDERS_PATH}/${id}`;

/** Where a vendor bids. The token is all that opens it. */
export const formatBidPath = (token: string) => `/bid/${token}`;
