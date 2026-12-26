import { UPLOAD_ACCEPT } from "@graffiti/shared/files/file-types.ts";
import { FileButton } from "@mantine/core";
import { UploadSimpleIcon } from "@phosphor-icons/react";

import { PageActionButton } from "../PageActionButton.tsx";
import { UPLOAD_FILES } from "./shortcuts.ts";

type UploadFilesButtonProps = {
  onUpload: (files: ReadonlyArray<File>) => void;
};

/** Picks PDFs and photos to upload, also with its key. */
export const UploadFilesButton = ({ onUpload }: UploadFilesButtonProps) => (
  <FileButton multiple accept={UPLOAD_ACCEPT} onChange={onUpload}>
    {({ onClick }) => (
      <PageActionButton
        shortcut={UPLOAD_FILES}
        icon={UploadSimpleIcon}
        label="Upload"
        size="compact-sm"
        onClick={onClick}
      />
    )}
  </FileButton>
);
