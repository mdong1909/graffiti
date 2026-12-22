import { useCurrentEnvelopeEditor } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import { useCurrentEnvelopeRender } from "@graffiti/lib/client-only/providers/envelope-render-provider";
import {
  APP_CONTENT_IMAGE_MIME_TYPES,
  getContentImageUploadSizeLimit,
} from "@graffiti/lib/constants/envelope-content";
import { formatFileSize, megabytesToBytes } from "@graffiti/lib/universal/unit-convertions";
import { ActionIcon, Box, Group, Text } from "@mantine/core";
import {
  ArrowsClockwiseIcon,
  FileImageIcon,
  ImageSquareIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useDropzone } from "react-dropzone";

import { ContentImageUploadDialog } from "~/components/general/envelope-editor/content-image-upload-dialog";

import classes from "./editor-form.module.css";

type EditorContentImageSettingsProps = {
  formId: string;
  dataContentId?: string | null;
};

export const EditorContentImageSettings = ({
  formId,
  dataContentId,
}: EditorContentImageSettingsProps) => {
  const { editorContents } = useCurrentEnvelopeEditor();
  const { contentImages } = useCurrentEnvelopeRender();

  const image = dataContentId ? contentImages.images.get(dataContentId) : undefined;
  const details = dataContentId ? contentImages.details.get(dataContentId) : undefined;

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: Object.fromEntries(APP_CONTENT_IMAGE_MIME_TYPES.map((mimeType) => [mimeType, []])),
    multiple: false,
    maxSize: megabytesToBytes(getContentImageUploadSizeLimit()),
    // Clicks open the picker through the dialog, not the dropzone's own input.
    noClick: true,
    onDrop: (acceptedFiles) => {
      const [file] = acceptedFiles;

      if (file) {
        void ContentImageUploadDialog.call({ formId, file });
      }
    },
    onDropRejected: (fileRejections) => {
      const [rejection] = fileRejections;

      if (rejection) {
        void ContentImageUploadDialog.call({ formId, file: rejection.file });
      }
    },
  });

  if (dataContentId) {
    return (
      <div className={classes.imageCard}>
        <div className={classes.imageThumb}>
          <FileImageIcon size={16} />
        </div>

        <Box flex={1} miw={0}>
          <Text size="xs" fw={500} truncate>
            Image
          </Text>

          <Text size="xs" c="dimmed" truncate>
            {[
              details ? formatFileSize(details.fileSize) : null,
              image ? `${image.width} * ${image.height}` : null,
            ]
              .filter((part) => part !== null)
              .join(" · ")}
          </Text>
        </Box>

        <Group gap={4} wrap="nowrap">
          <ActionIcon
            variant="default"
            size={28}
            title="Replace image"
            onClick={() => void ContentImageUploadDialog.call({ formId })}
          >
            <ArrowsClockwiseIcon size={16} />
          </ActionIcon>

          <ActionIcon
            variant="default"
            size={28}
            title="Remove image"
            onClick={() => editorContents.updateContentByFormId(formId, { dataContentId: null })}
          >
            <TrashIcon size={16} />
          </ActionIcon>
        </Group>
      </div>
    );
  }

  return (
    <div
      {...getRootProps({
        role: "button",
        tabIndex: 0,
        onClick: () => void ContentImageUploadDialog.call({ formId }),
        onKeyDown: (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();

            // Otherwise the dropzone's own key handler opens a second picker.
            event.stopPropagation();

            void ContentImageUploadDialog.call({ formId });
          }
        },
      })}
      className={classes.imageDropzone}
      data-drag-active={isDragActive || undefined}
    >
      <input {...getInputProps()} />
      <ImageSquareIcon size={24} color="var(--mantine-color-dimmed)" />
      <Text size="sm">Click to upload or drag and drop</Text>

      <Text size="xs" c="dimmed">
        PNG, JPEG or WebP up to {getContentImageUploadSizeLimit()} MB
      </Text>
    </div>
  );
};
