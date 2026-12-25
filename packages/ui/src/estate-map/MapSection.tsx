import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { Button } from "@mantine/core";
import { MapTrifoldIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Section } from "../Section.tsx";
import { SettingsRow } from "../SettingsRow.tsx";
import { MapImportDialog } from "./MapImportDialog.tsx";

type MapSectionProps = {
  /** With what's on it now, or null before there is a map. */
  estate: Estate | null;
  /** Resolves to why it didn't work, or nothing once `estate` is the new map. */
  onImport: (file: Estate) => Promise<PendingActionOutcome>;
};

/** Where the estate's map is added and replaced, as a section of a settings page. It saves on its own. */
export const MapSection = ({ estate, onImport }: MapSectionProps) => {
  const [isImporting, setIsImporting] = useState(false);

  return (
    <>
      <Section id="map" title="Map" icon={MapTrifoldIcon} card>
        <SettingsRow
          label={estate ? estate.name : "No map yet"}
          description={
            estate
              ? describeEstate(estate)
              : "The Map tool is locked until you add the estate’s map."
          }
          actions={
            <Button
              variant="default"
              size="xs"
              leftSection={<UploadSimpleIcon size={14} />}
              onClick={() => setIsImporting(true)}
            >
              {estate ? "Replace map" : "Add map"}
            </Button>
          }
        />
      </Section>

      <MapImportDialog
        opened={isImporting}
        current={estate}
        onImport={onImport}
        onClose={() => setIsImporting(false)}
      />
    </>
  );
};

const describeEstate = ({ towers, floors }: Estate) => {
  const stacks = towers.reduce((sum, tower) => sum + tower.stacks.length, 0);

  return [
    towers.length === 1 ? "1 tower" : `${towers.length} towers`,
    stacks === 1 ? "1 stack" : `${stacks} stacks`,
    floors.map(({ name }) => name).join(" and "),
  ].join(", ");
};
