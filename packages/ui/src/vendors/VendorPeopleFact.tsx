import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import type { VendorAccess } from "@graffiti/shared/vendors/vendor.ts";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { MembersFact } from "../people/MembersFact.tsx";
import { VENDOR_PEOPLE_ANCHOR } from "./anchors.ts";

/** Who can use the app for a vendor, among its page's facts. Links to them further down. */
export const VendorPeopleFact = ({ people }: Pick<VendorAccess, "people">) => (
  <MembersFact
    people={people}
    face={({ name, email }, size) => <AccountAvatar name={name || email} size={size} />}
    count={people.length}
    href={permalinkHref(VENDOR_PEOPLE_ANCHOR)}
  />
);
