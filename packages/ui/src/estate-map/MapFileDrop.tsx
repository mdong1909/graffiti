import {
  MAP_TOO_LARGE,
  MAX_MAP_FILE_LENGTH,
  parseMapFile,
} from "@graffiti/shared/estate-map/map-file.ts";
import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { List, Stack, Text } from "@mantine/core";
import { useState } from "react";

import { FileDropZone } from "../FileDropZone.tsx";
import { Notice } from "../Notice.tsx";

type MapFileDropProps = {
  /** More that can be wrong with a file than what it says about itself. Empty when it can be used. */
  findProblems?: ((estate: Estate) => ReadonlyArray<string>) | undefined;
  /** A file that can be used was chosen. */
  onEstate: (estate: Estate) => void;
};

/** Takes a map file and checks it. One that can't be used says why. */
export const MapFileDrop = ({ findProblems, onEstate }: MapFileDropProps) => {
  const [problems, setProblems] = useState<ReadonlyArray<string>>([]);

  const onFiles = async ([file]: Array<File>) => {
    if (!file) {
      return;
    }

    if (file.size > MAX_MAP_FILE_LENGTH * ROOM_FOR_SPACES) {
      setProblems([MAP_TOO_LARGE]);
      return;
    }

    const result = parseMapFile(await file.text());
    const found = result.estate ? (findProblems?.(result.estate) ?? []) : result.problems;

    setProblems(found);

    if (result.estate && found.length === 0) {
      onEstate(result.estate);
    }
  };

  return (
    <Stack gap="md">
      <FileDropZone
        accept="application/json"
        multiple={false}
        onFiles={(files) => void onFiles(files)}
        action="Choose a file"
        overLabel={() => "Drop to check the map"}
        refusedLabel="A map file ends in .json."
      >
        Drop your map file here
      </FileDropZone>

      {problems.length > 0 && (
        <Notice tone="danger" title="This file can’t be used yet">
          <List size="sm" listStyleType="disc">
            {problems.slice(0, MAX_SHOWN_PROBLEMS).map((problem) => (
              <List.Item key={problem}>{problem}</List.Item>
            ))}
          </List>
          {problems.length > MAX_SHOWN_PROBLEMS && (
            <Text size="sm">and {problems.length - MAX_SHOWN_PROBLEMS} more</Text>
          )}
        </Notice>
      )}
    </Stack>
  );
};

const MAX_SHOWN_PROBLEMS = 6;

/** A file laid out over many lines is several times as long as it has to be. Past this it isn't worth reading. */
const ROOM_FOR_SPACES = 10;
