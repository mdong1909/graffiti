import { sendMail } from "@graffiti/email/mailer";
import { BidReceiptEmailTemplate } from "@graffiti/email/templates/bid-receipt";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { createElement } from "react";

import { getEmailContext } from "../../server/email/get-email-context";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { formatBidCompany } from "./company";
import type { BidCompany } from "./company";
import { formatUtcTime, formatZonedTime } from "./zoned-time";

type BidReceipt = {
  inviteId: string;
  vendorName: string;
  company: BidCompany;
  email: string;
  tender: { estateId: number; title: string };
  fileName: string;
  /** In hex. */
  sha256: string;
  /** By the database's clock, as the deadline is. */
  submittedAt: Date;
  isReplacement: boolean;
};

/**
 * Emails a vendor a receipt for the bid they just sent, and says whether it went out. Sent now rather than in a job,
 * whose stored payload would tell the estate about a sealed bid. Without the vendor's link, so it can be shown to others.
 */
export const sendBidReceipt = async ({
  inviteId,
  vendorName,
  company,
  email,
  tender,
  fileName,
  sha256,
  submittedAt,
  isReplacement,
}: BidReceipt) => {
  try {
    const { emailsDisabled, teamName } = await getEmailContext({ estateId: tender.estateId });

    if (emailsDisabled) {
      return false;
    }

    await sendMail({
      to: email,
      subject: `${teamName} received your bid: ${tender.title}`,
      react: createElement(BidReceiptEmailTemplate, {
        assetBaseUrl: getAppUrl(),
        teamName,
        vendorName,
        company: formatBidCompany(company),
        title: tender.title,
        fileName,
        receivedAt: formatZonedTime(submittedAt, await getEstateTimeZone(tender.estateId)),
        receivedAtUtc: formatUtcTime(submittedAt),
        sha256,
        isReplacement,
      }),
    });

    return true;
  } catch (error) {
    logger.error({ inviteId, error }, "Couldn't send a bid's receipt");

    return false;
  }
};
