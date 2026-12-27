import { logger } from "@graffiti/shared/utils/logger.ts";

import { jobs } from "../../server/jobs/client";
import { FIND_VENDOR_LOGO_JOB_DEFINITION } from "./find-vendor-logos-job.server";
import { findSiteToCheck } from "./vendor-logo.server";

/**
 * Looks for a vendor's logo on its site in the background, once its contacts are committed. Never fails: what the
 * person did is saved, and a vendor without a logo has its initials.
 */
export const startFindingLogo = async (vendorId: string) => {
  try {
    if ((await findSiteToCheck(vendorId)) === null) {
      return;
    }

    await jobs.triggerJob({
      name: FIND_VENDOR_LOGO_JOB_DEFINITION.trigger.name,
      payload: {
        vendorId,
      },
    });
  } catch (error) {
    logger.warn({ err: error }, "Failed to start finding a vendor's logo");
  }
};
