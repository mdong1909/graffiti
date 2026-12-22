import { useCurrentEnvelopeEditor } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import { getDocumentUploadSizeLimit } from "@graffiti/lib/constants/app";
import { nanoid } from "@graffiti/lib/universal/id";
import { megabytesToBytes } from "@graffiti/lib/universal/unit-convertions";
import { getEnvelopeItemPermissions } from "@graffiti/lib/utils/envelope";
import { logger } from "@graffiti/lib/utils/logger";
import { buildDropzoneRejectionDescription } from "@graffiti/ui/lib/handle-dropzone-rejection";
import { Button } from "@graffiti/ui/primitives/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@graffiti/ui/primitives/card";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { DocumentDropzone } from "@graffiti/ui/primitives/document-dropzone";
import type { DropResult } from "@hello-pangea/dnd";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { Box, Loader, Text } from "@mantine/core";
import { DotsSixVerticalIcon, FileXIcon, PencilSimpleIcon, XIcon } from "@phosphor-icons/react";
import { useMemo, useRef, useState } from "react";
import { ErrorCode as DropzoneErrorCode, useDropzone } from "react-dropzone";
import type { FileRejection } from "react-dropzone";

import { replaceEnvelopeItemPdf, uploadEnvelopeItems } from "~/client/envelope/envelope-files";
import { usePendingAction } from "~/client/envelope/use-pending-action";
import { EnvelopeItemDeleteDialog } from "~/components/dialogs/envelope-item-delete-dialog";
import { useCurrentTeam } from "~/providers/team";
import { useCspNonce } from "~/utils/nonce";

import { EnvelopeEditorRecipientForm } from "./envelope-editor-recipient-form";
import { EnvelopeItemTitleInput } from "./envelope-editor-title-input";

import classes from "./envelope-editor-upload-page.module.css";

type LocalFile = {
  id: string;
  title: string;
  envelopeItemId: string | null;
  isUploading: boolean;
  isReplacing: boolean;
  isError: boolean;
};

// Not yet an envelope item: still uploading, or the upload failed.
type PendingUpload = {
  id: string;
  title: string;
  isError: boolean;
};

