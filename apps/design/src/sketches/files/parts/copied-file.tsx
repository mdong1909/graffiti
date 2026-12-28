import { FileSummary } from "@graffiti/ui/files/FileSummary";
import { Anchor } from "@mantine/core";

import type { EstateFile } from "./estate-files";
import { getPicture } from "./file-tile";
import { formatDay } from "./filed-contracts";

/** The file that a picked one is a copy of. */
export const CopiedFile = ({ file, onOpen }: { file: EstateFile; onOpen: () => void }) => (
  <FileSummary
    picture={getPicture(file)}
    name={
      <Anchor
        component="button"
        type="button"
        ta="left"
        inherit
        c="inherit"
        underline="always"
        onClick={onOpen}
      >
        {file.name}
      </Anchor>
    }
    about={`Added ${formatDay(file.addedOn)} by ${file.addedBy}`}
  />
);
