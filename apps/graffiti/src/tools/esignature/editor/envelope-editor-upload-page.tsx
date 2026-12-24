import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { Button, Paper, Stack, Text, Title } from "@mantine/core";
import { UploadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useDropzone } from "react-dropzone";

import { useCurrentTeam } from "~/client/team/team-provider";
import { buildDropzoneRejectionDescription } from "~/tools/esignature/documents/handle-dropzone-rejection";

import { replaceEnvelopeItemPdf } from "../documents/envelope-files";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { EnvelopeEditorRecipientForm } from "./envelope-editor-recipient-form";
import { EnvelopeItemTitleInput } from "./envelope-editor-title-input";

import classes from "./envelope-editor-upload-page.module.css";

export const EnvelopeEditorUploadPage = () => {
  const {
    envelope,
    setLocalEnvelope,
    editorFields,
    editorConfig,
    navigateToStep,
    registerPendingMutation,
    renamePdf,
  } = useCurrentEnvelopeEditor();

  const team = useCurrentTeam();

  const { envelopeItems: pdfConfig } = editorConfig;
  const [pdf] = envelope.envelopeItems;

  const [isReplacing, setIsReplacing] = useState(false);
  const [replaceError, setReplaceError] = useState<string | null>(null);

  const onReplacePdf = async (file: File) => {
    setIsReplacing(true);
    setReplaceError(null);

    try {
      const replacePromise = replaceEnvelopeItemPdf({
        teamId: team.id,
        envelopeId: envelope.id,
        envelopeItemId: pdf.id,
        file,
      });

      registerPendingMutation(replacePromise);

      const { data, fields } = await replacePromise;

      setLocalEnvelope({
        envelopeItems: envelope.envelopeItems.map((item) => ({
          ...item,
          documentDataId: data.documentDataId,
        })),
      });

      // Given only when the new PDF has fewer pages, which takes the fields on the missing ones away.
      if (fields) {
        editorFields.resetForm(fields);
        setLocalEnvelope({ fields });
      }
    } catch (error) {
      logger.error(error);

      setReplaceError("Something went wrong while replacing the PDF");
    } finally {
      setIsReplacing(false);
    }
  };

  const { open: openFilePicker, getInputProps } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    maxSize: megabytesToBytes(getDocumentUploadSizeLimit()),
    multiple: false,
    noClick: true,
    noKeyboard: true,
    noDrag: true,
    onDropAccepted: ([file]) => void onReplacePdf(file),
    onDropRejected: (fileRejections) =>
      setReplaceError(`Upload failed: ${buildDropzoneRejectionDescription(fileRejections)}`),
  });

  return (
    <div className={classes.root}>
      <input data-testid="envelope-item-replace-input" {...getInputProps()} />

      <Paper withBorder radius="lg" className={classes.card}>
        <Stack gap={6} mb="sm">
          <Title order={3} size="h4">
            Document
          </Title>
          <Text size="sm" c="dimmed">
            The PDF everyone signs
          </Text>
        </Stack>

        <div data-testid={`envelope-item-row-${pdf.id}`} className={classes.file}>
          <div className={classes.fileText}>
            <EnvelopeItemTitleInput
              disabled={!pdfConfig?.allowConfigureTitle || isReplacing}
              value={pdf.title}
              dataTestId={`envelope-item-title-input-${pdf.id}`}
              placeholder="Document Title"
              onChange={renamePdf}
            />

            <ControlNote>{replaceError}</ControlNote>
          </div>

          {pdfConfig?.allowReplace && (
            <Button
              variant="default"
              size="xs"
              className={classes.replace}
              data-testid={`envelope-item-replace-button-${pdf.id}`}
              loading={isReplacing}
              leftSection={<UploadSimpleIcon size={16} />}
              onClick={openFilePicker}
            >
              Replace PDF
            </Button>
          )}
        </div>
      </Paper>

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
