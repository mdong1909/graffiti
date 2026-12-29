import { findSameVendors, sortVendors, summarizeVendor } from "@graffiti/shared/vendors/vendor.ts";
import type { VendorOrder } from "@graffiti/shared/vendors/vendor.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { VendorGrid } from "@graffiti/ui/vendors/VendorGrid";
import { Stack } from "@mantine/core";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import { ESTATE_VENDORS, VENDOR_HREF } from "./parts/estate-vendors";
import { VENDOR_LOGOS } from "./parts/vendor-logos";
import { VendorsBar } from "./parts/vendors-bar";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Every vendor from A to Z, as gravity lists teams: its logo, its name and, under that, its tags and how much is open with it. One that may be listed twice says “Duplicate?”. A vendor without a logo has its initials. They can go by their latest activity instead, and the header’s search finds one by name, UEN or contact.",
  tradeOff:
    "A vendor with no tag and nothing open has only its name, and the mark doesn’t say which other vendor it means.",
  status: "mirror",
  alternativesFor: "The list",
  order: 10,
};

export const Sketch = () => {
  const [order, setOrder] = useState<VendorOrder>("name");

  return (
    <TilesPage>
      <Stack gap="lg">
        <VendorsBar order={order} onOrderChange={setOrder} />
        <VendorGrid
          vendors={sortVendors(ESTATE_VENDORS, order).map((vendor) => ({
            id: vendor.id,
            name: vendor.name,
            href: VENDOR_HREF,
            logoUrl: VENDOR_LOGOS[vendor.id],
            summary: summarizeVendor(vendor),
            isDuplicate: findSameVendors(vendor, ESTATE_VENDORS).length > 0,
          }))}
        />
      </Stack>
    </TilesPage>
  );
};
