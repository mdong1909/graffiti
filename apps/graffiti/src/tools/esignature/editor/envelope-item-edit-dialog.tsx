import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { ZDocumentTitleSchema } from "@graffiti/shared/types/envelope/envelope-schema.ts";
import { formatFileSize, megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Input, Stack, Text, TextInput } from "@mantine/core";
import { FileIcon, PencilSimpleIcon, UploadSimpleIcon, XIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useDropzone } from "react-dropzone";
import type { FileRejection } from "react-dropzone";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { useCurrentTeam } from "~/client/team/team-provider";
import { DialogTrigger } from "~/client/ui/dialog-trigger";
import { buildDropzoneRejectionDescription } from "~/tools/esignature/documents/handle-dropzone-rejection";

import { replaceEnvelopeItemPdf } from "../documents/envelope-files";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";

import shared from "../../../client/ui/dialogs.module.css";
import classes from "./envelope-item-edit-dialog.module.css";

const ZEditEnvelopeItemFormSchema = z.object({
  title: ZDocumentTitleSchema,
});

type TEditEnvelopeItemFormSchema = z.infer<typeof ZEditEnvelopeItemFormSchema>;

/**
 * Note: This should only be visible if the envelope item is editable.
 */
export type EnvelopeItemEditDialogProps = {
  envelopeItem: { id: string; title: string };
  allowConfigureTitle: boolean;
  trigger: React.ReactNode;
};

