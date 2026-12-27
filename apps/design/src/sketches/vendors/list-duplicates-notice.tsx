import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Stack } from "@mantine/core";

import type { SketchInfo } from "../sketch";
import { ESTATE_VENDORS, findVendor, LIFTS_ID } from "./parts/estate-vendors";
import { LogoTiles } from "./parts/logo-tiles";
import { useCategoryFilter, VendorsBar } from "./parts/vendors-bar";

export const sketch: SketchInfo = {
  title: "Logos, duplicates on top",
  summary:
    "The same tiles with nothing on them but a logo and a name. A line over the list names the two that may be duplicates, with a button to merge them.",
  tradeOff:
    "The line stays until someone merges them, and only an admin can. Several pairs would need one line that opens a list.",
  status: "proposed",
  alternativesFor: "The list",
  order: 30,
};

export const Sketch = () => {
  const { shown, ...filter } = useCategoryFilter(ESTATE_VENDORS);

  return (
    <TilesPage>
      <Stack gap="lg">
        <VendorsBar {...filter} />
        <Notice
          tone="warning"
          action={
            <Button size="compact-sm" variant="default">
              Merge
            </Button>
          }
        >
          {`Possible duplicate: ${findVendor(LIFTS_ID).name} and ${findVendor("up-and-down-twice").name}`}
        </Notice>
        <LogoTiles vendors={shown} />
      </Stack>
    </TilesPage>
  );
};
