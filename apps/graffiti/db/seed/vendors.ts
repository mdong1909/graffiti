import { createIssue } from "../../src/tools/issues/change-issue.server";
import { linkVendor } from "../../src/tools/issues/link-things.server";
import { createVendor, updateVendor } from "../../src/tools/vendors/change-vendor.server";
import { findOrCreateVendor } from "../../src/tools/vendors/find-or-create-vendor.server";
import { db } from "../client";

/** Who looks after the lifts, with an issue and someone to call, and a second one that may be the same company. */
export const seedVendors = async (adminId: number, estateId: number) => {
  const lifts = await db.transaction(
    async (tx) => await findOrCreateVendor(tx, estateId, LIFTS_VENDOR),
  );

  await updateVendor(adminId, {
    id: lifts,
    uen: "201912345K",
    contacts: [
      {
        name: "Lifty McFakerson",
        role: "Service manager",
        email: "lifty@example.com",
        phone: "+65 6000 0001",
      },
    ],
  });
  await createVendor(adminId, {
    name: `${LIFTS_VENDOR} Pte Ltd`,
    uen: null,
    categoryIds: [],
    contacts: [],
  });

  const issueId = await createIssue(adminId, {
    title: "Lift 2 stops between floors",
  });

  await linkVendor(adminId, {
    id: issueId,
    vendor: LIFTS_VENDOR,
  });
};

const LIFTS_VENDOR = "Up and Down Lifts Example";
