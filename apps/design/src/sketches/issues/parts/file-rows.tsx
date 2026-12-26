import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { Group } from "@mantine/core";
import { FilePdfIcon, ImageIcon } from "@phosphor-icons/react";

import classes from "./issues.module.css";

export const getFileIcon = (name: string) => (isPhoto(name) ? ImageIcon : FilePdfIcon);

type FileChipsProps = {
  names: ReadonlyArray<string>;
  /** Photos by name too, where they're shown as pictures further down. */
  isSmall?: boolean;
  onRemove?: (name: string) => void;
};

/** Photos as pictures, and PDFs by name. */
export const FileChips = ({ names, isSmall = false, onRemove }: FileChipsProps) => (
  <Group gap={8} align="flex-end">
    {names.map((name) =>
      isPhoto(name) && !isSmall ? (
        // Stands in for the photo, since the made-up estate has none.
        <span key={name} role="img" aria-label={name} className={classes.photo}>
          <ImageIcon size={28} weight="duotone" />
        </span>
      ) : (
        <AttachmentChip
          key={name}
          icon={getFileIcon(name)}
          name={name}
          onRemove={onRemove && (() => onRemove(name))}
        />
      ),
    )}
  </Group>
);

const isPhoto = (name: string) => !/\.pdf$/i.test(name);
