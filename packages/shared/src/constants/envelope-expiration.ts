import { Duration } from "luxon";

const DAYS_TO_SIGN = 30;

/**
 * When a signing link sent now stops working. Every contract gives the same time to sign.
 */
export const resolveExpiresAt = (): Date =>
  new Date(Date.now() + Duration.fromObject({ days: DAYS_TO_SIGN }).toMillis());
