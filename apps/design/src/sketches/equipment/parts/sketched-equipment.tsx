import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EquipmentBrowser } from "@graffiti/ui/equipment/EquipmentBrowser";
import { VisuallyHidden } from "@mantine/core";
import type { ComponentProps } from "react";

/** The app's equipment page. */
export const SketchedEquipment = (props: ComponentProps<typeof EquipmentBrowser>) => (
  <TilesPage>
    <VisuallyHidden component="h1">Equipment</VisuallyHidden>
    <EquipmentBrowser {...props} />
  </TilesPage>
);
