import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { Stack } from "@mantine/core";

import type { SketchInfo } from "../sketch";
import { ESTATE_VENDORS } from "./parts/estate-vendors";
import { LogoTiles } from "./parts/logo-tiles";
import { useCategoryFilter, VendorsBar } from "./parts/vendors-bar";

export const sketch: SketchInfo = {
  title: "Logos, duplicates marked",
  summary:
    "Each tile is a logo and a name. One that may be listed twice says “Duplicate?” at the tile’s end. A vendor without a logo keeps its initials.",
  tradeOff:
    "What a vendor has done is only on its page, and the mark doesn’t say which other vendor it means.",
  status: "proposed",
  alternativesFor: "The list",
  order: 20,
};

export const Sketch = () => {
  const { shown, ...filter } = useCategoryFilter(ESTATE_VENDORS);

  return (
    <TilesPage>
      <Stack gap="lg">
        <VendorsBar {...filter} />
        <LogoTiles vendors={shown} marksDuplicates />
      </Stack>
    </TilesPage>
  );
};
