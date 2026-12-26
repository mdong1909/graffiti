import { MapLocked } from "@graffiti/ui/estate-map/MapLocked";
import { MapSection } from "@graffiti/ui/estate-map/MapSection";
import { Stack } from "@mantine/core";

import { KESTREL_GARDENS } from "../../sketches/map/parts/kestrel-gardens";
import { SketchedMap } from "../../sketches/map/parts/sketched-map";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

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
            purpose="The whole map: its floors, search, the details of what’s pressed, and adding, moving and removing what’s on it. The plan drags, zooms (a pinch, Ctrl or ⌘ and the wheel, or + and −) and turns (two fingers, Shift and a drag, or [ and ]). The page saves the changes. Give it equipment and people can put that on the map too, each item once, and it can open on one or start putting it there."
            props={[
              ["estate", "the map file’s contents, with what’s on it now"],
              [
                "onSave, onRemove",
                "saves a change, and resolves to what to say when it didn’t work",
              ],
              [
                "equipment",
                "the items there are to put on the map, with their icons and where they open",
              ],
              ["openOn", "what it opens on, or a piece of equipment to put on it"],
              ["renderDetails", "more sections about what’s pressed"],
              ["isReadOnly", "leaves out adding and changing"],
            ]}
            wide
          >
            <SketchedMap estate={KESTREL_GARDENS} />
          </Entry>
          <Entry
            name="MapSection"
            from="@graffiti/ui/estate-map/MapSection"
            purpose="Where the map is added and replaced, in the estate settings. It opens a dialog that takes the file, says what’s wrong with one that can’t be used, and shows the map before it’s saved."
            props={[
              ["estate", "the map there is, or null"],
              ["onImport", "saves the file, and resolves to what to say when it didn’t work"],
            ]}
          >
            <Stack gap="lg">
              <Variant label="Before there’s a map">
                <MapSection estate={null} onImport={async () => {}} />
              </Variant>
              <Variant label="With one">
                <MapSection estate={KESTREL_GARDENS} onImport={async () => {}} />
              </Variant>
            </Stack>
          </Entry>
        </>
      )}
      <Entry
        name="MapLocked"
        from="@graffiti/ui/estate-map/MapLocked"
        purpose="What Map says until there is one. Someone who can add it gets a link to where."
      >
        <Stack gap="lg">
          <Variant label="For an admin">
            <MapLocked settingsHref="/ui/estate-map" />
          </Variant>
          <Variant label="For everyone else">
            <MapLocked />
          </Variant>
        </Stack>
      </Entry>
    </Stack>
  );
}
