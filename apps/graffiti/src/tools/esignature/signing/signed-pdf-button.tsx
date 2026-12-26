import { downloadPDF } from "@graffiti/client/download-pdf.ts";
import type { EnvelopeItem } from "@graffiti/shared/records/rows.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

type SignedPdfButtonProps = {
  envelopeItem: Pick<EnvelopeItem, "id" | "envelopeId" | "title">;
  /** The recipient's token, which the download is allowed by. */
  token: string;
  /** False while the signed PDF is still being made. */
  isReady: boolean;
};

/** Saves the signed PDF in one press. */
export const SignedPdfButton = ({ envelopeItem, token, isReady }: SignedPdfButtonProps) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const download = async () => {
    setIsDownloading(true);
    setHasFailed(false);

    try {
      await downloadPDF({
        envelopeItem,
        token,
        fileName: envelopeItem.title,
        version: "signed",
      });
    } catch (error) {
      logger.error(error);
      setHasFailed(true);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Stack gap={4} align="center">
      <LoadingButton
        size="xs"
        leftSection={<DownloadSimpleIcon size={14} />}
        disabled={!isReady}
        loading={isDownloading}
        loadingLabel="Downloading…"
        onClick={download}
      >
        Download PDF
      </LoadingButton>

      {hasFailed && (
        <Text size="xs" c="red" role="alert">
          The PDF couldn’t be downloaded. Please try again.
        </Text>
      )}
    </Stack>
  );
};
