import { downloadFile } from "@graffiti/client/download-file.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { useState } from "react";

import { fetchCertificatePdf } from "./envelope-files";
import { usePendingAction } from "./use-pending-action";

type CertificateOptions = {
  envelopeId: string;
  estateId: number;
};

/** Downloads the certificate of a signed request. */
export const useCertificateDownload = ({ envelopeId, estateId }: CertificateOptions) => {
  const [error, setError] = useState<string | null>(null);

  const [download, isPending] = usePendingAction(async () => {
    setError(null);

    try {
      const { blob, filename } = await fetchCertificatePdf({
        estateId,
        envelopeId,
      });

      downloadFile({
        data: blob,
        filename,
      });
    } catch (error_) {
      logger.error(error_);

      setError("Sorry, we were unable to download the certificate. Please try again later.");
    }
  });

  return { download, isPending, error };
};
