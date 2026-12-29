import { findSameVendors } from "@graffiti/shared/vendors/vendor.ts";
import { VendorContacts } from "@graffiti/ui/vendors/VendorContacts";
import { VendorHistory } from "@graffiti/ui/vendors/VendorHistory";
import { VendorPeople } from "@graffiti/ui/vendors/VendorPeople";
import { VendorTiles } from "@graffiti/ui/vendors/VendorTiles";
import { Stack } from "@mantine/core";

import {
  ESTATE_VENDORS,
  findVendor,
  LIFTS_ID,
  VENDOR_HREF,
} from "../../sketches/vendors/parts/estate-vendors";
import { VENDOR_LOGOS } from "../../sketches/vendors/parts/vendor-logos";
import { VENDOR_PEOPLE_ACTIONS } from "../../sketches/vendors/parts/vendor-people-actions";
import { Entry, SectionHeader } from "../Reference.tsx";

export const Vendors = () => (
  <Stack gap={48}>
    <SectionHeader
      title="Vendors"
      description="Who to reach at a company the estate deals with, and what it was part of."
      entries={["VendorTiles", "VendorContacts", "VendorPeople", "VendorHistory"]}
    />
    <Entry
      name="VendorTiles"
      from="@graffiti/ui/vendors/VendorTiles"
      purpose="Vendors to open, each with its logo, or its initials without one. A possible duplicate says so."
      props={[["vendors", "each with its name, link, logo and whether it may be listed twice"]]}
    >
      <VendorTiles
        vendors={ESTATE_VENDORS.map((vendor) => ({
          id: vendor.id,
          name: vendor.name,
          href: VENDOR_HREF,
          logoUrl: VENDOR_LOGOS[vendor.id],
          isDuplicate: findSameVendors(vendor, ESTATE_VENDORS).length > 0,
        }))}
      />
    </Entry>
    <Entry
      name="VendorContacts"
      from="@graffiti/ui/vendors/VendorContacts"
      purpose="Who to reach at a vendor, for the side column of its page, with links that call them and write to them."
      props={[
        ["contacts", "each with a name, role, email and phone, of which any but one can be empty"],
      ]}
    >
      <VendorContacts contacts={VENDOR.contacts} />
    </Entry>
    <Entry
      name="VendorPeople"
      from="@graffiti/ui/vendors/VendorPeople"
      purpose="Who can use the app for a vendor and who is invited to, for an admin to add to or end. Issues they saw before are listed to share again."
      props={[
        ["access", "the people, the invites not taken up yet, and the issues shared before"],
        ["contacts", "offered when inviting"],
        ["canInvite", "false for an archived vendor"],
        ["onInvite, onResend, onWithdraw", "each resolves to why it didn’t work"],
        ["onEndPerson, onEndAll, onShareAgain", "each resolves to why it didn’t work"],
      ]}
    >
      <VendorPeople
        vendorName={VENDOR.name}
        contacts={VENDOR.contacts}
        access={ACCESS}
        canInvite
        {...VENDOR_PEOPLE_ACTIONS}
      />
    </Entry>
    <Entry
      name="VendorHistory"
      from="@graffiti/ui/vendors/VendorHistory"
      purpose="Everything a vendor was part of: what’s open now, then the rest by year. Its rows are VendorHistoryRow, for a list of only some of it."
      props={[["history", "each with its kind, title, day, link and status, the latest first"]]}
    >
      <VendorHistory history={VENDOR.history} />
    </Entry>
  </Stack>
);

const VENDOR = findVendor(LIFTS_ID);

const ACCESS = {
  people: [{ id: "casey", name: "Casey Example", email: "casey@example.com" }],
  invites: [
    { id: "robin", email: "robin@example.com", isExpired: false },
    { id: "sam", email: "sam@example.com", isExpired: true },
  ],
  pastIssues: [
    { id: "tiles", number: 42, title: "Loose tiles by the lift", newCommentCount: 2 },
    { id: "updates", number: 31, title: "Weekly updates", newCommentCount: 0 },
  ],
};
