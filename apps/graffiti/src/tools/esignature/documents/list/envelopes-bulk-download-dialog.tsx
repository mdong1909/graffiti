import { createZipWriter, sanitizeZipPathSegment } from "@graffiti/client/create-zip-writer.ts";
import type { ZipFileEntry } from "@graffiti/client/create-zip-writer.ts";
import { downloadFile } from "@graffiti/client/download-file.ts";
import { fetchPDF } from "@graffiti/client/download-pdf.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import type { ControlNoteTone } from "@graffiti/ui/ControlNote";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Fieldset, SegmentedControl, Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { loadEnvelopeItems } from "../envelope-items";

import shared from "../../../../client/ui/dialogs.module.css";
import classes from "./envelopes-bulk-download-dialog.module.css";

/**
 * The maximum number of documents that can be downloaded in a single bulk
 * download. Each document requires fetching its full PDFs into the browser,
 * so this bounds both request volume and blob storage usage. Matches the
 * spirit of the server-side 100 cap on bulk move/delete/cancel.
 */
const MAX_BULK_DOWNLOAD_ENVELOPES = 50;

const BULK_DOWNLOAD_VERSIONS = ["signed", "original", "pending"] as const;

type BulkDownloadVersion = (typeof BULK_DOWNLOAD_VERSIONS)[number];

export type EnvelopeBulkDownloadItem = {
  id: string;
  title: string;
  status: DocumentStatus;
};

const getDefaultVersion = (envelope: EnvelopeBulkDownloadItem): BulkDownloadVersion =>
  envelope.status === DocumentStatus.COMPLETED ? "signed" : "original";

export type EnvelopesBulkDownloadDialogProps = {
  envelopes: Array<EnvelopeBulkDownloadItem>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (successfulEnvelopeIds: Array<string>) => void;
};

/**
 * The version options selectable for an envelope, mirroring the gating used
 * by the single envelope download dialog:
 *   - COMPLETED: signed or original.
 *   - PENDING: partial or original.
 *   - Anything else: original only, so no choice is shown.
 */
const getVersionOptions = (
  envelope: EnvelopeBulkDownloadItem,
): Array<{ value: BulkDownloadVersion; label: string }> | null => {
  if (envelope.status === DocumentStatus.COMPLETED) {
    return [
      { value: "signed", label: "Signed" },
      { value: "original", label: "Original" },
    ];
  }

  if (envelope.status === DocumentStatus.PENDING) {
    return [
      { value: "pending", label: "Partial" },
      { value: "original", label: "Original" },
    ];
  }

  return null;
};

const getStatusLabel = (status: DocumentStatus) =>
  match(status)
    .with(DocumentStatus.COMPLETED, () => "Completed")
    .with(DocumentStatus.PENDING, () => "Pending")
    .with(DocumentStatus.DRAFT, () => "Draft")
    .with(DocumentStatus.REJECTED, () => "Rejected")
    .with(DocumentStatus.CANCELLED, () => "Cancelled")
    .exhaustive();

