import { Text } from "@mantine/core";
import type { ReactNode } from "react";

import type { EstateFile } from "./estate-files";
import { getPicture } from "./file-tile";
import { formatDay } from "./filed-contracts";

import classes from "./copy-face.module.css";

/** The file that's there already: its first page, its name and when it was added. */
export const CopyFace = ({ file, children }: { file: EstateFile; children?: ReactNode }) => (
  <div className={classes.copy}>
    <div className={classes.picture} aria-hidden>
      {getPicture(file)}
    </div>
    <div className={classes.about}>
      <Text size="sm" fw={500} lineClamp={2}>
        {file.name}
      </Text>
      <Text size="xs" c="dimmed">
        {`Added ${formatDay(file.addedOn)} by ${file.addedBy}`}
      </Text>
      {children}
    </div>
  </div>
);
