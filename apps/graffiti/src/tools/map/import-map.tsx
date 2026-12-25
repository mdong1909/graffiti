import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { writeMapFile } from "@graffiti/shared/estate-map/map-file.ts";
import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { replaceMap } from "@graffiti/shared/estate-map/replace-map.ts";
import { MapFileDrop } from "@graffiti/ui/estate-map/MapFileDrop";
import { MapPreview } from "@graffiti/ui/estate-map/MapPreview";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Group, Stack, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { EstateMapView } from "./views";

type ImportMapProps = {
  /** The map this one replaces, or null for the first. */
  current: Estate | null;
  onCancel?: (() => void) | undefined;
  /** Settles once the page has the new map. */
  onImported: () => Promise<void>;
};

/** Takes the estate's map file, shows it as it will be, and saves it. */
export const ImportMap = ({ current, onCancel, onImported }: ImportMapProps) => {
  const fate = useFateClient();
  const [file, setFile] = useState<Estate | null>(null);
  const markers = current?.markers ?? [];
  const next = file && replaceMap(file, markers).estate;

  const save = usePendingAction(async () => {
    if (!file) {
      return;
    }

    try {
      await unwrapMutation(
        fate.mutations.estateMap.import({
          input: {
            file: writeMapFile(file),
          },
          view: EstateMapView,
        }),
      );
      await onImported();
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t save the map. Try again.";
    }
  });

  if (!next) {
    return (
      <Stack gap="lg" maw={640}>
        <Stack gap={4}>
          <Title order={2}>{current ? "Replace the map" : "Import the estate’s map"}</Title>
          <Text size="sm" c="dimmed">
            {current
              ? "The new drawing takes the place of this one. Notes and cameras stay where they are. Download the map file first if you may want the old one back."
              : "You do this once. Notes and cameras go on the map afterwards."}
          </Text>
        </Stack>
        <MapFileDrop
          findProblems={(estate) => replaceMap(estate, markers).problems ?? []}
          onEstate={setFile}
        />
        {onCancel && (
          <Button variant="default" w="fit-content" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      <Stack gap={4}>
        <Title order={2}>Check the map</Title>
        <Text size="sm" c="dimmed">
          {next.name}
        </Text>
      </Stack>
      <MapPreview estate={next} />
      {save.error !== null && <Notice tone="danger">{save.error}</Notice>}
      <Group gap="xs">
        <Button loading={save.pending} onClick={() => void save.run()}>
          {current ? "Replace the map" : "Use this map"}
        </Button>
        <Button
          variant="default"
          disabled={save.pending}
          onClick={() => {
            save.clearError();
            setFile(null);
          }}
        >
          Choose another file
        </Button>
      </Group>
    </Stack>
  );
};
