import { MapFileDrop } from "@graffiti/ui/estate-map/MapFileDrop";
import { MapPreview } from "@graffiti/ui/estate-map/MapPreview";
import { Stack } from "@mantine/core";

import { KESTREL_GARDENS } from "../../sketches/map/parts/kestrel-gardens";
import { SketchedMap } from "../../sketches/map/parts/sketched-map";
import { Entry, SectionHeader } from "../Reference.tsx";

export function EstateMaps() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Estate map"
        description="The plan of an estate, read from a map file, with what people have put on it."
      />
      {KESTREL_GARDENS && (
        <>
          <Entry
            name="EstateMap"
            from="@graffiti/ui/estate-map/EstateMap"
            purpose="The whole map: its floors, search, the details of what’s pressed, and adding, moving and removing notes and cameras. The page saves them. Give it equipment and people can put that on the map too."
            props={[
              ["estate", "the map file’s contents, with what’s on it now"],
              [
                "onSave, onRemove",
                "saves a change, and resolves to what to say when it didn’t work",
              ],
              ["equipment", "the items there are to put on the map"],
              ["renderDetails", "more sections about what’s pressed"],
              ["isReadOnly", "leaves out adding and changing"],
            ]}
            wide
          >
            <SketchedMap estate={KESTREL_GARDENS} />
          </Entry>
          <Entry
            name="MapPreview"
            from="@graffiti/ui/estate-map/MapPreview"
            purpose="A map to look over before it’s used, with what it has."
            wide
          >
            <MapPreview estate={KESTREL_GARDENS} />
          </Entry>
        </>
      )}
      <Entry
        name="MapFileDrop"
        from="@graffiti/ui/estate-map/MapFileDrop"
        purpose="Takes a map file and checks it. One that can’t be used says why, a line for each mistake."
      >
        <MapFileDrop onEstate={() => {}} />
      </Entry>
    </Stack>
  );
}
