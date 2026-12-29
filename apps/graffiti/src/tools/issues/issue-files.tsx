import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { Group } from "@mantine/core";
import { FilePdfIcon, ImageIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { toHref } from "../../client/url/href";
import { formatFilePath, formatPreviewPath } from "../files/paths";
import type { IssueFileRow } from "./views";

import classes from "./issues.module.css";

type IssueFilesProps = {
  files: ReadonlyArray<IssueFileRow>;
  /** Photos by name too, where they're shown as pictures further down. */
  isSmall?: boolean;
  /** Takes one off the issue. */
  onRemove?: ((file: IssueFileRow) => void) | undefined;
};

/** Photos as pictures, and PDFs by name. Each opens in Files. */
export const IssueFiles = ({ files, isSmall = false, onRemove }: IssueFilesProps) => (
  <Group gap={8} align="flex-end">
    {files.map((file) =>
      file.isPhoto && file.previewId && !isSmall ? (
        <Link key={file.id} href={toHref(formatFilePath(file.id))} className={classes.photo}>
          <img src={formatPreviewPath(file.previewId)} alt={file.name} loading="lazy" />
        </Link>
      ) : (
        <AttachmentChip
          key={file.id}
          icon={file.isPhoto ? ImageIcon : FilePdfIcon}
          name={file.name}
          href={toHref(formatFilePath(file.id))}
          onRemove={onRemove && (() => onRemove(file))}
        />
      ),
    )}
  </Group>
);
