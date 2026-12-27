import type { ComponentProps } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { Badge } from "../Badge.tsx";
import { Tile } from "../Tile.tsx";
import { Tiles } from "../Tiles.tsx";

type VendorTilesProps = {
  vendors: ReadonlyArray<{
    id: string;
    name: string;
    href: ComponentProps<typeof Tile>["href"];
    /** Its initials are drawn without one. */
    logoUrl: string | undefined;
    /** It may be the same company as another one. */
    isDuplicate: boolean;
  }>;
};

/** A tile for each vendor with only its logo and its name, and a mark on one that may be listed twice. */
export const VendorTiles = ({ vendors }: VendorTilesProps) => (
  <Tiles columns={3} phoneColumns={1}>
    {vendors.map(({ id, name, href, logoUrl, isDuplicate }) => (
      <Tile
        key={id}
        href={href}
        mark={<AccountAvatar name={name} src={logoUrl} size={36} />}
        name={name}
        // Lets a long name wrap, so the mark doesn't cut it off.
        metaLines={2}
        end={
          isDuplicate && (
            <Badge tone="warning" size="xs">
              Duplicate?
            </Badge>
          )
        }
      />
    ))}
  </Tiles>
);
