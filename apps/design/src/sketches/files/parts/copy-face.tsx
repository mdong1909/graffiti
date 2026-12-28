import { Anchor, Text } from "@mantine/core";

import type { EstateFile } from "./estate-files";
import { getPicture } from "./file-tile";
import { formatDay } from "./filed-contracts";

import classes from "./copy-face.module.css";

/** The file that's there already: its first page, its name and when it was added. */
export const CopyFace = ({ file, href }: { file: EstateFile; href: string }) => (
  <div className={classes.copy}>
    <div className={classes.picture} aria-hidden>
      {getPicture(file)}
    </div>
    <div className={classes.about}>
      <Text size="sm" fw={500} lineClamp={2}>
        <Anchor href={href} inherit c="inherit" underline="always">
          {file.name}
        </Anchor>
      </Text>
      <Text size="xs" c="dimmed">
        {`Added ${formatDay(file.addedOn)} by ${file.addedBy}`}
      </Text>
    </div>
  </div>
);