export const EnvelopeItemEditDialog = ({
  envelopeItem,
  allowConfigureTitle,
  trigger,
}: EnvelopeItemEditDialogProps) => {
  const team = useCurrentTeam();

  const {
    envelope,
    editorFields,
    editorContents,
    setLocalEnvelope,
    flushAutosave,
    registerPendingMutation,
  } = useCurrentEnvelopeEditor();

  const [isOpen, setIsOpen] = useState(false);
  const [replacementFile, setReplacementFile] = useState<{ file: File; pageCount: number } | null>(
    null,
  );
  const [isDropping, setIsDropping] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const form = useForm<TEditEnvelopeItemFormSchema>({
    resolver: zodResolver(ZEditEnvelopeItemFormSchema),
    defaultValues: {
      title: envelopeItem.title,
    },
  });

  const applyReplacement = ({
    data,
    fields,
    contents,
  }: Awaited<ReturnType<typeof replaceEnvelopeItemPdf>>) => {
    setLocalEnvelope({
      envelopeItems: envelope.envelopeItems.map((item) =>
        item.id === data.id
          ? { ...item, documentDataId: data.documentDataId, title: data.title }
          : item,
      ),
    });

    if (fields) {
      const resetFields = editorFields.resetForm(fields);

      setLocalEnvelope({ fields: resetFields });
    }

    // The server deletes contents on pages the new PDF no longer has. The
    // local list must follow, otherwise the next content autosave would send
    // the deleted IDs and the server would recreate them on a missing page.
    if (contents) {
      setLocalEnvelope({ contents });
      editorContents.resetForm(contents);
    }
  };

  const fieldsOnExcessPages =
    replacementFile !== null
      ? envelope.fields.filter(
          (field) =>
            field.envelopeItemId === envelopeItem.id && field.page > replacementFile.pageCount,
        )
      : [];

  const onFileDropRejected = (fileRejections: Array<FileRejection>) => {
    setFileError(buildDropzoneRejectionDescription(fileRejections));
  };

  const onFileDrop = async (files: Array<File>) => {
    const file = files[0];

    if (!file || isDropping) {
      return;
    }

    setIsDropping(true);
    setFileError(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const fileData = new Uint8Array(arrayBuffer.slice(0));
      const { PDF } = await import("@libpdf/core");
      const pdfDoc = await PDF.load(fileData);

      setReplacementFile({
        file,
        pageCount: pdfDoc.getPageCount(),
      });
    } catch (error) {
      logger.error(error);

      setFileError("The file is not a valid PDF or is password protected.");
    }

    setIsDropping(false);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    maxSize: megabytesToBytes(getDocumentUploadSizeLimit()),
    disabled: form.formState.isSubmitting,
    onDrop: (files) => void onFileDrop(files),
    onDropRejected: onFileDropRejected,
  });

  const onSubmit = async (data: TEditEnvelopeItemFormSchema) => {
    if (isDropping || !replacementFile) {
      return;
    }

    try {
      const { file } = replacementFile;

      // A debounced field/content autosave may still be pending. Send it first so it
      // cannot land after the replacement and recreate items the server has pruned.
      await flushAutosave();

      const replacePromise = replaceEnvelopeItemPdf({
        teamId: team.id,
        envelopeId: envelope.id,
        envelopeItemId: envelopeItem.id,
        file,
        title: data.title,
      });
      registerPendingMutation(replacePromise);

      applyReplacement(await replacePromise);

      setIsOpen(false);
    } catch {
      form.setError("root", {
        message: "Something went wrong while updating the envelope item.",
      });
    }
  };

  const onOpenChange = (value: boolean) => {
    if (form.formState.isSubmitting) {
      return;
    }

    if (value) {
      form.reset({ title: envelopeItem.title });
      setReplacementFile(null);
      setIsDropping(false);
      setFileError(null);
    }

    setIsOpen(value);
  };

  return (
    <>
      <DialogTrigger onOpen={() => onOpenChange(true)}>{trigger}</DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => onOpenChange(false)}
        icon={PencilSimpleIcon}
        title="Edit Item"
        description="Update the title or replace the PDF file."
        onSubmit={form.handleSubmit(onSubmit)}
        error={form.formState.errors.root?.message}
        footer={
          <>
            <Button onClick={() => onOpenChange(false)} type="button" variant="default">
              Cancel
            </Button>

            <Button
              type="submit"
              loading={form.formState.isSubmitting}
              disabled={isDropping || !replacementFile}
              data-testid="envelope-item-edit-update-button"
            >
              Update
            </Button>
          </>
        }
      >
        <FormSection>
          <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
            <Stack gap="md">
              <Controller
                control={form.control}
                name="title"
                render={({ field, fieldState }) => (
                  <TextInput
                    label="Document Title"
                    error={fieldState.error?.message}
                    data-testid="envelope-item-edit-title-input"
                    placeholder="Document Title"
                    disabled={!allowConfigureTitle}
                    {...field}
                  />
                )}
              />
              <div>
                <Input.Label labelElement="div">Replace PDF</Input.Label>

                {replacementFile ? (
                  <div className={classes.selection}>
                    <div
                      data-testid="envelope-item-edit-selected-file"
                      className={classes.selectedFile}
                    >
                      <div className={classes.fileName}>
                        <FileIcon size={16} className={classes.fileIcon} />
                        <div className={shared.grow}>
                          <Text size="sm" fw={500} truncate>
                            {replacementFile.file.name}
                          </Text>
                          <Text c="dimmed" size="xs">
                            {formatFileSize(replacementFile.file.size)}
                            {isDropping ? " · …" : " · "}
                            {!isDropping &&
                              replacementFile.pageCount !== null &&
                              (replacementFile.pageCount === 1
                                ? "1 page"
                                : `${replacementFile.pageCount} pages`)}
                          </Text>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="subtle"
                        color="gray"
                        size="xs"
                        data-testid="envelope-item-edit-clear-file"
                        onClick={() => {
                          setReplacementFile(null);
                        }}
                      >
                        <XIcon size={16} />
                      </Button>
                    </div>

                    {fieldsOnExcessPages.length > 0 && (
                      <Notice tone="warning" data-testid="envelope-item-edit-field-warning">
                        {fieldsOnExcessPages.length === 1
                          ? "1 field will be deleted because the new PDF has fewer pages than the current one."
                          : `${fieldsOnExcessPages.length} fields will be deleted because the new PDF has fewer pages than the current one.`}
                      </Notice>
                    )}
                  </div>
                ) : (
                  <div
                    data-testid="envelope-item-edit-dropzone"
                    {...getRootProps()}
                    className={classes.dropzone}
                    data-drag-active={isDragActive}
                  >
                    <input {...getInputProps()} />
                    <div className={classes.dropzonePrompt}>
                      <UploadSimpleIcon size={16} />
                      <span>Drop PDF here or click to select</span>
                    </div>
                  </div>
                )}

                {fileError && (
                  <div className={classes.fileError}>
                    <ControlNote>{fileError}</ControlNote>
                  </div>
                )}
              </div>
            </Stack>
          </Fieldset>
        </FormSection>
      </Dialog>
    </>
  );
};
