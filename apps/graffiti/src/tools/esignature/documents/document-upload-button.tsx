import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { ALLOWED_UPLOAD_MIME_TYPES } from "@graffiti/shared/constants/upload-mime-types.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { ActionIcon, Tooltip } from "@mantine/core";
import { UploadSimpleIcon } from "@phosphor-icons/react";
import type { DropEvent, FileRejection } from "react-dropzone";
import { useDropzone } from "react-dropzone";

export type DocumentUploadButtonProps = {
  className?: string;
  disabled?: boolean;
  loading?: boolean;
  disabledMessage?: string;
  onDrop?: (_files: Array<File>) => void | Promise<void>;
  onDropRejected?: (fileRejections: Array<FileRejection>, event: DropEvent) => void;
  type: EnvelopeType;
  [key: `data-${string}`]: string;
};

export const DocumentUploadButton = ({
  className,
  loading,
  onDrop,
  onDropRejected,
  disabled,
  disabledMessage = "You cannot upload documents at this time.",
  type,
  ...props
}: DocumentUploadButtonProps) => {
  const { getRootProps, getInputProps } = useDropzone({
    accept: ALLOWED_UPLOAD_MIME_TYPES,
    multiple: true,
    disabled,
    // The page takes drops anywhere in the window (`EnvelopePageDropZone`), this button included.
    noDrag: true,
    preventDropOnDocument: false,
    onDrop: (acceptedFiles) => {
      if (acceptedFiles.length > 0 && onDrop) {
        void onDrop(acceptedFiles);
      }
    },
    onDropRejected,
    maxSize: megabytesToBytes(getDocumentUploadSizeLimit()),
  });

  const label = disabled ? disabledMessage : HEADINGS[type];

  return (
    <Tooltip label={label}>
      <ActionIcon
        variant="filled"
        color="accent"
        size={36}
        loading={loading}
        aria-disabled={disabled}
        aria-label={label}
        className={className}
        // The dropzone calls its root "presentation", which would hide that this is a button.
        {...getRootProps({ role: "button" })}
        {...props}
      >
        <input data-testid="document-upload-input" {...getInputProps()} />
        <UploadSimpleIcon size={18} />
      </ActionIcon>
    </Tooltip>
  );
};

const HEADINGS: Record<EnvelopeType, string> = {
  [EnvelopeType.DOCUMENT]: "Upload Document",
  [EnvelopeType.TEMPLATE]: "Upload Template",
};
