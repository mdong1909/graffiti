import { EquipmentBrowser } from "@graffiti/ui/equipment/EquipmentBrowser";
import { Stack } from "@mantine/core";

import { useEquipment } from "../../sketches/equipment/parts/use-equipment";
import { Entry, SectionHeader } from "../Reference.tsx";

export function EquipmentTiles() {
  return (
    <Stack gap={48}>
      <SectionHeader title="Equipment" description="What an estate looks after, and its files." />
      <Entry
        name="EquipmentBrowser"
        from="@graffiti/ui/equipment/EquipmentBrowser"
        purpose="Everything as tiles, in the order it’s given, with the panel one opens in, and the forms that add, change, replace and retire it. The page saves the changes."
        props={[
          ["equipment", "every tile with its items and files, retired ones too"],
          ["sort", "the `SortMenu` for the order, over the tiles"],
          ["categories", "the estate’s own list, to pick tags from"],
          ["files", "the files there are to link"],
          ["openId, onOpenChange", "the tile or item that’s open"],
          ["actions", "each saves a change, and resolves to what to say when it didn’t work"],
          [
            "extras",
            "what else is known about one: a badge, facts, buttons such as `MapButton`, and sections",
          ],
        ]}
        wide
      >
        <EquipmentBrowser {...useEquipment()} />
      </Entry>
    </Stack>
  );
}