export const EnvelopesBulkDownloadDialog = ({
  envelopes,
  open,
  onOpenChange,
  onSuccess,
}: EnvelopesBulkDownloadDialogProps) => {
  const [versionMap, setVersionMap] = useState<Record<string, BulkDownloadVersion>>({});
  const [progress, setProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [note, setNote] = useState<{ tone: ControlNoteTone; message: string } | null>(null);

  const abortRef = useRef(false);

  const fate = useFateClient();
  const isOverDownloadLimit = envelopes.length > MAX_BULK_DOWNLOAD_ENVELOPES;

  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);

    if (open) {
      setVersionMap({});
      setProgress(0);
      setNote(null);
    }
  }

  const getDownloadVersion = (envelope: EnvelopeBulkDownloadItem): BulkDownloadVersion =>
    versionMap[envelope.id] ?? getDefaultVersion(envelope);

  const onDownload = async () => {
    if (envelopes.length === 0 || isOverDownloadLimit || isDownloading) {
      return;
    }

    abortRef.current = false;
    setIsDownloading(true);
    setProgress(0);
    setNote(null);

    const zipWriter = createZipWriter();

    const successfulEnvelopeIds: Array<string> = [];
    let failedDownloads = 0;

    try {
      for (const envelope of envelopes) {
        if (abortRef.current) {
          break;
        }

        try {
          const downloadVersion = getDownloadVersion(envelope);

          const envelopeItems = await loadEnvelopeItems(fate, envelope.id);

          // Each envelope's items are grouped in their own folder. The id
          // prefix guarantees uniqueness, the truncated title keeps it
          // readable without risking overly long extraction paths.
          const folderName = sanitizeZipPathSegment(
            `${envelope.id}_${envelope.title}`.slice(0, 96),
          );

          // Buffer this envelope's files before writing so a failed envelope
          // is either fully in the zip or not at all. Files from previous
          // envelopes have already been written to the zip stream and freed.
          const envelopeFiles: Array<ZipFileEntry> = [];

          for (const envelopeItem of envelopeItems) {
            const { filename, blob } = await fetchPDF({
              envelopeItem,
              token: undefined,
              fileName: envelopeItem.title,
              version: downloadVersion,
            });

            envelopeFiles.push({
              filename: `${folderName}/${sanitizeZipPathSegment(filename)}`,
              data: blob,
            });
          }

          for (const file of envelopeFiles) {
            await zipWriter.addFile(file);
          }

          successfulEnvelopeIds.push(envelope.id);
        } catch (error) {
          logger.error(error);
          failedDownloads++;
        }

        setProgress((p) => p + 1);
      }

      // The user intentionally stopped the download, discard anything fetched
      // so far without reporting an error.
      if (abortRef.current) {
        zipWriter.abort();
        return;
      }

      if (successfulEnvelopeIds.length === 0) {
        zipWriter.abort();

        setNote({
          tone: "error",
          message: "An error occurred while downloading the documents.",
        });
        return;
      }

      try {
        downloadFile({
          filename: `graffiti-documents-${new Date().toISOString().slice(0, 10)}.zip`,
          data: zipWriter.finalize(),
        });
      } catch (error) {
        logger.error(error);

        zipWriter.abort();

        setNote({
          tone: "error",
          message: "An error occurred while downloading the documents.",
        });

        return;
      }

      if (failedDownloads > 0) {
        setNote({
          tone: "warning",
          message: `${successfulEnvelopeIds.length === 1 ? `${successfulEnvelopeIds.length} document downloaded.` : `${successfulEnvelopeIds.length} documents downloaded.`} ${failedDownloads === 1 ? `${failedDownloads} document could not be downloaded.` : `${failedDownloads} documents could not be downloaded.`}`,
        });
        onSuccess?.(successfulEnvelopeIds);
        return;
      }

      onSuccess?.(successfulEnvelopeIds);
      onOpenChange(false);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Dialog
      opened={open}
      onClose={() => !isDownloading && onOpenChange(false)}
      icon={DownloadSimpleIcon}
      title="Download Documents"
      description={
        envelopes.length === 1
          ? "Select the version to download for the selected document."
          : `Select the version to download for each of the ${envelopes.length} selected documents.`
      }
      error={note?.tone === "error" && note.message}
      note={note && <ControlNote tone={note.tone}>{note.message}</ControlNote>}
      footer={
        <>
          <Button
            type="button"
            variant="default"
            onClick={() => {
              if (isDownloading) {
                abortRef.current = true;
              } else {
                onOpenChange(false);
              }
            }}
          >
            {isDownloading ? <>Stop</> : <>Cancel</>}
          </Button>

          <Button
            type="button"
            onClick={() => void onDownload()}
            loading={isDownloading}
            disabled={envelopes.length === 0 || isOverDownloadLimit}
          >
            Download
          </Button>
        </>
      }
    >
      <FormSection>
        <Fieldset variant="unstyled" disabled={isDownloading}>
          <Stack gap="md">
            {isOverDownloadLimit && (
              <Notice tone="warning">
                <p>
                  You can download up to {MAX_BULK_DOWNLOAD_ENVELOPES} documents at a time. Deselect
                  some documents to continue.
                </p>
              </Notice>
            )}

            <div className={classes.list}>
              {envelopes.map((envelope) => {
                const versionOptions = getVersionOptions(envelope);

                return (
                  <div key={envelope.id} className={classes.row}>
                    <div className={shared.grow}>
                      <Text size="sm" fw={500} truncate title={envelope.title}>
                        {envelope.title}
                      </Text>
                      <Text c="dimmed" size="xs">
                        {getStatusLabel(envelope.status)}
                      </Text>
                    </div>

                    {versionOptions && (
                      <SegmentedControl
                        size="xs"
                        className={shared.noShrink}
                        data={versionOptions}
                        value={getDownloadVersion(envelope)}
                        onChange={(value) =>
                          setVersionMap((prev) => ({
                            ...prev,
                            [envelope.id]: parseOneOf(BULK_DOWNLOAD_VERSIONS, value),
                          }))
                        }
                        aria-label={`Download version for ${envelope.title}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {isDownloading && (
              <Text c="dimmed" size="sm">
                Downloading {progress} / {envelopes.length}...
              </Text>
            )}
          </Stack>
        </Fieldset>
      </FormSection>
    </Dialog>
  );
};
