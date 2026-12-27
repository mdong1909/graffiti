import { RowList } from "@graffiti/ui/RowList";
import { VendorContactRow } from "@graffiti/ui/vendors/VendorContactRow";
import { VendorHistory } from "@graffiti/ui/vendors/VendorHistory";
import { Stack } from "@mantine/core";

import { findVendor, LIFTS_ID } from "../../sketches/vendors/parts/estate-vendors";
import { Entry, SectionHeader } from "../Reference.tsx";

export const Vendors = () => (
  <Stack gap={48}>
    <SectionHeader
      title="Vendors"
      description="Who to reach at a company the estate deals with, and what it was part of."
      entries={["VendorContactRow", "VendorHistory"]}
    />
    <Entry
      name="VendorContactRow"
      from="@graffiti/ui/vendors/VendorContactRow"
      purpose="Someone to reach at a vendor, in a RowList, with links that write to them and call them."
      props={[["contact", "a name, role, email and phone, of which any but one can be empty"]]}
    >
      <RowList bordered>
        {VENDOR.contacts.map((contact) => (
          <VendorContactRow key={contact.id} contact={contact} />
        ))}
      </RowList>
    </Entry>
    <Entry
      name="VendorHistory"
      from="@graffiti/ui/vendors/VendorHistory"
      purpose="Everything a vendor was part of, with a filter by kind. Its rows are VendorHistoryRow, for a list of only some of it."
      props={[["history", "each with its kind, title, day, link and status, the latest first"]]}
    >
      <VendorHistory history={VENDOR.history} />
    </Entry>
  </Stack>
);

const VENDOR = findVendor(LIFTS_ID);
