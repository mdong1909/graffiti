import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { ZDocumentTitleSchema } from "@graffiti/shared/types/envelope/envelope-schema.ts";
import { formatFileSize, megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { buildDropzoneRejectionDescription } from "@graffiti/ui/lib/handle-dropzone-rejection";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DialogProps } from "@graffiti/ui/primitives/dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Notice } from "@graffiti/ui/primitives/notice";
import { useCurrentEnvelopeEditor } from "@graffiti/ui/providers/envelope-editor-provider";
import { zodResolver } from "@hookform/resolvers/zod";
import { Text } from "@mantine/core";
import { FileIcon, UploadSimpleIcon, XIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useDropzone } from "react-dropzone";
import type { FileRejection } from "react-dropzone";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useCurrentTeam } from "~/client/team/team-provider";

import { replaceEnvelopeItemPdf } from "../documents/envelope-files";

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
} & Omit<DialogProps, "children">;

export const EnvelopeItemEditDialog = ({
  envelopeItem,
  allowConfigureTitle,
  trigger,
  ...props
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
    <Dialog {...props} open={isOpen} onOpenChange={onOpenChange}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger}
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Item</DialogTitle>
          <DialogDescription>Update the title or replace the PDF file.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <fieldset disabled={form.formState.isSubmitting} className={shared.form}>
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Document Title</FormLabel>
                    <FormControl>
                      <Input
                        data-testid="envelope-item-edit-title-input"
                        placeholder="Document Title"
                        disabled={!allowConfigureTitle}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div>
                <FormLabel>Replace PDF</FormLabel>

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
                        variant="ghost"
                        size="sm"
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

              <DialogFooter>
                {form.formState.errors.root?.message && (
                  <div className={shared.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

                <DialogClose asChild>
                  <Button type="button" variant="secondary">
                    Cancel
                  </Button>
                </DialogClose>

                <Button
                  type="submit"
                  loading={form.formState.isSubmitting}
                  disabled={isDropping || !replacementFile}
                  data-testid="envelope-item-edit-update-button"
                >
                  Update
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
