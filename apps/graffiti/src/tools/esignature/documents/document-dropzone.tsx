import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { ALLOWED_UPLOAD_MIME_TYPES } from "@graffiti/shared/constants/upload-mime-types.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { Paper, Text } from "@mantine/core";
import { PlusIcon, WarningIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import type { FileRejection } from "react-dropzone";
import { useDropzone } from "react-dropzone";

import classes from "./document-dropzone.module.css";

export type DocumentDropzoneProps = {
  className?: string;
  allowMultiple?: boolean;
  disabled?: boolean;
  disabledHeading?: string;
  disabledMessage?: string;
  onDrop?: (_file: Array<File>) => void | Promise<void>;
  onDropRejected?: (fileRejections: Array<FileRejection>) => void;
  type?: "document" | "template";
  [key: `data-${string}`]: string;
};

export const DocumentDropzone = ({
  className,
  allowMultiple,
  onDrop,
  onDropRejected,
  disabled,
  disabledHeading,
  disabledMessage = "You cannot upload documents at this time.",
  type = "document",
  ...props
}: DocumentDropzoneProps) => {
  const { getRootProps, getInputProps } = useDropzone({
    accept: ALLOWED_UPLOAD_MIME_TYPES,
    multiple: allowMultiple,
    disabled,
    onDrop: (acceptedFiles) => {
      if (acceptedFiles.length > 0 && onDrop) {
        void onDrop(acceptedFiles);
      }
    },
    onDropRejected,
    maxSize: megabytesToBytes(getDocumentUploadSizeLimit()),
  });

  const heading = {
    document: disabled ? disabledHeading || "Upload disabled" : "Add a document",
    template: "Upload Template Document",
  };

  return (
    <div>
      <Paper
        withBorder
        radius="lg"
        role="button"
        className={clsx(classes.dropzone, className)}
        data-disabled={disabled || undefined}
        aria-disabled={disabled}
        {...getRootProps()}
        {...props}
      >
        <div className={classes.content}>
          <div className={classes.sheets}>
            <div className={clsx(classes.sheet, classes.sideSheet, classes.leftSheet)}>
              <SheetLines />
            </div>

            <div className={clsx(classes.sheet, classes.centerSheet)}>
              {disabled ? (
                <WarningIcon size={48} weight="duotone" className={classes.mark} />
              ) : (
                <PlusIcon size={48} weight="duotone" className={classes.mark} />
              )}
            </div>

            <div className={clsx(classes.sheet, classes.sideSheet, classes.rightSheet)}>
              <SheetLines />
            </div>
          </div>

          <input {...getInputProps()} />

          <Text fw={500} mt="lg">
            {heading[type]}
          </Text>

          <Text size="sm" c="dimmed" ta="center" mt={4}>
            {disabled ? disabledMessage : "Drag & drop your document here."}
          </Text>
        </div>
      </Paper>
    </div>
  );
};

const SheetLines = () => (
  <>
    <div className={classes.line} />
    <div className={clsx(classes.line, classes.shortLine)} />
    <div className={classes.line} />
  </>
);
