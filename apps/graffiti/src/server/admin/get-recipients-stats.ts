import { ReadStatus, SendStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { count } from "drizzle-orm";

import { db } from "../../../db/client";
import { recipients } from "../../../db/schema/index";

export const getRecipientsStats = async () => {
  const results = await db
    .select({
      readStatus: recipients.readStatus,
      signingStatus: recipients.signingStatus,
      sendStatus: recipients.sendStatus,
      total: count(),
    })
    .from(recipients)
    .groupBy(recipients.readStatus, recipients.signingStatus, recipients.sendStatus);

  const stats = {
    TOTAL_RECIPIENTS: 0,
    [ReadStatus.OPENED]: 0,
    [ReadStatus.NOT_OPENED]: 0,
    [SigningStatus.SIGNED]: 0,
    [SigningStatus.NOT_SIGNED]: 0,
    [SigningStatus.REJECTED]: 0,
    [SendStatus.SENT]: 0,
    [SendStatus.NOT_SENT]: 0,
  };

  results.forEach((result) => {
    const { readStatus, signingStatus, sendStatus, total } = result;

    stats[readStatus] += total;
    stats[signingStatus] += total;
    stats[sendStatus] += total;

    stats.TOTAL_RECIPIENTS += total;
  });

  return stats;
};
