import { EnvelopeType } from "@graffiti/db/enums";
import { getDocumentUploadSizeLimit } from "@graffiti/lib/constants/app";
import { ALLOWED_UPLOAD_MIME_TYPES } from "@graffiti/lib/constants/upload-mime-types";
import { megabytesToBytes } from "@graffiti/lib/universal/unit-convertions";
import { Group } from "@mantine/core";
import { UploadSimpleIcon } from "@phosphor-icons/react";
import type { DropEvent, FileRejection } from "react-dropzone";
import { useDropzone } from "react-dropzone";

import { Button } from "./button";

export type DocumentUploadButtonProps = {
  className?: string;
  disabled?: boolean;
  loading?: boolean;
  disabledMessage?: string;
  onDrop?: (_files: Array<File>) => void | Promise<void>;
  onDropRejected?: (fileRejections: Array<FileRejection>, event: DropEvent) => void;
  type: EnvelopeType;
  maxFiles?: number;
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
  maxFiles,
  ...props
}: DocumentUploadButtonProps) => {
  const { getRootProps, getInputProps } = useDropzone({
    accept: ALLOWED_UPLOAD_MIME_TYPES,
    multiple: true,
    disabled,
    maxFiles,
    onDrop: (acceptedFiles) => {
      if (acceptedFiles.length > 0 && onDrop) {
        void onDrop(acceptedFiles);
      }
    },
    onDropRejected,
    maxSize: megabytesToBytes(getDocumentUploadSizeLimit()),
  });

  const heading = {
    [EnvelopeType.DOCUMENT]: "Upload Document",
    [EnvelopeType.TEMPLATE]: "Upload Template",
  };

  return (
    <Button loading={loading} aria-disabled={disabled} {...getRootProps()} {...props}>
      <Group gap="xs" wrap="nowrap">
        <input data-testid="document-upload-input" {...getInputProps()} />
        {!loading && <UploadSimpleIcon size={16} />}
        {disabled ? disabledMessage : heading[type]}
      </Group>
    </Button>
  );
};
