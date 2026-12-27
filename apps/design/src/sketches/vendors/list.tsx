import { countHistory, findSameVendors } from "@graffiti/shared/vendors/vendor.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Badge } from "@graffiti/ui/Badge";
import { Tile } from "@graffiti/ui/Tile";
import { Tiles } from "@graffiti/ui/Tiles";
import { Stack } from "@mantine/core";

import type { SketchInfo } from "../sketch";
import { ESTATE_VENDORS, VENDOR_HREF } from "./parts/estate-vendors";
import { useCategoryFilter, VendorsBar } from "./parts/vendors-bar";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "A tile for each vendor from A to Z, with how many contracts, tenders, issues and documents it has. A filter picks categories. The header’s search finds one by name, UEN or contact.",
  tradeOff: "Doesn’t say who was used lately, who has something open or how to reach anyone.",
  status: "mirror",
  alternativesFor: "The list",
  order: 10,
};

export const Sketch = () => {
  const { shown, ...filter } = useCategoryFilter(ESTATE_VENDORS);

  return (
    <TilesPage>
      <Stack gap="lg">
        <VendorsBar {...filter} />
        <Tiles columns={3} phoneColumns={1}>
          {shown.map((vendor) => (
            <Tile
              key={vendor.id}
              href={VENDOR_HREF}
              mark={<AccountAvatar name={vendor.name} size={28} />}
              name={vendor.name}
              meta={countHistory(vendor)
                .map(({ label }) => label)
                .join(", ")}
              metaLines={2}
              badge={
                findSameVendors(vendor, ESTATE_VENDORS).length > 0 && (
                  <Badge tone="warning" size="xs">
                    Listed twice?
                  </Badge>
                )
              }
            />
          ))}
        </Tiles>
      </Stack>
    </TilesPage>
  );
};
