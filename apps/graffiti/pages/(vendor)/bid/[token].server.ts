import { defineHandler } from "void";
import type { InferProps } from "void";

import { rateLimitMiddleware } from "../../../src/server/rate-limit";
import { bidTokenRateLimit } from "../../../src/server/rate-limit/rate-limits";
import { getEstateTimeZone } from "../../../src/server/team/get-estate-time-zone";
import { findBidPage } from "../../../src/tools/tenders/bids.server";
import { formatZonedTime } from "../../../src/tools/tenders/zoned-time";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(rateLimitMiddleware(bidTokenRateLimit), async (c) => {
  const token = c.req.param("token") ?? "";
  const page = await findBidPage(token);

  if (!page) {
    return {
      tender: null,
    } as const;
  }

  const { tender, teamName, vendorName, isClosed, bid } = page;
  const timeZone = await getEstateTimeZone(tender.teamId);

  return {
    token,
    teamName,
    vendorName,
    tender: {
      title: tender.title,
      description: tender.description,
      closesAt: formatZonedTime(tender.closesAt, timeZone),
      isClosed,
    },
    bid: bid && {
      fileName: bid.fileName,
      submittedAt: formatZonedTime(bid.submittedAt, timeZone),
    },
  };
});
