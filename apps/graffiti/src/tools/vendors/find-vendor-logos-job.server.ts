import type { JobDefinition, JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const FIND_VENDOR_LOGO_JOB_ID = "internal.find-vendor-logo";

const ZFindVendorLogoSchema = z.object({
  vendorId: z.string(),
});

/** Gives one vendor its site's icon as its logo. */
export const FIND_VENDOR_LOGO_JOB_DEFINITION = {
  id: FIND_VENDOR_LOGO_JOB_ID,
  name: "Find Vendor Logo",
  version: "1.0.0",
  trigger: {
    name: FIND_VENDOR_LOGO_JOB_ID,
    schema: ZFindVendorLogoSchema,
  },
  handler: async ({ payload: { vendorId }, io }) => await findLogo(io, vendorId),
} as const satisfies JobDefinition<
  typeof FIND_VENDOR_LOGO_JOB_ID,
  z.infer<typeof ZFindVendorLogoSchema>
>;

const FIND_VENDOR_LOGOS_JOB_ID = "internal.find-vendor-logos";

const ZFindVendorLogosSchema = z.object({});

const VENDORS_A_DAY = 100;

/** The same for each vendor whose site nobody has looked at. */
export const FIND_VENDOR_LOGOS_JOB_DEFINITION = {
  id: FIND_VENDOR_LOGOS_JOB_ID,
  name: "Find Vendor Logos",
  version: "1.0.0",
  trigger: {
    name: FIND_VENDOR_LOGOS_JOB_ID,
    schema: ZFindVendorLogosSchema,
  },
  handler: async ({ io }) => {
    const { findVendorsToCheck } = await import("./vendor-logo.server");
    const ids = await io.runTask(
      "find-vendors",
      async () => await findVendorsToCheck(VENDORS_A_DAY),
    );

    for (const id of ids) {
      await findLogo(io, id);
    }
  },
} as const satisfies JobDefinition<
  typeof FIND_VENDOR_LOGOS_JOB_ID,
  z.infer<typeof ZFindVendorLogosSchema>
>;

const findLogo = async (io: JobRunIO, vendorId: string) => {
  const { findSiteIcon } = await import("@graffiti/server/images/find-site-icon.ts");
  const { findSiteToCheck, findVendorLogo, recordNoLogo } = await import("./vendor-logo.server");

  const website = await io.runTask(
    `find-site-${vendorId}`,
    async () => await findSiteToCheck(vendorId),
  );

  // A task's null comes back as undefined.
  if (!website) {
    return;
  }

  const site = { id: vendorId, website };

  try {
    await io.runTask(`find-${vendorId}`, async () => await findVendorLogo(site, findSiteIcon));
  } catch {
    // Plenty of small companies' sites are down or gone, so that isn't the job failing.
    await io.runTask(`record-${vendorId}`, async () => await recordNoLogo(site));
  }
};
