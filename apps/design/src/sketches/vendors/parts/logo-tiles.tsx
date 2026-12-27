import { findSameVendors } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Badge } from "@graffiti/ui/Badge";
import { Tile } from "@graffiti/ui/Tile";
import { Tiles } from "@graffiti/ui/Tiles";

import { ESTATE_VENDORS, VENDOR_HREF } from "./estate-vendors";
import { VENDOR_LOGOS } from "./vendor-logos";

type LogoTilesProps = {
  vendors: ReadonlyArray<Vendor>;
  /** Marks each one that may be the same company as another. */
  marksDuplicates?: boolean;
};

/** A tile for each vendor with only its logo and its name. */
export const LogoTiles = ({ vendors, marksDuplicates = false }: LogoTilesProps) => (
  <Tiles columns={3} phoneColumns={1}>
    {vendors.map((vendor) => (
      <Tile
        key={vendor.id}
        href={VENDOR_HREF}
        mark={<AccountAvatar name={vendor.name} src={VENDOR_LOGOS[vendor.id]} size={36} />}
        name={vendor.name}
        end={
          marksDuplicates &&
          findSameVendors(vendor, ESTATE_VENDORS).length > 0 && (
            <Badge tone="warning" size="xs">
              Duplicate?
            </Badge>
          )
        }
      />
    ))}
  </Tiles>
);
