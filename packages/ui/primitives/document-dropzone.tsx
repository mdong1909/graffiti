import { getDocumentUploadSizeLimit } from "@graffiti/lib/constants/app";
import { ALLOWED_UPLOAD_MIME_TYPES } from "@graffiti/lib/constants/upload-mime-types";
import { megabytesToBytes } from "@graffiti/lib/universal/unit-convertions";
import { Text } from "@mantine/core";
import { PlusIcon, WarningIcon } from "@phosphor-icons/react";
import { motion } from "framer-motion";
import type { FileRejection } from "react-dropzone";
import { useDropzone } from "react-dropzone";

import {
  DocumentDropzoneCardCenterVariants,
  DocumentDropzoneCardLeftVariants,
  DocumentDropzoneCardRightVariants,
  DocumentDropzoneContainerVariants,
  DocumentDropzoneDisabledCardCenterVariants,
  DocumentDropzoneDisabledCardLeftVariants,
  DocumentDropzoneDisabledCardRightVariants,
} from "../lib/document-dropzone-constants";
import { cn } from "../lib/utils";
import { Card, CardContent } from "./card";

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
  maxFiles?: number;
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
  maxFiles,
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
    maxFiles,
    maxSize: megabytesToBytes(getDocumentUploadSizeLimit()),
  });

  const heading = {
    document: disabled ? disabledHeading || "Upload disabled" : "Add a document",
    template: "Upload Template Document",
  };

  return (
    <motion.div
      variants={DocumentDropzoneContainerVariants}
      initial="initial"
      animate="animate"
      whileHover="hover"
    >
      <Card
        role="button"
        className={cn(classes.dropzone, className)}
        data-disabled={disabled || undefined}
        gradient={!disabled}
        degrees={120}
        aria-disabled={disabled}
        {...getRootProps()}
        {...props}
      >
        <CardContent className={classes.content}>
          <div className={classes.sheets}>
            <motion.div
              className={cn(classes.sheet, classes.sideSheet, classes.leftSheet)}
              variants={
                disabled
                  ? DocumentDropzoneDisabledCardLeftVariants
                  : DocumentDropzoneCardLeftVariants
              }
            >
              <SheetLines />
            </motion.div>

            <motion.div
              className={cn(classes.sheet, classes.centerSheet)}
              variants={
                disabled
                  ? DocumentDropzoneDisabledCardCenterVariants
                  : DocumentDropzoneCardCenterVariants
              }
            >
              {disabled ? (
                <WarningIcon size={48} weight="duotone" className={classes.mark} />
              ) : (
                <PlusIcon size={48} weight="duotone" className={classes.mark} />
              )}
            </motion.div>

            <motion.div
              className={cn(classes.sheet, classes.sideSheet, classes.rightSheet)}
              variants={
                disabled
                  ? DocumentDropzoneDisabledCardRightVariants
                  : DocumentDropzoneCardRightVariants
              }
            >
              <SheetLines />
            </motion.div>
          </div>

          <input {...getInputProps()} />

          <Text fw={500} mt="lg">
            {heading[type]}
          </Text>

          <Text size="sm" c="dimmed" ta="center" mt={4}>
            {disabled ? disabledMessage : "Drag & drop your document here."}
          </Text>
        </CardContent>
      </Card>
    </motion.div>
  );
};

const SheetLines = () => (
  <>
    <div className={classes.line} />
    <div className={cn(classes.line, classes.shortLine)} />
    <div className={classes.line} />
  </>
);
