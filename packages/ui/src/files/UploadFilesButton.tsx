import { UPLOAD_ACCEPT } from "@graffiti/shared/files/file-types.ts";
import { ActionIcon, Button, FileButton } from "@mantine/core";
import { UploadSimpleIcon } from "@phosphor-icons/react";

import { useShortcut, useShortcutProps } from "../shortcuts/react.tsx";
import { ShortcutTooltip } from "../ShortcutTooltip.tsx";
import { UPLOAD_FILES } from "./shortcuts.ts";

type UploadFilesButtonProps = {
  onUpload: (files: ReadonlyArray<File>) => void;
};

/** Picks PDFs and photos to upload, also with its key. On a phone it is an icon. */
export const UploadFilesButton = ({ onUpload }: UploadFilesButtonProps) => (
  <FileButton multiple accept={UPLOAD_ACCEPT} onChange={onUpload}>
    {({ onClick }) => <UploadControls onClick={onClick} />}
  </FileButton>
);

const UploadControls = ({ onClick }: { onClick: () => void }) => {
  useShortcut(UPLOAD_FILES, onClick);

  const shortcutProps = useShortcutProps(UPLOAD_FILES);

  return (
    <>
      <ShortcutTooltip shortcut={UPLOAD_FILES} openDelay={250}>
        <Button
          {...shortcutProps}
          visibleFrom="xs"
          size="compact-sm"
          leftSection={<UploadSimpleIcon size={14} />}
          onClick={onClick}
        >
          Upload
        </Button>
      </ShortcutTooltip>
      <ActionIcon
        {...shortcutProps}
        hiddenFrom="xs"
        size="lg"
        variant="filled"
        color="var(--mantine-primary-color-filled)"
        aria-label="Upload"
        onClick={onClick}
      >
        <UploadSimpleIcon size={18} />
      </ActionIcon>
    </>
  );
};
