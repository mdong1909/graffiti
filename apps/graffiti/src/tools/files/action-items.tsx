import { FilePile, FilePiles } from "@graffiti/ui/files/FilePiles";
import { FileTiles } from "@graffiti/ui/files/FileTile";
import { Stack } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import type { FileNeed, NeedGroup } from "./file-needs";
import { getFilePicture } from "./file-picture";
import type { FileRow } from "./views";

type ActionItemsProps = {
  /** At least one. */
  groups: ReadonlyArray<NeedGroup>;
  renderTile: (file: FileRow, need: FileNeed) => ReactNode;
  onOpenFile: (id: string) => void;
};

/** The files that need something from the viewer, a pile for each thing. A pile of one opens its file. */
export const ActionItems = ({ groups, renderTile, onOpenFile }: ActionItemsProps) => {
  const [openNeed, setOpenNeed] = useState<FileNeed | null>(null);
  const opened = groups.find(({ need, files }) => need === openNeed && files.length > 1);

  return (
    <Stack component="section" aria-label="Waiting for you" gap="md">
      <FilePiles>
        {groups.map(({ need, files }) => {
          const isPile = files.length > 1;

          return (
            <FilePile
              key={need}
              title={NEED_TITLES[need]}
              about={isPile ? `${files.length} files` : files[0].name}
              pictures={files.slice(0, 3).map(getFilePicture)}
              isOpen={isPile ? opened?.need === need : undefined}
              onClick={() => {
                if (!isPile) {
                  onOpenFile(files[0].id);

                  return;
                }

                setOpenNeed(openNeed === need ? null : need);
              }}
            />
          );
        })}
      </FilePiles>
      {opened && (
        <FileTiles size="bare">
          {opened.files.map((file) => renderTile(file, opened.need))}
        </FileTiles>
      )}
    </Stack>
  );
};

const NEED_TITLES: Record<FileNeed, string> = {
  sign: "To sign",
  refused: "Refused",
  replace: "Signer left",
  ending: "Ending soon",
  draft: "Drafts",
  category: "To check",
};
