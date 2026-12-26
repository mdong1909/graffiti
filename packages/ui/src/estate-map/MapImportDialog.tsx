import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { replaceMap } from "@graffiti/shared/estate-map/replace-map.ts";
import { Box, Button } from "@mantine/core";
import { MapTrifoldIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { MapFileDrop } from "./MapFileDrop.tsx";
import { MapPreview } from "./MapPreview.tsx";

type MapImportDialogProps = {
  opened: boolean;
  /** The map the new one replaces, or null for the first. */
  current: Estate | null;
  /** Resolves to why it didn't work, or nothing when it did. */
  onImport: (file: Estate) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** Takes a map file and shows the map as it will be, before it's used. */
export const MapImportDialog = ({ opened, current, onImport, onClose }: MapImportDialogProps) => {
  const [file, setFile] = useState<Estate | null>(null);
  const markers = current?.markers ?? [];
  const next = file && replaceMap(file, markers).estate;

  const save = usePendingAction(async () => {
    const problem = file && (await onImport(file));

    if (problem) {
      return problem;
    }

    onClose();
  });

  const onChooseAnother = () => {
    save.clearError();
    setFile(null);
  };

  return (
    <Dialog
      opened={opened}
      onClose={onClose}
      onExited={onChooseAnother}
      icon={MapTrifoldIcon}
      size={next ? "xl" : "sm"}
      title={next ? "Check the map" : current ? "Replace the map" : "Add the estate’s map"}
      description={next ? next.name : current ? REPLACING : ADDING}
      error={save.error}
      footer={
        next ? (
          <>
            <Button variant="default" disabled={save.pending} onClick={onChooseAnother}>
              Choose another file
            </Button>
            <LoadingButton
              loading={save.pending}
              loadingLabel="Saving map…"
              onClick={() => void save.run()}
            >
              {current ? "Replace the map" : "Use this map"}
            </LoadingButton>
          </>
        ) : (
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
        )
      }
    >
      <Box p="md">
        {next ? (
          <MapPreview estate={next} />
        ) : (
          <MapFileDrop
            findProblems={(estate) => replaceMap(estate, markers).problems ?? []}
            onEstate={setFile}
          />
        )}
      </Box>
    </Dialog>
  );
};

const ADDING = "You do this once. Notes and cameras go on the map afterwards.";

const REPLACING =
  "Notes and cameras stay where they are. Download the map file from Map first if you may want the old one back.";