export const EnvelopeEditorUploadPage = () => {
  const cspNonce = useCspNonce();

  const { envelopeItemCount: maximumEnvelopeItemCount } = useCurrentTeam().teamClaim;
  const {
    envelope,
    setLocalEnvelope,
    editorFields,
    editorContents,
    editorConfig,
    navigateToStep,
    registerPendingMutation,
    updateEnvelopeItems,
  } = useCurrentEnvelopeEditor();

  const team = useCurrentTeam();

  const { envelopeItems: uploadConfig } = editorConfig;

  const [pendingUploads, setPendingUploads] = useState<Array<PendingUpload>>([]);
  const [replacingItemIds, setReplacingItemIds] = useState<Array<string>>([]);
  const [replaceFailedItemIds, setReplaceFailedItemIds] = useState<Array<string>>([]);
  const [dropError, setDropError] = useState<string | null>(null);

  const sortedEnvelopeItems = useMemo(
    () => [...envelope.envelopeItems].sort((a, b) => a.order - b.order),
    [envelope.envelopeItems],
  );

  // Derived rather than copied so renames from the header show up and aren't saved over.
  const localFiles = useMemo<Array<LocalFile>>(
    () => [
      ...sortedEnvelopeItems.map((item) => ({
        id: item.id,
        title: item.title,
        envelopeItemId: item.id,
        isUploading: false,
        isReplacing: replacingItemIds.includes(item.id),
        isError: false,
      })),
      ...pendingUploads.map((upload) => ({
        id: upload.id,
        title: upload.title,
        envelopeItemId: null,
        isUploading: !upload.isError,
        isReplacing: false,
        isError: upload.isError,
      })),
    ],
    [sortedEnvelopeItems, pendingUploads, replacingItemIds],
  );

  const replacingItemIdRef = useRef<string | null>(null);

  const { open: openReplaceFilePicker, getInputProps: getReplaceInputProps } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    maxSize: megabytesToBytes(getDocumentUploadSizeLimit()),
    multiple: false,
    noClick: true,
    noKeyboard: true,
    noDrag: true,
    onDrop: (acceptedFiles) => {
      const file = acceptedFiles[0];
      const replacingItemId = replacingItemIdRef.current;

      if (file && replacingItemId) {
        void onReplacePdf(replacingItemId, file);
        replacingItemIdRef.current = null;
      }
    },
    onDropRejected: (fileRejections) => void onFileDropRejected(fileRejections),
    onFileDialogCancel: () => {
      replacingItemIdRef.current = null;
    },
  });

  const [createEnvelopeItems, isCreatingEnvelopeItems] = usePendingAction(
    async (files: Array<File>) => {
      const data = await uploadEnvelopeItems({
        teamId: team.id,
        envelopeId: envelope.id,
        files,
      });

      const createdEnvelopes = data.filter(
        (item) => !envelope.envelopeItems.some((envelopeItem) => envelopeItem.id === item.id),
      );

      setLocalEnvelope({
        envelopeItems: [...envelope.envelopeItems, ...createdEnvelopes],
      });
    },
  );

  const envelopeItemPermissions = useMemo(
    () => getEnvelopeItemPermissions(envelope, envelope.recipients),
    [envelope, envelope.recipients],
  );

  const applyReplacement = ({
    data,
    fields,
    contents,
  }: Awaited<ReturnType<typeof replaceEnvelopeItemPdf>>) => {
    // Update the envelope item with the new documentDataId.
    setLocalEnvelope({
      envelopeItems: envelope.envelopeItems.map((item) =>
        item.id === data.id ? { ...item, documentDataId: data.documentDataId } : item,
      ),
    });

    // When fields were created or deleted during the replacement,
    // the server returns the full updated field list.
    if (fields) {
      const resetFields = editorFields.resetForm(fields);

      setLocalEnvelope({ fields: resetFields });
    }

    if (contents) {
      setLocalEnvelope({ contents });
      editorContents.resetForm(contents);
    }
  };

  const onFileDrop = async (files: Array<File>) => {
    setDropError(null);

    const newUploads: Array<PendingUpload> = files.map((file) => ({
      id: nanoid(),
      title: file.name,
      isError: false,
    }));

    const isNewUpload = (upload: PendingUpload) => newUploads.some(({ id }) => id === upload.id);

    setPendingUploads((prev) => [...prev, ...newUploads]);

    const createPromise = createEnvelopeItems(files);

    registerPendingMutation(createPromise);

    await createPromise.catch((error: unknown) => {
      logger.error(error);

      setPendingUploads((prev) =>
        prev.map((upload) => (isNewUpload(upload) ? { ...upload, isError: true } : upload)),
      );

      throw error;
    });

    // The upload already added the created items to the envelope.
    setPendingUploads((prev) => prev.filter((upload) => !isNewUpload(upload)));
  };

  const onReplacePdf = async (envelopeItemId: string, file: File) => {
    setReplacingItemIds((prev) => [...prev, envelopeItemId]);
    setReplaceFailedItemIds((prev) => prev.filter((id) => id !== envelopeItemId));

    try {
      const replacePromise = replaceEnvelopeItemPdf({
        teamId: team.id,
        envelopeId: envelope.id,
        envelopeItemId,
        file,
      });
      registerPendingMutation(replacePromise);

      applyReplacement(await replacePromise);
    } catch (error) {
      logger.error(error);

      setReplaceFailedItemIds((prev) => [...prev, envelopeItemId]);
    } finally {
      setReplacingItemIds((prev) => prev.filter((id) => id !== envelopeItemId));
    }
  };

  /**
   * Hide the envelope item from the list on deletion.
   */
  const onFileDelete = (envelopeItemId: string) => {
    const fieldsWithoutDeletedItem = editorFields.resetForm(
      envelope.fields.filter((field) => field.envelopeItemId !== envelopeItemId),
    );
    const contentsWithoutDeletedItem = envelope.contents.filter(
      (content) => content.envelopeItemId !== envelopeItemId,
    );

    setLocalEnvelope({
      envelopeItems: envelope.envelopeItems.filter((item) => item.id !== envelopeItemId),
      fields: fieldsWithoutDeletedItem,
      contents: contentsWithoutDeletedItem,
    });

    editorContents.resetForm(contentsWithoutDeletedItem);
  };

  /**
   * Handle drag end for reordering files.
   */
  const onDragEnd = (result: DropResult) => {
    if (!result.destination) {
      return;
    }

    // Pending uploads are listed last, so a drop among them lands after the saved items.
    const destinationIndex = Math.min(result.destination.index, sortedEnvelopeItems.length - 1);

    const items = [...sortedEnvelopeItems];
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(destinationIndex, 0, reorderedItem);

    updateEnvelopeItems(
      items.map((item, index) => ({ envelopeItemId: item.id, order: index + 1 })),
    );
  };

  const dropzoneDisabledMessage = useMemo(() => {
    if (!envelopeItemPermissions.canFileBeChanged) {
      return "Cannot upload items after the document has been sent";
    }

    if (maximumEnvelopeItemCount <= localFiles.length) {
      return maximumEnvelopeItemCount === 1
        ? `You cannot upload more than ${maximumEnvelopeItemCount} item per envelope.`
        : `You cannot upload more than ${maximumEnvelopeItemCount} items per envelope.`;
    }

    return null;
  }, [localFiles.length, maximumEnvelopeItemCount]);

  const onFileDropRejected = (fileRejections: Array<FileRejection>) => {
    const maxItemsReached = fileRejections.some((fileRejection) =>
      fileRejection.errors.some((error) => error.code === DropzoneErrorCode.TooManyFiles),
    );

    if (maxItemsReached) {
      setDropError(
        maximumEnvelopeItemCount === 1
          ? `You cannot upload more than ${maximumEnvelopeItemCount} item per envelope.`
          : `You cannot upload more than ${maximumEnvelopeItemCount} items per envelope.`,
      );

      return;
    }

    setDropError(`Upload failed: ${buildDropzoneRejectionDescription(fileRejections)}`);
  };

  return (
    <div className={classes.root}>
      <input {...getReplaceInputProps()} />

      <Card backdropBlur={false} className={classes.card}>
        <CardHeader className={classes.cardHeader}>
          <CardTitle>Documents</CardTitle>
          <CardDescription>Add and configure multiple documents</CardDescription>
        </CardHeader>

        <CardContent>
          {uploadConfig?.allowUpload && (
            <DocumentDropzone
              data-testid="envelope-item-dropzone"
              onDrop={onFileDrop}
              allowMultiple
              className={classes.dropzone}
              disabled={dropzoneDisabledMessage !== null}
              disabledMessage={dropzoneDisabledMessage || undefined}
              disabledHeading="Upload disabled"
              maxFiles={maximumEnvelopeItemCount - localFiles.length}
              onDropRejected={onFileDropRejected}
            />
          )}

          {dropError && (
            <Box mb="sm">
              <ControlNote>{dropError}</ControlNote>
            </Box>
          )}

          {/* Uploaded Files List */}
          <div className={classes.files}>
            <DragDropContext nonce={cspNonce} onDragEnd={onDragEnd}>
              <Droppable droppableId="files">
                {(provided) => (
                  <div
                    data-testid="envelope-items-list"
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className={classes.fileList}
                  >
                    {localFiles.map((localFile, index) => (
                      <Draggable
                        key={localFile.id}
                        isDragDisabled={
                          isCreatingEnvelopeItems ||
                          !envelopeItemPermissions.canOrderBeChanged ||
                          localFile.envelopeItemId === null ||
                          localFile.isReplacing ||
                          !uploadConfig?.allowConfigureOrder
                        }
                        draggableId={localFile.id}
                        index={index}
                      >
                        {(provided, snapshot) => (
                          <div
                            data-testid={`envelope-item-row-${localFile.id}`}
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            style={provided.draggableProps.style}
                            data-dragging={snapshot.isDragging || undefined}
                            className={classes.file}
                          >
                            <div className={classes.fileStart}>
                              {uploadConfig?.allowConfigureOrder && (
                                <div
                                  {...provided.dragHandleProps}
                                  data-testid={`envelope-item-drag-handle-${localFile.id}`}
                                  className={classes.dragHandle}
                                >
                                  <DotsSixVerticalIcon className={classes.dragIcon} size={20} />
                                </div>
                              )}

                              <div className={classes.fileText}>
                                {localFile.envelopeItemId !== null ? (
                                  <EnvelopeItemTitleInput
                                    disabled={
                                      !envelopeItemPermissions.canTitleBeChanged ||
                                      !uploadConfig?.allowConfigureTitle ||
                                      localFile.isReplacing
                                    }
                                    value={localFile.title}
                                    dataTestId={`envelope-item-title-input-${localFile.id}`}
                                    placeholder="Document Title"
                                    onChange={(title) => {
                                      if (!localFile.envelopeItemId) {
                                        return;
                                      }

                                      updateEnvelopeItems([
                                        { envelopeItemId: localFile.envelopeItemId, title },
                                      ]);
                                    }}
                                  />
                                ) : (
                                  <Text size="sm" fw={500}>
                                    {localFile.title}
                                  </Text>
                                )}

                                <div className={classes.fileStatus}>
                                  {localFile.isUploading ? (
                                    <>Uploading</>
                                  ) : localFile.isError ? (
                                    <>Something went wrong while uploading this file</>
                                  ) : null}
                                </div>

                                {localFile.envelopeItemId !== null &&
                                  replaceFailedItemIds.includes(localFile.envelopeItemId) && (
                                    <ControlNote>
                                      Something went wrong while replacing the PDF
                                    </ControlNote>
                                  )}
                              </div>
                            </div>
                            <div className={classes.fileEnd}>
                              {localFile.isUploading && (
                                <div className={classes.statusIcon}>
                                  <Loader size={16} color="gray" />
                                </div>
                              )}

                              {localFile.isError && (
                                <div className={classes.statusIcon}>
                                  <FileXIcon className={classes.errorIcon} size={16} />
                                </div>
                              )}

                              {localFile.envelopeItemId &&
                                envelopeItemPermissions.canFileBeChanged &&
                                uploadConfig?.allowReplace && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    data-testid={`envelope-item-replace-button-${localFile.id}`}
                                    disabled={localFile.isReplacing || localFile.isUploading}
                                    onClick={() => {
                                      replacingItemIdRef.current = localFile.envelopeItemId;
                                      openReplaceFilePicker();
                                    }}
                                  >
                                    {localFile.isReplacing ? (
                                      <Loader size={16} color="gray" />
                                    ) : (
                                      <PencilSimpleIcon size={16} />
                                    )}
                                  </Button>
                                )}

                              {localFile.envelopeItemId && uploadConfig?.allowDelete && (
                                <EnvelopeItemDeleteDialog
                                  canItemBeDeleted={envelopeItemPermissions.canFileBeChanged}
                                  envelopeId={envelope.id}
                                  envelopeItemId={localFile.envelopeItemId}
                                  envelopeItemTitle={localFile.title}
                                  onDelete={onFileDelete}
                                  trigger={
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      data-testid={`envelope-item-remove-button-${localFile.id}`}
                                      disabled={localFile.isReplacing || localFile.isUploading}
                                    >
                                      <XIcon size={16} />
                                    </Button>
                                  }
                                />
                              )}
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          </div>
        </CardContent>
      </Card>

      {/* Recipients Section */}
      <EnvelopeEditorRecipientForm />

      {editorConfig.general.allowAddFieldsStep && (
        <div className={classes.footer}>
          <Button type="button" onClick={() => void navigateToStep("addFields")}>
            Add Fields
          </Button>
        </div>
      )}
    </div>
  );
};
